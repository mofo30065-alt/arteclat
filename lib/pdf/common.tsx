import { Image as PdfImg, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatPrice } from "@/lib/money";
import type { OrderView } from "@/lib/order/view";

/**
 * Éléments communs aux PDF (proforma, facture, certificat ; spec 24.5). Police Helvetica intégrée
 * aux lecteurs PDF : les espaces fines insécables (U+202F) y sont remplacées par des espaces
 * insécables (D53).
 */

export type PdfCompany = {
  legalName: string;
  legalForm: string;
  capital: string;
  address: string;
  siret: string;
  rcs: string;
  vatNumber: string;
  email: string;
  phone: string;
};

export type PdfImage = { data: Buffer; format: "png" | "jpg" };

export const t = (s: string) => s.replace(/ /g, " ");
export const price = (cents: number) => t(formatPrice(cents));

export const c = { text: "#1c1c1c", muted: "#5c5c5c", border: "#cfcfcf", soft: "#f4f4f4" };

export const st = StyleSheet.create({
  page: { padding: 36, fontFamily: "Helvetica", fontSize: 9.5, color: c.text, lineHeight: 1.4 },
  row: { flexDirection: "row" },
  muted: { color: c.muted },
  bold: { fontFamily: "Helvetica-Bold" },
  title: { fontFamily: "Helvetica-Bold", fontSize: 13, letterSpacing: 0.6, marginTop: 18 },
  h: {
    fontFamily: "Helvetica-Bold",
    fontSize: 9,
    letterSpacing: 0.8,
    marginBottom: 4,
    textTransform: "uppercase",
  },
  cell: { paddingVertical: 6, borderBottomWidth: 0.5, borderBottomColor: c.border },
  box: { borderWidth: 1, borderColor: c.text, borderRadius: 4, padding: 12, marginTop: 14 },
  footer: {
    position: "absolute",
    left: 36,
    right: 36,
    bottom: 24,
    fontSize: 7.5,
    color: c.muted,
    textAlign: "center",
  },
});

/** En-tête : vendeur à gauche, client (adresse de facturation) à droite. */
export function PartiesHeader({
  o,
  company,
  logo,
}: {
  o: OrderView;
  company: PdfCompany;
  logo: PdfImage | null;
}) {
  const legalDetails = [
    company.legalForm ? `Forme juridique : ${company.legalForm}` : "",
    company.capital ? `Capital : ${company.capital}` : "",
    company.address,
    [company.siret ? `SIRET ${company.siret}` : "", company.rcs ? `RCS ${company.rcs}` : ""]
      .filter(Boolean)
      .join(" · "),
    company.vatNumber ? `TVA ${company.vatNumber}` : "",
    [company.email, company.phone].filter(Boolean).join(" · "),
  ].filter(Boolean);

  return (
    <View style={[st.row, { justifyContent: "space-between" }]}>
      <View style={{ width: "50%" }}>
        {logo && <PdfImg src={logo} style={{ width: 120, marginBottom: 8 }} />}
        <Text style={st.bold}>{company.legalName}</Text>
        {legalDetails.map((detail) => (
          <Text key={detail} style={st.muted}>
            {detail}
          </Text>
        ))}
      </View>
      <View style={{ width: "42%" }}>
        <Text style={st.h}>Client</Text>
        {o.billing.map((l, i) => (
          <Text key={i}>{l}</Text>
        ))}
        {o.company && (
          <Text>
            {o.company.name}
            {o.company.vat ? ` — TVA ${o.company.vat}` : ""}
          </Text>
        )}
        <Text style={st.muted}>{o.email}</Text>
        {o.phone && <Text style={st.muted}>{o.phone}</Text>}
      </View>
    </View>
  );
}

/** Tableau des œuvres et totaux. `detailed` : référence et n° d'exemplaire (facture, 14.4). */
export function LinesTable({
  o,
  images,
  vatMention,
  detailed = false,
}: {
  o: OrderView;
  images: (PdfImage | null)[];
  vatMention: string | null;
  detailed?: boolean;
}) {
  return (
    <View style={{ marginTop: 14 }}>
      <View style={[st.row, st.cell, { borderBottomColor: c.text }]}>
        <Text style={[st.h, { width: "12%", marginBottom: 0 }]}> </Text>
        <Text style={[st.h, { width: "63%", marginBottom: 0 }]}>Œuvre</Text>
        <Text style={[st.h, { width: "10%", marginBottom: 0, textAlign: "right" }]}>Qté</Text>
        <Text style={[st.h, { width: "15%", marginBottom: 0, textAlign: "right" }]}>Prix TTC</Text>
      </View>
      {o.lines.map((l, i) => (
        <View key={i} style={[st.row, st.cell]} wrap={false}>
          <View style={{ width: "12%" }}>
            {images[i] && (
              <PdfImg src={images[i]!} style={{ width: 48, maxHeight: 60, objectFit: "contain" }} />
            )}
          </View>
          <View style={{ width: "63%" }}>
            <Text style={st.bold}>{l.artist}</Text>
            <Text>{l.title}</Text>
            <Text style={st.muted}>{t(l.details)}</Text>
            {l.technique && <Text style={st.muted}>{l.technique}</Text>}
            {l.kindLabel && (
              <Text style={st.muted}>
                {l.kindLabel}
                {detailed && l.editionNumber ? ` — exemplaire n° ${l.editionNumber}` : ""}
              </Text>
            )}
            {detailed && l.reference && <Text style={st.muted}>Référence {l.reference}</Text>}
          </View>
          <Text style={{ width: "10%", textAlign: "right" }}>{l.quantity}</Text>
          <Text style={{ width: "15%", textAlign: "right" }}>{price(l.totalCents)}</Text>
        </View>
      ))}
      <View style={{ alignSelf: "flex-end", width: "45%", marginTop: 8 }}>
        <Total label="Sous-total" value={price(o.subtotalCents)} />
        <Total label="Livraison sécurisée et assurée" value={price(o.shippingCents)} />
        {o.discountCents > 0 && <Total label="Carte cadeau" value={`−${price(o.discountCents)}`} />}
        <Total label="Total TTC" value={price(o.totalCents)} strong />
        {vatMention && (
          <Text style={[st.muted, { marginTop: 4, textAlign: "right" }]}>{vatMention}</Text>
        )}
      </View>
    </View>
  );
}

export function LegalFooter({ company }: { company: PdfCompany }) {
  return (
    <Text style={st.footer} fixed>
      {company.legalName}
      {company.legalForm && <> · {company.legalForm}</>}
      {company.capital && <> · capital {company.capital}</>}
      {company.address && <> · {company.address}</>}
      {company.siret && <> · SIRET {company.siret}</>}
      {company.rcs && <> · {company.rcs}</>}
      {company.vatNumber && <> · TVA {company.vatNumber}</>}
    </Text>
  );
}

export function Total({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <View style={[st.row, { justifyContent: "space-between", paddingVertical: 2 }]}>
      <Text style={strong ? [st.bold, { fontSize: 11 }] : st.muted}>{label}</Text>
      <Text style={strong ? [st.bold, { fontSize: 11 }] : {}}>{value}</Text>
    </View>
  );
}

export function Field({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <View style={[st.row, { paddingVertical: 1.5 }]}>
      <Text style={[st.muted, { width: "34%" }]}>{label}</Text>
      <Text style={strong ? st.bold : {}}>{value}</Text>
    </View>
  );
}
