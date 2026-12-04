import { Document, Page, Text, View } from "@react-pdf/renderer";
import type { OrderView } from "@/lib/order/view";
import {
  Field,
  LegalFooter,
  LinesTable,
  PartiesHeader,
  price,
  st,
  type PdfCompany,
  type PdfImage,
} from "./common";

/**
 * Facture définitive (spec 14.4) : émise à la confirmation du paiement, numéro chronologique et
 * continu (`FA-000001`, compteur sans trou), désignation précise de chaque œuvre, mention de TVA
 * selon le régime choisi, date et mode de paiement. Générée une fois puis conservée telle quelle.
 */
export function InvoiceDocument({
  o,
  company,
  vatMention,
  logo,
  images,
}: {
  o: OrderView & { invoiceNumber: string; paidDate: string };
  company: PdfCompany;
  vatMention: string | null;
  logo: PdfImage | null;
  images: (PdfImage | null)[];
}) {
  return (
    <Document title={`Facture ${o.invoiceNumber}`} author={company.legalName} language="fr">
      <Page size="A4" style={st.page}>
        <PartiesHeader o={o} company={company} logo={logo} />

        <Text style={st.title}>FACTURE N° {o.invoiceNumber}</Text>
        <Text>Date de facture : {o.paidDate}</Text>
        <Text>
          Commande {o.number} du {o.date}
        </Text>

        <LinesTable o={o} images={images} vatMention={vatMention} detailed />

        <View style={st.box} wrap={false}>
          <Text style={st.h}>Règlement</Text>
          <Field label="Mode de paiement" value="Virement bancaire" />
          <Field label="Date de paiement" value={o.paidDate} />
          <Field label="Montant reçu" value={price(o.amountReceivedCents)} strong />
          <Field label="Référence du virement" value={o.transfer.reference} />
          <Text style={[st.muted, { marginTop: 6 }]}>Facture acquittée.</Text>
        </View>

        <View style={{ marginTop: 14 }}>
          <Text style={st.muted}>
            Œuvres confiées par les artistes en dépôt-vente, vendues et expédiées par{" "}
            {company.legalName}.
          </Text>
          <Text style={st.muted}>
            Le certificat d&apos;authenticité de chaque œuvre est disponible dans votre espace
            client et sur la page de votre commande.
          </Text>
        </View>

        <LegalFooter company={company} />
      </Page>
    </Document>
  );
}
