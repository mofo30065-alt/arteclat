"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { AddressAutocomplete } from "@/components/checkout/AddressAutocomplete";
import { Field } from "@/components/ui/Field";
import { IconBank, IconLock } from "@/components/ui/icons";
import { clearCart, removeFromCart, setCartNote, useCartNote } from "@/lib/cart/store";
import { useCartLines } from "@/lib/cart/useCartLines";
import { formatPrice } from "@/lib/money";
import {
  checkGiftCard,
  placeOrder,
  type PlaceOrderResult,
  type Unavailable,
} from "@/lib/order/actions";
import { outsideEu } from "@/lib/order/countries";
import { checkoutSchema, fieldErrors, suggestEmail, type CheckoutInput } from "@/lib/order/schema";
import { previewDeadline } from "@/lib/order/transfer";

export type CheckoutSettings = {
  shippingCents: number;
  reservationDays: number;
  shippingDelay: string;
  cardSoon: boolean;
  vatMention: string | null;
};

type Address = { line1: string; line2: string; postal_code: string; city: string; country: string };
type Form = {
  email: string;
  phone: string;
  first_name: string;
  last_name: string;
  shipping: Address;
  billing_same: boolean;
  billing: Address & { first_name: string; last_name: string };
  company: boolean;
  company_name: string;
  company_vat: string;
  accept_terms: boolean;
  newsletter: boolean;
};

const emptyAddress: Address = { line1: "", line2: "", postal_code: "", city: "", country: "FR" };
const INITIAL: Form = {
  email: "",
  phone: "",
  first_name: "",
  last_name: "",
  shipping: emptyAddress,
  billing_same: true,
  billing: { ...emptyAddress, first_name: "", last_name: "" },
  company: false,
  company_name: "",
  company_vat: "",
  accept_terms: false,
  newsletter: false,
};

/** Saisie gardée le temps de l'onglet (retour au panier puis retour ici) ; jamais l'acceptation des CGV. */
const DRAFT_KEY = "ae:commande-brouillon";

function loadDraft(): Form {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return INITIAL;
    const d = JSON.parse(raw) as Partial<Form>;
    return {
      ...INITIAL,
      ...d,
      shipping: { ...INITIAL.shipping, ...d.shipping },
      billing: { ...INITIAL.billing, ...d.billing },
      accept_terms: false,
    };
  } catch {
    return INITIAL;
  }
}

const noop = () => () => {};

/**
 * Checkout en une page (spec 12.4) : coordonnées, livraison, paiement, récapitulatif collant.
 * Validation par le même schéma Zod que le serveur ; erreurs sous chaque champ et focus sur le
 * premier champ en erreur. Le serveur revérifie tout et recalcule les prix (12.5).
 */
