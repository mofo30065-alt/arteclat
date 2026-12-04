import { pdfResponse } from "@/lib/order/pdf-response";
import { ensureInvoice, loadOrderWithToken } from "@/lib/order/server";

/** Facture définitive (14.4) : même accès que la page de la commande (numéro + jeton). */
export async function GET(
  request: Request,
  { params }: RouteContext<"/commande/confirmation/[numero]/facture">,
) {
  const { numero } = await params;
  const token = new URL(request.url).searchParams.get("t") ?? "";
  const loaded = await loadOrderWithToken(decodeURIComponent(numero), token);
  if (!loaded) return new Response("Commande introuvable.", { status: 404 });
  const pdf = await ensureInvoice(loaded);
  if (!pdf) return new Response("Facture disponible après réception du paiement.", { status: 404 });
  return pdfResponse(pdf, `facture-${loaded.order.invoice_number}.pdf`);
}
