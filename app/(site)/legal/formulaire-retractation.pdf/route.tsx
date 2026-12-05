import { renderToBuffer } from "@react-pdf/renderer";
import { connection } from "next/server";
import { publicEnv } from "@/lib/env";
import { logo, pdfCompany } from "@/lib/order/server";
import { WithdrawalFormDocument } from "@/lib/pdf/WithdrawalFormPdf";
import { getPublicSettings } from "@/lib/site/data";

/** Formulaire type de rétractation en PDF (14.5), avec l'identité du vendeur à jour. */
export async function GET() {
  await connection();
  const s = await getPublicSettings();
  const pdf = await renderToBuffer(
    <WithdrawalFormDocument
      company={pdfCompany(s)}
      logo={await logo()}
      onlineUrl={`${publicEnv.siteUrl.replace(/^https?:\/\//, "")}/renoncer-au-contrat`}
    />,
  );
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="formulaire-retractation-art-eclat.pdf"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
