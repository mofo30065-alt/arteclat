"use server";

import { updateTag } from "next/cache";
import { cookies } from "next/headers";
import { after } from "next/server";
import { marketingFromCookies } from "@/lib/analytics/marketing";
import { requestNewsletter } from "@/lib/newsletter";
import { processOutbox } from "@/lib/email/outbox";
import { allowRequest, clientIp, verifyTurnstile } from "@/lib/security/request";
import { getPublicSettings } from "@/lib/site/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkoutSchema, fieldErrors } from "./schema";
import { orderUrl } from "./server";

export type Unavailable = {
  slug: string;
  title: string;
  artist: string;
  artistHref: string | null;
};

export type PlaceOrderResult =
  | { ok: true; url: string }
  | {
      ok: false;
      message: string;
      errors?: Record<string, string>;
      /** Œuvres devenues indisponibles : à retirer du panier (24.6). */
      unavailable?: Unavailable[];
    };

/** Site public : production Vercel (les déploiements de prévisualisation restent testables). */
function isProduction() {
  return process.env.VERCEL_ENV
    ? process.env.VERCEL_ENV === "production"
    : process.env.NODE_ENV === "production";
}

const GENERIC =
  "Votre commande n'a pas pu être enregistrée. Réessayez dans un instant ; si le problème persiste, contactez-nous.";

export type GiftCardResult = { ok: true; balanceCents: number } | { ok: false; message: string };

/**
 * Vérifie un code de carte cadeau au checkout, pour afficher le total exact avant le bouton de
 * commande (14.2). La commande le revérifie et le débite dans la même transaction.
 */
export async function checkGiftCard(code: string): Promise<GiftCardResult> {
  const clean = String(code ?? "")
    .trim()
    .toUpperCase();
  if (!clean || clean.length > 40) return { ok: false, message: "Indiquez un code valide." };
  if (!(await allowRequest("carte-cadeau", await clientIp(), 10, 600))) {
    return { ok: false, message: "Trop d'essais. Patientez quelques minutes avant de réessayer." };
  }
  const { data, error } = await createAdminClient()
    .from("gift_cards")
    .select("balance_cents, expires_at")
    .eq("code", clean)
    .maybeSingle();
  if (error) {
    console.error("Carte cadeau : lecture impossible :", error.message);
    return { ok: false, message: "Vérification impossible pour le moment. Réessayez." };
  }
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
  if (!data || data.balance_cents <= 0 || (data.expires_at && data.expires_at < today)) {
    return {
      ok: false,
      message: "Ce code de carte cadeau n'est pas valide, a expiré ou est épuisé.",
    };
  }
  return { ok: true, balanceCents: data.balance_cents };
}

/**
 * Création de la commande (spec 12.4, 12.5). Tout est revérifié ici : formulaire (même schéma
 * que le navigateur), limitation de débit, anti-robot, puis `create_order` qui verrouille les
 * œuvres, recalcule les prix et réserve. Après la réponse : proforma et e-mails 1 et A1.
 */
