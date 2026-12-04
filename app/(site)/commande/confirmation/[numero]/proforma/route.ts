import { loadOrderWithToken, ensureProforma } from "@/lib/order/server";

/**
 * Facture proforma (PDF) d'une commande : même accès que la page de confirmation (numéro +
 * jeton). Générée et enregistrée dans le bucket privé `documents` à la 1re demande.
 */
export async function GET(
  request: Request,
  { params }: RouteContext<"/commande/confirmation/[numero]/proforma">,
) {
  const { numero } = await params;
  const token = new URL(request.url).searchParams.get("t") ?? "";
  const loaded = await loadOrderWithToken(decodeURIComponent(numero), token);
  if (!loaded) return new Response("Commande introuvable.", { status: 404 });

  const pdf = await ensureProforma(loaded);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="proforma-${loaded.order.number}.pdf"`,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "same-origin",
      "X-Robots-Tag": "noindex",
    },
  });
}
