import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OrderDetail } from "@/components/order/OrderDetail";
import { loadOrderWithToken } from "@/lib/order/server";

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
  return <OrderDetail loaded={loaded} viewer="guest" />;
}
