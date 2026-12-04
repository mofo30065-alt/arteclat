import { pdfResponse } from "@/lib/order/pdf-response";
import { ensureCertificate, loadOrderWithToken } from "@/lib/order/server";

/** Certificat d'authenticité d'une œuvre de la commande (15), à partir du paiement. */
export async function GET(
  request: Request,
  { params }: RouteContext<"/commande/confirmation/[numero]/certificat/[ligne]">,
) {
  const { numero, ligne } = await params;
  const token = new URL(request.url).searchParams.get("t") ?? "";
  const loaded = await loadOrderWithToken(decodeURIComponent(numero), token);
  const index = Number(ligne) - 1;
  if (!loaded || !Number.isInteger(index) || index < 0) {
    return new Response("Document introuvable.", { status: 404 });
  }
  const pdf = await ensureCertificate(loaded, index);
  if (!pdf) return new Response("Certificat disponible après réception du paiement.", { status: 404 });
  return pdfResponse(pdf, `certificat-${loaded.order.number}-${index + 1}.pdf`);
}
