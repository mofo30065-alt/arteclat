import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AnalyticsEvent } from "@/components/analytics/AnalyticsEvent";
import { OrderDetail } from "@/components/order/OrderDetail";
import { loadOrderWithToken } from "@/lib/order/server";

// Page privée, propre à chaque commande (numéro + jeton) : rien à précalculer, rendu à la demande.
export const instant = false;

export const metadata: Metadata = {
  title: "Votre commande",
  robots: { index: false, follow: false },
  // Le lien contient le jeton d'accès : il ne doit jamais partir vers un autre site.
  referrer: "same-origin",
};

/**
 * Page de la commande par lien sécurisé (spec 12.6, 12.7) : numéro + jeton (lien de l'e-mail 1
 * et du suivi sans compte). Le proxy répond 404 si le jeton ne correspond pas.
 */
export default function ConfirmationPage(props: PageProps<"/commande/confirmation/[numero]">) {
  return (
    <div className="mx-auto w-full max-w-[1000px] px-4 py-10 sm:px-8 sm:py-14">
      <Suspense fallback={<Loading />}>
        <Confirmation {...props} />
      </Suspense>
    </div>
  );
}

/** Commande passée depuis moins de 24 h (événement `place_order`). */
function placedRecently(iso: string) {
  return Date.now() - Date.parse(iso) < 24 * 3600_000;
}

function Loading() {
  return (
    <div aria-busy="true" aria-label="Chargement de votre commande" className="space-y-6">
      <div className="skeleton h-10 w-2/3" />
      <div className="skeleton h-6 w-1/2" />
      <div className="skeleton h-80 w-full" />
    </div>
  );
}

async function Confirmation({
  params,
  searchParams,
}: PageProps<"/commande/confirmation/[numero]">) {
  const [{ numero }, sp] = await Promise.all([params, searchParams]);
  const token = typeof sp.t === "string" ? sp.t : "";
  const loaded = await loadOrderWithToken(decodeURIComponent(numero), token);
  if (!loaded) notFound();
  const o = loaded.order;
  // Commande passée (conversion secondaire, 20.4) : une fois, juste après la commande.
  const fresh = o.status === "pending_payment" && placedRecently(o.created_at);
  return (
    <>
      {fresh && (
        <AnalyticsEvent
          name="place_order"
          onceKey={`commande:${o.number}`}
          params={{
            transaction_id: o.number,
            value: o.total_cents / 100,
            currency: "EUR",
            shipping: o.shipping_cents / 100,
          }}
        />
      )}
      <OrderDetail loaded={loaded} viewer="guest" />
    </>
  );
}