export function CheckoutForm({
  settings,
  countries,
  turnstileSiteKey,
}: {
  settings: CheckoutSettings;
  countries: { code: string; name: string }[];
  turnstileSiteKey: string | null;
}) {
  const router = useRouter();
  const { items, lines, loading, notices, addNotice } = useCartLines(true);
  const note = useCartNote();
  const [form, setForm] = useState<Form>(INITIAL);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState<{ text: string; unavailable?: Unavailable[] } | null>(
    null,
  );
  const [focusTick, setFocusTick] = useState(0);
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState(false);
  const [gift, setGift] = useState<{
    open: boolean;
    code: string;
    applied: string | null;
    balance: number;
    error: string | null;
    checking: boolean;
  }>({ open: false, code: "", applied: null, balance: 0, error: null, checking: false });
  const turnstileToken = useRef<string | null>(null);
  const [turnstileRun, setTurnstileRun] = useState(0);
  const messageRef = useRef<HTMLDivElement>(null);
  const restored = useRef(false);

  // Brouillon restauré après l'hydratation (le serveur ne connaît pas sessionStorage).
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    document.documentElement.dataset.hydrated = "true";
    const draft = loadDraft();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture unique d'un stockage du navigateur
    if (draft !== INITIAL) setForm(draft);
  }, []);
  useEffect(() => {
    if (!restored.current || done) return;
    try {
      window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...form, accept_terms: false }));
    } catch {
      // stockage indisponible : rien à garder
    }
  }, [form, done]);

  // Focus sur le premier champ en erreur, dans l'ordre de la page.
  useEffect(() => {
    if (!focusTick) return;
    const el = document.querySelector<HTMLElement>('#commande [aria-invalid="true"]');
    if (el) el.focus();
    else messageRef.current?.focus();
  }, [focusTick]);

  const deadline = useSyncExternalStore(
    noop,
    () => previewDeadline(settings.reservationDays),
    () => null,
  );

  const subtotal = lines.reduce((s, l) => s + l.unitCents * l.qty, 0);
  const beforeDiscount = subtotal + (lines.length ? settings.shippingCents : 0);
  const discount = gift.applied ? Math.min(gift.balance, beforeDiscount) : 0;
  const total = beforeDiscount - discount;

  function input(): CheckoutInput {
    const opt = (v: string) => v.trim() || undefined;
    return {
      email: form.email,
      phone: form.phone,
      first_name: form.first_name,
      last_name: form.last_name,
      shipping: { ...form.shipping, line2: opt(form.shipping.line2) },
      billing_same: form.billing_same,
      billing: form.billing_same ? undefined : { ...form.billing, line2: opt(form.billing.line2) },
      company_name: form.company ? opt(form.company_name) : undefined,
      company_vat: form.company ? opt(form.company_vat) : undefined,
      gift_card: gift.applied ?? undefined,
      note: opt(note),
      payment: "virement",
      accept_terms: form.accept_terms as true,
      newsletter: form.newsletter,
      cart: items,
    };
  }

  function validate(): Record<string, string> {
    const r = checkoutSchema.safeParse(input());
    return r.success ? {} : fieldErrors(r.error);
  }

  const update = setForm;
  // Après une 1re tentative, les erreurs se mettent à jour pendant la saisie.
  useEffect(() => {
    if (!submitted) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- revalidation après correction
    setErrors(validate());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, submitted]);

  const set =
    <K extends keyof Form>(key: K) =>
    (value: Form[K]) =>
      update((f) => ({ ...f, [key]: value }));
  const setAddr = (which: "shipping" | "billing") => (key: string) => (value: string) =>
    update((f) => ({ ...f, [which]: { ...f[which], [key]: value } }));

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setSubmitted(true);
    setMessage(null);
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length) {
      if (errs.cart) setMessage({ text: errs.cart });
      setFocusTick((n) => n + 1);
      return;
    }
    const token = turnstileToken.current;
    if (turnstileSiteKey && !token) {
      setMessage({ text: "Vérification anti-robot en cours : réessayez dans un instant." });
      setFocusTick((n) => n + 1);
      return;
    }
    startTransition(async () => {
      let result: PlaceOrderResult;
      try {
        result = await placeOrder(input(), token);
      } catch {
        result = {
          ok: false,
          message:
            "La connexion a été interrompue. Vérifiez votre connexion puis réessayez : aucune commande n'a été enregistrée en double.",
        };
      }
      if (result.ok) {
        setDone(true);
        try {
          window.sessionStorage.removeItem(DRAFT_KEY);
        } catch {
          // rien
        }
        clearCart();
        setCartNote("");
        router.replace(result.url);
        return;
      }
      // Un jeton anti-robot ne sert qu'une fois : nouveau widget.
      turnstileToken.current = null;
      setTurnstileRun((n) => n + 1);
      if (result.unavailable?.length) {
        for (const u of result.unavailable) {
          items.filter((i) => i.slug === u.slug).forEach((i) => removeFromCart(i));
        }
        addNotice(result.message);
      }
      if (result.errors) setErrors(result.errors);
      setMessage({ text: result.message, unavailable: result.unavailable });
      setFocusTick((n) => n + 1);
    });
  }

  async function applyGift() {
    const code = gift.code.trim();
    if (!code) {
      setGift((g) => ({ ...g, error: "Indiquez le code de votre carte cadeau." }));
      return;
    }
    setGift((g) => ({ ...g, checking: true, error: null }));
    const r = await checkGiftCard(code).catch(() => ({
      ok: false as const,
      message: "Vérification impossible pour le moment. Réessayez.",
    }));
    setGift((g) =>
      r.ok
        ? {
            ...g,
            checking: false,
            applied: code.toUpperCase(),
            balance: r.balanceCents,
            error: null,
          }
        : { ...g, checking: false, applied: null, balance: 0, error: r.message },
    );
  }

  if (done) {
    return (
      <p role="status" className="py-24 text-center text-lg">
        Commande enregistrée. Affichage de vos instructions de paiement…
      </p>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-6 py-24 text-center">
        {notices.map((n) => (
          <p
            key={n}
            role="status"
            className="max-w-xl rounded-[6px] border border-warning/30 bg-warning/10 p-4 text-[14px]"
          >
            {n}
          </p>
        ))}
        <p className="text-text-muted">Votre panier est vide.</p>
        <Link
          href="/collections/nouveautes"
          className="inline-flex h-12 items-center rounded-[6px] bg-btn-bg px-8 text-[13px] font-semibold uppercase tracking-[0.1em] text-btn-text"
        >
          Découvrir les nouveautés
        </Link>
      </div>
    );
  }

  const e = errors;
  const nonEu = (c: string) =>
    outsideEu(c)
      ? "Des droits et taxes d'importation peuvent être demandés à la livraison."
      : undefined;

  return (
    <form
      id="commande"
      noValidate
      onSubmit={onSubmit}
      className="grid gap-10 lg:grid-cols-[1fr_400px] lg:gap-14"
    >
      <div className="min-w-0 space-y-10">
        <div role="status" aria-live="polite">
          {notices.map((n) => (
            <p
              key={n}
              className="mb-3 rounded-[6px] border border-warning/30 bg-warning/10 p-4 text-[14px]"
            >
              {n}
            </p>
          ))}
        </div>

        {/* 1. Coordonnées */}
        <fieldset className="space-y-4">
          <legend className="mb-4 font-heading text-lg uppercase tracking-[0.06em]">
            1. Vos coordonnées
          </legend>
          <div>
            <Field
              id="f-email"
              label="Adresse e-mail"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={form.email}
              onChange={(ev) => set("email")(ev.target.value)}
              error={e.email}
              hint="Vos coordonnées de paiement et votre facture proforma y seront envoyées."
            />
            <EmailSuggestion email={form.email} onAccept={set("email")} />
          </div>
          <Field
            id="f-phone"
            label="Téléphone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            value={form.phone}
            onChange={(ev) => set("phone")(ev.target.value)}
            error={e.phone}
            hint="Utile au transporteur pour la livraison. Format français ou international (+…)."
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id="f-first_name"
              label="Prénom"
              autoComplete="given-name"
              value={form.first_name}
              onChange={(ev) => set("first_name")(ev.target.value)}
              error={e.first_name}
            />
            <Field
              id="f-last_name"
              label="Nom"
              autoComplete="family-name"
              value={form.last_name}
              onChange={(ev) => set("last_name")(ev.target.value)}
              error={e.last_name}
            />
          </div>
          <p className="text-[13px] text-text-muted">
            Aucune création de compte n&apos;est nécessaire.
          </p>
        </fieldset>

        {/* 2. Livraison */}
        <fieldset className="space-y-4">
          <legend className="mb-4 font-heading text-lg uppercase tracking-[0.06em]">
            2. Livraison
          </legend>
          <AddressFields
            prefix="shipping"
            value={form.shipping}
            set={setAddr("shipping")}
            onPick={(s) =>
              update((f) => ({
                ...f,
                shipping: {
                  ...f.shipping,
                  line1: s.line1,
                  postal_code: s.postalCode,
                  city: s.city,
                },
              }))
            }
            errors={e}
            countries={countries}
            countryHint={nonEu(form.shipping.country)}
          />

          <label className="flex items-start gap-3 pt-2 text-[15px]">
            <input
              type="checkbox"
              checked={form.billing_same}
              onChange={(ev) => set("billing_same")(ev.target.checked)}
              className="mt-1 size-4 accent-black"
            />
            Adresse de facturation identique
          </label>
          {!form.billing_same && (
            <div className="space-y-4 rounded-[6px] border border-border p-4 sm:p-6">
              <p className="font-semibold">Adresse de facturation</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  id="f-billing-first_name"
                  label="Prénom"
                  autoComplete="billing given-name"
                  value={form.billing.first_name}
                  onChange={(ev) => setAddr("billing")("first_name")(ev.target.value)}
                  error={e["billing.first_name"]}
                />
                <Field
                  id="f-billing-last_name"
                  label="Nom"
                  autoComplete="billing family-name"
                  value={form.billing.last_name}
                  onChange={(ev) => setAddr("billing")("last_name")(ev.target.value)}
                  error={e["billing.last_name"]}
                />
              </div>
              <AddressFields
                prefix="billing"
                value={form.billing}
                set={setAddr("billing")}
                onPick={(s) =>
                  update((f) => ({
                    ...f,
                    billing: {
                      ...f.billing,
                      line1: s.line1,
                      postal_code: s.postalCode,
                      city: s.city,
                    },
                  }))
                }
                errors={e}
                countries={countries}
              />
            </div>
          )}

          <label className="flex items-start gap-3 text-[15px]">
            <input
              type="checkbox"
              checked={form.company}
              onChange={(ev) => set("company")(ev.target.checked)}
              className="mt-1 size-4 accent-black"
            />
            Achat au nom d&apos;une entreprise
          </label>
          {form.company && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="f-company_name"
                label="Société (facultatif)"
                autoComplete="organization"
                value={form.company_name}
                onChange={(ev) => set("company_name")(ev.target.value)}
                error={e.company_name}
              />
              <Field
                id="f-company_vat"
                label="N° de TVA intracommunautaire (facultatif)"
                value={form.company_vat}
                onChange={(ev) => set("company_vat")(ev.target.value)}
                error={e.company_vat}
              />
            </div>
          )}

          <div className="pt-2">
            <p className="mb-2 text-sm font-semibold">Mode de livraison</p>
            <div className="flex items-start justify-between gap-4 rounded-[6px] border-2 border-text bg-bg-alt p-4 text-[15px]">
              <p>
                <span className="font-semibold">Livraison sécurisée et assurée</span>
                <br />
                <span className="text-[14px] text-text-muted">
                  Expédition sous {settings.shippingDelay} après réception du paiement.
                </span>
              </p>
              <p className="shrink-0 font-semibold">{formatPrice(settings.shippingCents)}</p>
            </div>
          </div>
        </fieldset>

        {/* 3. Paiement */}
        <fieldset className="space-y-3">
          <legend className="mb-4 font-heading text-lg uppercase tracking-[0.06em]">
            3. Paiement
          </legend>
          <label className="flex cursor-pointer gap-4 rounded-[6px] border-2 border-text bg-bg-alt p-4 sm:p-5">
            <input
              type="radio"
              name="payment"
              value="virement"
              checked
              readOnly
              className="mt-1 size-4 accent-black"
            />
            <span className="flex-1 text-[15px]">
              <span className="flex items-center gap-2 font-semibold">
                <IconBank size={20} /> Virement bancaire (SEPA)
              </span>
              <span className="mt-2 block text-[14px] leading-relaxed text-text-muted">
                Après validation, vous recevez nos coordonnées bancaires et une référence unique.
                L&apos;œuvre est réservée à votre nom jusqu&apos;au{" "}
                <strong className="text-text">
                  {deadline ?? `${settings.reservationDays}e jour après la commande, 23 h 59`}
                </strong>
                . Astuce : le virement instantané est gratuit et votre paiement nous parvient en
                quelques secondes.
              </span>
            </span>
          </label>
          {settings.cardSoon && (
            <label
              aria-disabled="true"
              className="flex cursor-not-allowed gap-4 rounded-[6px] border border-border p-4 opacity-55 sm:p-5"
            >
              <input type="radio" name="payment" value="carte" disabled className="mt-1 size-4" />
              <span className="text-[15px]">
                Carte bancaire ou prépayée — <em>bientôt disponible</em>
              </span>
            </label>
          )}

          <div className="pt-2">
            <button
              type="button"
              aria-expanded={gift.open}
              aria-controls="carte-cadeau"
              onClick={() => setGift((g) => ({ ...g, open: !g.open }))}
              className="text-[14px] underline underline-offset-4 hover:text-text-muted"
            >
              Vous avez une carte cadeau ?
            </button>
            <div id="carte-cadeau" hidden={!gift.open} className="mt-3">
              <div className="flex items-end gap-3">
                <Field
                  id="f-gift_card"
                  label="Code carte cadeau"
                  className="flex-1"
                  autoComplete="off"
                  value={gift.code}
                  onChange={(ev) =>
                    setGift((g) => ({ ...g, code: ev.target.value, applied: null, error: null }))
                  }
                  onKeyDown={(ev) => {
                    if (ev.key === "Enter") {
                      ev.preventDefault();
                      void applyGift();
                    }
                  }}
                  error={gift.error ?? e.gift_card}
                />
                <button
                  type="button"
                  onClick={() => void applyGift()}
                  disabled={gift.checking}
                  className={`h-12 shrink-0 rounded-[6px] border border-text px-5 text-[13px] font-semibold uppercase tracking-[0.08em] ${
                    (gift.error ?? e.gift_card) ? "mb-[26px]" : ""
                  }`}
                >
                  {gift.checking ? "Vérification…" : "Appliquer"}
                </button>
              </div>
              <p role="status" className="mt-2 text-[14px]">
                {gift.applied && `Carte cadeau appliquée : −${formatPrice(discount)}.`}
              </p>
            </div>
          </div>
        </fieldset>

        {/* Validation */}
        <div className="space-y-4 border-t border-border pt-8">
          <label className="flex items-start gap-3 text-[15px]">
            <input
              id="f-accept_terms"
              type="checkbox"
              checked={form.accept_terms}
              onChange={(ev) => set("accept_terms")(ev.target.checked)}
              aria-invalid={e.accept_terms ? true : undefined}
              aria-describedby={e.accept_terms ? "f-accept_terms-error" : undefined}
              className="mt-1 size-4 shrink-0 accent-black"
            />
            <span>
              J&apos;ai lu et j&apos;accepte les{" "}
              <Link href="/legal/cgv" target="_blank" className="underline underline-offset-4">
                Conditions générales de vente
              </Link>{" "}
              et je reconnais avoir été informé(e) de mon droit de rétractation.
            </span>
          </label>
          {e.accept_terms && (
            <p id="f-accept_terms-error" className="-mt-2 pl-7 text-[13px] text-error">
              {e.accept_terms}
            </p>
          )}
          <label className="flex items-start gap-3 text-[15px]">
            <input
              type="checkbox"
              checked={form.newsletter}
              onChange={(ev) => set("newsletter")(ev.target.checked)}
              className="mt-1 size-4 shrink-0 accent-black"
            />
            Recevoir la newsletter Art Éclat
          </label>

          <div ref={messageRef} tabIndex={-1} role="alert" className="outline-none">
            {message && (
              <div className="rounded-[6px] border border-error/40 bg-error/5 p-4 text-[14px]">
                <p>{message.text}</p>
                {message.unavailable
                  ?.filter((u) => u.artistHref)
                  .map((u) => (
                    <p key={u.slug} className="mt-2">
                      <Link href={u.artistHref!} className="underline underline-offset-4">
                        Découvrir d&apos;autres œuvres de {u.artist}
                      </Link>
                    </p>
                  ))}
              </div>
            )}
          </div>

          {/* Récapitulatif repris juste avant le bouton sur mobile (14.2). */}
          <p className="flex justify-between text-lg font-semibold lg:hidden">
            <span>Total TTC</span>
            <span>{formatPrice(total)}</span>
          </p>

          {turnstileSiteKey && (
            <Turnstile
              key={turnstileRun}
              siteKey={turnstileSiteKey}
              onToken={(t) => {
                turnstileToken.current = t;
              }}
            />
          )}
          <button
            type="submit"
            aria-busy={pending}
            disabled={pending || loading}
            className="flex min-h-14 w-full items-center justify-center gap-3 rounded-[6px] bg-btn-bg px-6 text-[14px] font-semibold uppercase tracking-[0.1em] text-btn-text transition-opacity disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
          >
            {pending && (
              <span
                aria-hidden="true"
                className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
              />
            )}
            COMMANDER AVEC OBLIGATION DE PAIEMENT
          </button>
          <p className="flex items-center justify-center gap-2 text-center text-[14px] text-text-muted">
            <IconLock size={16} />
            Vous recevrez immédiatement nos coordonnées bancaires à l&apos;écran et par e-mail.
          </p>
          <p role="status" className="sr-only">
            {pending ? "Enregistrement de votre commande en cours…" : ""}
          </p>
        </div>
      </div>

      {/* Récapitulatif collant */}
      <aside
        aria-label="Récapitulatif de la commande"
        className="order-first h-fit rounded-[6px] border border-border bg-bg-alt p-5 sm:p-6 lg:sticky lg:top-6 lg:order-none"
      >
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="font-heading text-lg uppercase tracking-[0.06em]">Votre commande</h2>
          <Link href="/panier" className="text-[13px] underline underline-offset-4">
            Modifier
          </Link>
        </div>
        <ul className="space-y-4" aria-busy={loading}>
          {loading && <li aria-hidden="true" className="skeleton h-16" />}
          {lines.map((l) => (
            <li key={`${l.slug}:${l.variantId}`} className="flex gap-3 text-[14px]">
              <div className="relative grid size-16 shrink-0 place-items-center bg-bg">
                {l.image && (
                  <Image
                    src={l.image.src}
                    alt=""
                    width={l.image.width}
                    height={l.image.height}
                    sizes="64px"
                    className="max-h-16 w-auto object-contain"
                  />
                )}
                {l.qty > 1 && (
                  <span className="absolute -right-2 -top-2 grid size-5 place-items-center rounded-full bg-btn-bg text-[11px] text-btn-text">
                    {l.qty}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-bold uppercase tracking-[0.04em]">{l.artist}</p>
                <p className="truncate">{l.title}</p>
                {l.variantLabel && <p className="text-text-muted">{l.variantLabel}</p>}
                {l.qty > 1 && <p className="text-text-muted">Quantité : {l.qty}</p>}
              </div>
              <p className="shrink-0">{formatPrice(l.unitCents * l.qty)}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-5 space-y-2 border-t border-border pt-4 text-[14px]">
          <div className="flex justify-between">
            <dt>Sous-total</dt>
            <dd>{formatPrice(subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Livraison sécurisée et assurée</dt>
            <dd>{formatPrice(settings.shippingCents)}</dd>
          </div>
          {discount > 0 && (
            <div className="flex justify-between">
              <dt>Carte cadeau</dt>
              <dd>−{formatPrice(discount)}</dd>
            </div>
          )}
          <div className="flex items-baseline justify-between border-t border-border pt-3">
            <dt className="text-[15px] font-semibold">Total TTC</dt>
            <dd className="text-2xl font-semibold" data-testid="total-ttc">
              {formatPrice(total)}
            </dd>
          </div>
        </dl>
        {settings.vatMention && (
          <p className="mt-2 text-right text-[12px] text-text-muted">{settings.vatMention}</p>
        )}
        {note && (
          <p className="mt-4 border-t border-border pt-3 text-[13px] text-text-muted">
            Votre note : {note}
          </p>
        )}
      </aside>
    </form>
  );
}

function EmailSuggestion({ email, onAccept }: { email: string; onAccept: (v: string) => void }) {
  const suggestion = suggestEmail(email);
  return (
    <p role="status" className="mt-1.5 text-[13px]">
      {suggestion && (
        <>
          Vouliez-vous dire{" "}
          <button
            type="button"
            onClick={() => onAccept(suggestion)}
            className="font-semibold underline underline-offset-4"
          >
            {suggestion}
          </button>{" "}
          ?
        </>
      )}
    </p>
  );
}

function AddressFields({
  prefix,
  value,
  set,
  onPick,
  errors: e,
  countries,
  countryHint,
}: {
  prefix: "shipping" | "billing";
  value: Address;
  set: (key: string) => (value: string) => void;
  onPick: (s: { line1: string; postalCode: string; city: string }) => void;
  errors: Record<string, string>;
  countries: { code: string; name: string }[];
  countryHint?: string;
}) {
  const ac = prefix === "billing" ? "billing " : "shipping ";
  const id = (k: string) => `f-${prefix}-${k}`;
  const countryError = e[`${prefix}.country`];
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id("country")} className="text-sm font-semibold">
          Pays
        </label>
        <select
          id={id("country")}
          autoComplete={`${ac}country`}
          value={value.country}
          onChange={(ev) => set("country")(ev.target.value)}
          aria-invalid={countryError ? true : undefined}
          aria-describedby={countryHint || countryError ? `${id("country")}-hint` : undefined}
          className="h-12 rounded-[6px] border border-border bg-bg-alt px-3 text-[15px] focus-visible:border-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-text"
        >
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
        {(countryHint || countryError) && (
          <p
            id={`${id("country")}-hint`}
            className={`text-[13px] ${countryError ? "text-error" : "text-text-muted"}`}
          >
            {countryError ?? countryHint}
          </p>
        )}
      </div>
      <AddressAutocomplete
        id={id("line1")}
        label="Adresse"
        value={value.line1}
        onChange={set("line1")}
        onSelect={onPick}
        enabled={value.country === "FR"}
        error={e[`${prefix}.line1`]}
        autoComplete={`${ac}address-line1`}
      />
      <Field
        id={id("line2")}
        label="Complément d'adresse (facultatif)"
        autoComplete={`${ac}address-line2`}
        value={value.line2}
        onChange={(ev) => set("line2")(ev.target.value)}
        error={e[`${prefix}.line2`]}
        hint="Bâtiment, étage, code d'accès…"
      />
      <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
        <Field
          id={id("postal_code")}
          label="Code postal"
          autoComplete={`${ac}postal-code`}
          value={value.postal_code}
          onChange={(ev) => set("postal_code")(ev.target.value)}
          error={e[`${prefix}.postal_code`]}
        />
        <Field
          id={id("city")}
          label="Ville"
          autoComplete={`${ac}address-level2`}
          value={value.city}
          onChange={(ev) => set("city")(ev.target.value)}
          error={e[`${prefix}.city`]}
        />
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Cloudflare Turnstile (spec 12.4), seulement si une clé de site est configurée.
// ---------------------------------------------------------------------------

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  remove: (id: string) => void;
};

/** Widget invisible (n'apparaît que si Cloudflare demande une interaction). Remonter = réinitialiser. */
function Turnstile({ siteKey, onToken }: { siteKey: string; onToken: (t: string | null) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const callback = useRef(onToken);
  useEffect(() => {
    callback.current = onToken;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = window as unknown as { turnstile?: TurnstileApi };
    let id: string | null = null;
    let cancelled = false;
    const mount = () => {
      if (cancelled || !w.turnstile) return;
      id = w.turnstile.render(el, {
        sitekey: siteKey,
        language: "fr",
        appearance: "interaction-only",
        callback: (t: string) => callback.current(t),
        "expired-callback": () => callback.current(null),
      });
    };
    if (w.turnstile) mount();
    else {
      let script = document.querySelector<HTMLScriptElement>("script[data-turnstile]");
      if (!script) {
        script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.dataset.turnstile = "";
        document.head.appendChild(script);
      }
      script.addEventListener("load", mount, { once: true });
    }
    return () => {
      cancelled = true;
      if (id) w.turnstile?.remove(id);
    };
  }, [siteKey]);

  return <div ref={ref} />;
}