export async function placeOrder(
  input: unknown,
  turnstileToken: string | null,
): Promise<PlaceOrderResult> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Certains champs sont à corriger.",
      errors: fieldErrors(parsed.error),
    };
  }
  const d = parsed.data;

  const ip = await clientIp();
  if (!(await allowRequest("commande", ip, 8, 600))) {
    return {
      ok: false,
      message: "Trop de tentatives en peu de temps. Patientez quelques minutes avant de réessayer.",
    };
  }
  if (!(await verifyTurnstile(turnstileToken, ip))) {
    return {
      ok: false,
      message: "La vérification anti-robot a échoué. Rechargez la page et réessayez.",
    };
  }

  const db = createAdminClient();
  const cookieStore = await cookies();
  const slugs = [...new Set(d.cart.map((l) => l.slug))];
  const { data: artworks, error: readError } = await db
    .from("artworks")
    .select("id, slug, title, artists ( name, slug )")
    .in("slug", slugs);
  if (readError) {
    console.error("Commande : lecture des œuvres impossible :", readError.message);
    return { ok: false, message: GENERIC };
  }
  const bySlug = new Map(artworks.map((a) => [a.slug, a]));
  const byId = new Map(artworks.map((a) => [a.id, a]));
  const unavailableOf = (a: (typeof artworks)[number]): Unavailable => ({
    slug: a.slug,
    title: a.title,
    artist: a.artists?.name ?? "",
    artistHref: a.artists?.slug ? `/collections/${a.artists.slug}` : null,
  });

  const missing = slugs.filter((s) => !bySlug.has(s));
  if (missing.length) {
    return {
      ok: false,
      message:
        "Une œuvre de votre panier n'est plus proposée à la vente. Elle a été retirée de votre panier.",
      unavailable: missing.map((slug) => ({ slug, title: slug, artist: "", artistHref: null })),
    };
  }

  const settings = await getPublicSettings();
  // D11 : jamais de commande réelle payée sur l'IBAN de démonstration.
  if (settings.bank.is_demo && isProduction()) {
    console.error("Commande refusée : coordonnées bancaires de démonstration en production.");
    return {
      ok: false,
      message:
        "Les commandes en ligne ne sont pas encore ouvertes. Contactez-nous pour réserver cette œuvre.",
    };
  }
  const address = (a: typeof d.shipping) => ({
    line1: a.line1,
    line2: a.line2 ?? null,
    postal_code: a.postal_code,
    city: a.city,
    country: a.country,
  });

  const { data: order, error } = await db.rpc("create_order", {
    p_cart: d.cart.map((l) => ({
      artwork_id: bySlug.get(l.slug)!.id,
      variant_id: l.variantId,
      quantity: l.qty,
    })),
    p_customer: {
      email: d.email,
      phone: d.phone,
      first_name: d.first_name,
      last_name: d.last_name,
    },
    p_shipping: { first_name: d.first_name, last_name: d.last_name, ...address(d.shipping) },
    p_billing:
      d.billing_same || !d.billing
        ? null
        : {
            first_name: d.billing.first_name,
            last_name: d.billing.last_name,
            ...address(d.billing),
          },
    p_meta: {
      accepted_terms: true,
      terms_version: settings.shop.terms_version,
      gift_card_code: d.gift_card ?? null,
      customer_note: d.note ?? null,
      company: d.company_name ? { name: d.company_name, vat: d.company_vat ?? null } : null,
      payment_method: d.payment,
      // Identifiants de clic et client GA4, présents seulement après consentement (20.4).
      marketing: marketingFromCookies((n) => cookieStore.get(n)?.value),
    },
  });

  if (error || !order) {
    const code = error?.message ?? "";
    if (code.includes("artwork_unavailable")) {
      let ids: string[] = [];
      try {
        ids = (JSON.parse(error?.details ?? "[]") as { artwork_id: string }[]).map(
          (x) => x.artwork_id,
        );
      } catch {
        ids = [];
      }
      const list = ids.flatMap((id) => (byId.has(id) ? [unavailableOf(byId.get(id)!)] : []));
      const first = list[0];
      return {
        ok: false,
        unavailable: list,
        message: first
          ? `Désolé, « ${first.title} » vient d'être réservée quelques secondes avant vous. Elle a été retirée de votre panier.`
          : "Désolé, une œuvre de votre panier vient d'être réservée quelques secondes avant vous.",
      };
    }
    if (code.includes("invalid_gift_card")) {
      return {
        ok: false,
        message: "Certains champs sont à corriger.",
        errors: { gift_card: "Ce code de carte cadeau n'est pas valide, a expiré ou est épuisé." },
      };
    }
    if (code.includes("variant_required") || code.includes("variant_not_found")) {
      return {
        ok: false,
        message:
          "Le format choisi pour une œuvre n'est plus proposé. Revenez à votre panier pour le modifier.",
      };
    }
    if (code.includes("empty_cart")) return { ok: false, message: "Votre panier est vide." };
    console.error("Commande : create_order a échoué :", error?.message, error?.details);
    return { ok: false, message: GENERIC };
  }

  // Les œuvres commandées apparaissent aussitôt « réservées » partout (12.5).
  updateTag("artworks");
  for (const s of slugs) updateTag(`artwork:${s}`);

  // Newsletter cochée au checkout : e-mail de confirmation (double opt-in, 14.6), sans retarder.
  if (d.newsletter) {
    after(() => requestNewsletter({ email: d.email, source: "commande", ip }));
  }

  // Proforma, e-mail 1 au client et A1 à l'administrateur, sans retarder la redirection.
  after(async () => {
    try {
      await processOutbox({ orderId: order.id });
    } catch (e) {
      console.error("Envoi des e-mails de la commande différé :", e);
    }
  });

  return { ok: true, url: orderUrl(order) };
}
