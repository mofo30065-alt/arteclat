import { Document, Image as PdfImg, Page, Text, View } from "@react-pdf/renderer";
import type { OrderView } from "@/lib/order/view";
import {
  Field,
  LegalFooter,
  LinesTable,
  PartiesHeader,
  st,
  t,
  type PdfCompany,
  type PdfImage,
} from "./common";

export type { PdfCompany, PdfImage } from "./common";

/**
 * Facture proforma (spec 24.5, 14.4) : « ne vaut pas facture ». Mêmes informations que la page
 * de confirmation et l'e-mail 1 (`OrderView`).
 */

export function ProformaDocument({
  o,
  company,
  vatMention,
  reservationDays,
  withdrawalDays,
  logo,
  qr,
  images,
}: {
  o: OrderView;
  company: PdfCompany;
  vatMention: string | null;
  reservationDays: number;
  withdrawalDays: number;
  logo: PdfImage | null;
  qr: PdfImage;
  /** Vignettes des œuvres, dans l'ordre des lignes (null si indisponible). */
  images: (PdfImage | null)[];
}) {
  const tr = o.transfer;
  return (
    <Document title={`Facture proforma ${o.number}`} author={company.legalName} language="fr">
      <Page size="A4" style={st.page}>
        <PartiesHeader o={o} company={company} logo={logo} />

        <Text style={st.title}>FACTURE PROFORMA — NE VAUT PAS FACTURE</Text>
        <Text>
          Commande {o.number} du {o.date}
        </Text>
        <Text>
          Œuvre(s) réservée(s) à votre nom jusqu&apos;au{" "}
          <Text style={st.bold}>{t(tr.deadline)}</Text>
        </Text>

        <LinesTable o={o} images={images} vatMention={vatMention} />

        <View style={[st.box, st.row]} wrap={false}>
          <View style={{ width: "72%" }}>
            <Text style={st.h}>Coordonnées de virement</Text>
            {tr.demo && (
              <Text style={[st.bold, { color: "#b26a00", marginBottom: 4 }]}>
                Coordonnées de démonstration : n&apos;effectuez aucun virement.
              </Text>
            )}
            <Field label="Bénéficiaire" value={tr.holder} />
            <Field label="IBAN" value={tr.iban} />
            <Field label="BIC" value={tr.bic} />
            <Field label="Banque" value={tr.bankName} />
            <Field label="Montant exact" value={t(tr.amount)} strong />
            <Field label="Référence (motif)" value={tr.reference} strong />
            <Text style={[st.muted, { marginTop: 6 }]}>
              Le bénéficiaire peut être un gestionnaire mandaté par Art Éclat pour encaisser les
              paiements ; son nom peut donc différer de « Art Éclat ».
            </Text>
            <Text style={[st.muted, { marginTop: 6 }]}>
              Indiquez impérativement la référence {tr.reference} dans le motif du virement.
            </Text>
          </View>
          <View style={{ width: "28%", alignItems: "center" }}>
            <PdfImg src={qr} style={{ width: 110, height: 110 }} />
            <Text style={[st.muted, { fontSize: 7.5, textAlign: "center" }]}>
              QR code de virement (si votre banque le permet)
            </Text>
          </View>
        </View>

        <View style={{ marginTop: 14 }}>
          <Text style={st.h}>Conditions</Text>
          <Text>
            L&apos;œuvre est réservée à votre nom pendant {reservationDays} jours à compter de la
            commande. Sans paiement à cette date, la commande est annulée automatiquement, sans
            frais, et l&apos;œuvre est remise en vente.
          </Text>
          <Text>
            Vous disposez d&apos;un délai de {withdrawalDays} jours à compter de la réception pour
            exercer votre droit de rétractation, en ligne via le lien « Renoncer au contrat ici ».
          </Text>
          <Text>
            Les coordonnées peuvent être modifiées. Si elles changent avant votre paiement, les
            nouvelles instructions vous seront envoyées par e-mail et mises à jour sur la page de
            votre commande. Utilisez toujours les plus récentes.
          </Text>
        </View>

        <LegalFooter company={company} />
      </Page>
    </Document>
  );
}
