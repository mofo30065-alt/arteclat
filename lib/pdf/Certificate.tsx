import { Document, Image as PdfImg, Page, Text, View } from "@react-pdf/renderer";
import type { OrderLine } from "@/lib/order/view";
import { c, Field, LegalFooter, st, t, type PdfCompany, type PdfImage } from "./common";

/**
 * Certificat d'authenticité (spec 15, « Ma collection ») : un par œuvre achetée, édité par
 * Art Éclat au nom de l'artiste (dépôt-vente, D24). Disponible une fois le paiement reçu.
 */
export function CertificateDocument({
  line,
  buyer,
  orderNumber,
  paidDate,
  certificateId,
  signature,
  company,
  logo,
  image,
  specimen = false,
}: {
  line: OrderLine;
  buyer: string;
  orderNumber: string;
  paidDate: string;
  /** Numéro du certificat : celui de l'œuvre s'il existe, sinon « AE-26-00123-1 ». */
  certificateId: string;
  /** Signature de l'œuvre (« Signée en bas à droite »), si elle est renseignée. */
  signature: string | null;
  company: PdfCompany;
  logo: PdfImage | null;
  image: PdfImage | null;
  /** Exemple public (page « Authenticité et certificats », 13.2) : filigrane « SPÉCIMEN ». */
  specimen?: boolean;
}) {
  const nature =
    line.kindLabel && line.editionNumber
      ? `${line.kindLabel} — exemplaire n° ${line.editionNumber}`
      : line.kindLabel;
  return (
    <Document
      title={`Certificat d'authenticité — ${line.title}`}
      author={company.legalName}
      language="fr"
    >
      <Page size="A4" style={[st.page, { padding: 48 }]}>
        {specimen && (
          <Text
            fixed
            style={{
              position: "absolute",
              top: 360,
              left: 0,
              right: 0,
              textAlign: "center",
              fontFamily: "Helvetica-Bold",
              fontSize: 96,
              letterSpacing: 8,
              color: "#d8d8d8",
              transform: "rotate(-35deg)",
            }}
          >
            SPÉCIMEN
          </Text>
        )}
        <View style={{ alignItems: "center" }}>
          {logo && <PdfImg src={logo} style={{ width: 140, marginBottom: 18 }} />}
          <Text style={[st.title, { fontSize: 18, marginTop: 0, letterSpacing: 2 }]}>
            CERTIFICAT D&apos;AUTHENTICITÉ
          </Text>
          <Text style={[st.muted, { marginTop: 4 }]}>N° {certificateId}</Text>
        </View>

        <View style={[st.row, { marginTop: 28, gap: 20 }]}>
          <View style={{ width: "38%", alignItems: "center", justifyContent: "center" }}>
            {image ? (
              <PdfImg
                src={image}
                style={{ maxWidth: "100%", maxHeight: 220, objectFit: "contain" }}
              />
            ) : (
              <View
                style={{
                  width: "100%",
                  height: 160,
                  backgroundColor: c.soft,
                  borderRadius: 4,
                }}
              />
            )}
          </View>
          <View style={{ width: "62%" }}>
            <Text style={[st.bold, { fontSize: 14 }]}>{line.artist}</Text>
            <Text style={{ fontSize: 13, marginBottom: 10 }}>{line.title}</Text>
            {line.technique && <Field label="Technique" value={line.technique} />}
            {line.dimensions && <Field label="Dimensions" value={t(line.dimensions)} />}
            {nature && <Field label="Nature" value={nature} />}
            {signature && <Field label="Signature" value={signature} />}
            {line.reference && <Field label="Référence" value={line.reference} />}
          </View>
        </View>

        <View style={[st.box, { marginTop: 28, padding: 16 }]}>
          <Text style={{ fontSize: 10.5, lineHeight: 1.6 }}>
            {company.legalName} certifie que l&apos;œuvre décrite ci-dessus est une œuvre
            authentique de {line.artist}, confiée par l&apos;artiste en dépôt-vente et vendue par{" "}
            {company.legalName} à {buyer} (commande {orderNumber}, réglée le {paidDate}).
          </Text>
        </View>

        <View style={[st.row, { marginTop: 36, justifyContent: "flex-end" }]}>
          <View style={{ width: "45%" }}>
            <Text style={st.muted}>Fait le {paidDate}</Text>
            <Text style={[st.bold, { marginTop: 4 }]}>Pour {company.legalName}</Text>
            <View style={{ marginTop: 36, borderBottomWidth: 0.5, borderBottomColor: c.text }} />
            <Text style={[st.muted, { fontSize: 8, marginTop: 3 }]}>Signature et cachet</Text>
          </View>
        </View>

        <LegalFooter company={company} />
      </Page>
    </Document>
  );
}
