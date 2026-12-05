import { renderToBuffer } from "@react-pdf/renderer";
import { connection } from "next/server";
import { CertificateDocument } from "@/lib/pdf/Certificate";
import { logo, pdfCompany } from "@/lib/order/server";
import { formatDate } from "@/lib/order/transfer";
import { getPublicSettings } from "@/lib/site/data";

/**
 * Exemple de certificat d'authenticité marqué « SPÉCIMEN » (13.2), lié depuis la page
 * « Authenticité et certificats ». Aucune donnée réelle : œuvre et acquéreur fictifs, signalés.
 */
export async function GET() {
  await connection();
  const s = await getPublicSettings();
  const pdf = await renderToBuffer(
    <CertificateDocument
      specimen
      line={{
        title: "Titre de l'œuvre",
        artist: "Nom de l'artiste",
        slug: null,
        details: "",
        kindLabel: "Pièce unique",
        technique: "Acrylique sur toile",
        quantity: 1,
        unitCents: 0,
        totalCents: 0,
        imagePath: null,
        reference: null,
        editionNumber: null,
        certificateNumber: null,
        dimensions: "80 × 80 cm",
      }}
      buyer="Prénom Nom"
      orderNumber="AE-00-00000"
      paidDate={formatDate(new Date().toISOString())}
      certificateId="SPÉCIMEN"
      signature="Signée en bas à droite"
      company={pdfCompany(s)}
      logo={await logo()}
      image={null}
    />,
  );
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="certificat-specimen-art-eclat.pdf"',
      "Cache-Control": "public, max-age=3600",
      "X-Robots-Tag": "noindex",
    },
  });
}
