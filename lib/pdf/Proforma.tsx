import { Document, Image as PdfImg, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatPrice } from "@/lib/money";
import type { OrderView } from "@/lib/order/view";

/**
 * Facture proforma (spec 24.5, 14.4) : « ne vaut pas facture ». Mêmes informations que la page
 * de confirmation et l'e-mail 1 (`OrderView`). Police Helvetica intégrée aux lecteurs PDF : les
 * espaces fines insécables (U+202F) y sont remplacées par des espaces insécables (D53).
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

const t = (s: string) => s.replace(/ /g, " ");
const price = (cents: number) => t(formatPrice(cents));

const c = { text: "#1c1c1c", muted: "#5c5c5c", border: "#cfcfcf", soft: "#f4f4f4" };

const st = StyleSheet.create({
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
        <View style={[st.row, { justifyContent: "space-between" }]}>
          <View style={{ width: "50%" }}>
            {logo && <PdfImg src={logo} style={{ width: 120, marginBottom: 8 }} />}
            <Text style={st.bold}>{company.legalName}</Text>
            <Text style={st.muted}>
              {company.legalForm} · capital {company.capital}
            </Text>
            <Text style={st.muted}>{company.address}</Text>
            <Text style={st.muted}>
              SIRET {company.siret} · {company.rcs}
            </Text>
            <Text style={st.muted}>TVA {company.vatNumber}</Text>
            <Text style={st.muted}>
              {company.email} · {company.phone}
            </Text>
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

        <Text style={st.title}>FACTURE PROFORMA — NE VAUT PAS FACTURE</Text>
        <Text>
          Commande {o.number} du {o.date}
        </Text>
        <Text>
          Œuvre(s) réservée(s) à votre nom jusqu&apos;au{" "}
          <Text style={st.bold}>{t(tr.deadline)}</Text>
        </Text>

        <View style={{ marginTop: 14 }}>
          <View style={[st.row, st.cell, { borderBottomColor: c.text }]}>
            <Text style={[st.h, { width: "12%", marginBottom: 0 }]}> </Text>
            <Text style={[st.h, { width: "63%", marginBottom: 0 }]}>Œuvre</Text>
            <Text style={[st.h, { width: "10%", marginBottom: 0, textAlign: "right" }]}>Qté</Text>
            <Text style={[st.h, { width: "15%", marginBottom: 0, textAlign: "right" }]}>
              Prix TTC
            </Text>
          </View>
          {o.lines.map((l, i) => (
            <View key={i} style={[st.row, st.cell]} wrap={false}>
              <View style={{ width: "12%" }}>
                {images[i] && (
                  <PdfImg
                    src={images[i]!}
                    style={{ width: 48, maxHeight: 60, objectFit: "contain" }}
                  />
                )}
              </View>
              <View style={{ width: "63%" }}>
                <Text style={st.bold}>{l.artist}</Text>
                <Text>{l.title}</Text>
                <Text style={st.muted}>{t(l.details)}</Text>
                {l.technique && <Text style={st.muted}>{l.technique}</Text>}
                {l.kindLabel && <Text style={st.muted}>{l.kindLabel}</Text>}
              </View>
              <Text style={{ width: "10%", textAlign: "right" }}>{l.quantity}</Text>
              <Text style={{ width: "15%", textAlign: "right" }}>{price(l.totalCents)}</Text>
            </View>
          ))}
          <View style={{ alignSelf: "flex-end", width: "45%", marginTop: 8 }}>
            <Total label="Sous-total" value={price(o.subtotalCents)} />
            <Total label="Livraison sécurisée et assurée" value={price(o.shippingCents)} />
            {o.discountCents > 0 && (
              <Total label="Carte cadeau" value={`−${price(o.discountCents)}`} />
            )}
            <Total label="Total TTC" value={price(o.totalCents)} strong />
            {vatMention && (
              <Text style={[st.muted, { marginTop: 4, textAlign: "right" }]}>{vatMention}</Text>
            )}
          </View>
        </View>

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
          <Text>Nos coordonnées bancaires ne changent jamais.</Text>
        </View>

        <Text style={st.footer} fixed>
          {company.legalName} · {company.legalForm} au capital de {company.capital} ·{" "}
          {company.address} · SIRET {company.siret} · {company.rcs} · TVA {company.vatNumber}
        </Text>
      </Page>
    </Document>
  );
}

function Total({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={[st.row, { justifyContent: "space-between", paddingVertical: 2 }]}>
      <Text style={strong ? [st.bold, { fontSize: 11 }] : st.muted}>{label}</Text>
      <Text style={strong ? [st.bold, { fontSize: 11 }] : {}}>{value}</Text>
    </View>
  );
}

function Field({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={[st.row, { paddingVertical: 1.5 }]}>
      <Text style={[st.muted, { width: "34%" }]}>{label}</Text>
      <Text style={strong ? st.bold : {}}>{value}</Text>
    </View>
  );
}
