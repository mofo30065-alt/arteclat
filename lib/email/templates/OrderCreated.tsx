import { Column, Img, Link, Row, Section, Text } from "@react-email/components";
import { formatPrice } from "@/lib/money";
import type { OrderView } from "@/lib/order/view";
import { colors, EmailLayout, s, type EmailContext } from "./Layout";

/** Cid de l'image du QR code de virement, jointe au message. */
export const QR_CID = "qr-virement";

export function orderCreatedSubject(o: OrderView) {
  return `Votre commande ${o.number} — nos coordonnées pour le virement`;
}

/** Tableau de virement, identique à l'écran de confirmation et au PDF (12.1, 24.4). */
export function TransferTable({ o }: { o: OrderView }) {
  const t = o.transfer;
  const rows: [string, string, boolean?][] = [
    ["Bénéficiaire", t.holder],
    ["IBAN", t.iban],
    ["BIC", t.bic],
    ["Banque", t.bankName],
    ["Montant", t.amount, true],
    ["Référence (motif)", t.reference, true],
  ];
  return (
    <Section style={{ ...s.box, padding: "6px 18px" }}>
      {rows.map(([label, value, strong]) => (
        <Row key={label} style={{ borderBottom: `1px solid ${colors.bg}` }}>
          <Column style={{ width: "42%", padding: "9px 0", fontSize: "13px", color: colors.muted }}>
            {label}
          </Column>
          <Column
            style={{
              padding: "9px 0",
              fontSize: "15px",
              color: colors.text,
              fontWeight: strong ? 700 : 400,
              fontFamily:
                label === "IBAN" || label === "BIC" ? "Menlo, Consolas, monospace" : undefined,
            }}
          >
            {value}
          </Column>
        </Row>
      ))}
    </Section>
  );
}

/** E-mail 1 « Votre commande et nos coordonnées bancaires » (spec 19, texte 24.4). */
export function OrderCreatedEmail({
  o,
  ctx,
  orderUrl,
  shippingDelay,
  imageUrl,
}: {
  o: OrderView;
  ctx: EmailContext;
  orderUrl: string;
  shippingDelay: string;
  imageUrl: (path: string) => string;
}) {
  const t = o.transfer;
  const works =
    o.lines.length === 1
      ? `${o.lines[0]!.title} de ${o.lines[0]!.artist} est désormais réservée`
      : `Vos ${o.lines.length} œuvres sont désormais réservées`;
  return (
    <EmailLayout
      preview={`Réservée jusqu'au ${t.deadline} — virement de ${t.amount}, référence ${t.reference}`}
      ctx={ctx}
    >
      {t.demo && (
        <Text style={{ ...s.box, ...s.p, borderColor: "#b26a00", color: "#b26a00" }}>
          Coordonnées bancaires de démonstration : n&apos;effectuez aucun virement.
        </Text>
      )}
      <Text style={s.p}>Bonjour {o.firstName},</Text>
      <Text style={s.p}>
        Merci pour votre commande {o.number}. <strong>{works}</strong> à votre nom jusqu&apos;au{" "}
        <strong>{t.deadline}</strong>.
      </Text>

      <Section style={{ margin: "8px 0 20px" }}>
        {o.lines.map((l) => (
          <Row key={`${l.slug}-${l.details}`} style={{ marginBottom: "10px" }}>
            <Column style={{ width: "76px", verticalAlign: "top" }}>
              {l.imagePath && (
                <Img src={imageUrl(l.imagePath)} alt="" width="64" style={{ maxHeight: "80px" }} />
              )}
            </Column>
            <Column style={{ verticalAlign: "top" }}>
              <Text style={{ ...s.p, margin: 0, fontWeight: 700, textTransform: "uppercase" }}>
                {l.artist}
              </Text>
              <Text style={{ ...s.p, margin: 0 }}>{l.title}</Text>
              <Text style={{ ...s.muted, margin: 0 }}>
                {l.details}
                {l.quantity > 1 ? ` — quantité ${l.quantity}` : ""}
              </Text>
            </Column>
            <Column style={{ width: "90px", textAlign: "right", verticalAlign: "top", ...s.p }}>
              {formatPrice(l.totalCents)}
            </Column>
          </Row>
        ))}
        <Text style={{ ...s.muted, textAlign: "right", margin: "6px 0 0" }}>
          Sous-total {formatPrice(o.subtotalCents)} · Livraison assurée{" "}
          {formatPrice(o.shippingCents)}
          {o.discountCents > 0 ? ` · Carte cadeau −${formatPrice(o.discountCents)}` : ""}
        </Text>
        <Text style={{ ...s.p, textAlign: "right", fontWeight: 700, margin: 0 }}>
          Total TTC {formatPrice(o.totalCents)}
        </Text>
      </Section>

      <Text style={s.p}>
        Pour finaliser votre achat, effectuez un virement avec les informations suivantes :
      </Text>
      <TransferTable o={o} />
      <Text style={s.p}>
        Indiquez impérativement la référence <strong>{t.reference}</strong> dans le libellé (motif)
        de votre virement : c&apos;est elle qui nous permet d&apos;associer votre paiement à votre
        commande.
      </Text>

      <Section style={{ textAlign: "center", margin: "4px 0 18px" }}>
        <Img
          src={`cid:${QR_CID}`}
          alt="QR code de virement"
          width="150"
          height="150"
          style={{ margin: "0 auto" }}
        />
        <Text style={s.muted}>
          Si votre application bancaire le permet, scannez ce code pour préremplir le virement.
        </Text>
      </Section>

      <Text style={s.p}>
        Le bénéficiaire indiqué peut être un gestionnaire mandaté par Art Éclat pour encaisser les
        paiements ; son nom peut donc différer de « Art Éclat ». Votre banque vérifiera que le nom
        correspond à l&apos;IBAN : saisissez exactement « {t.holder} ». Si elle signale une
        non-correspondance, n&apos;effectuez pas le virement et contactez-nous.
      </Text>
      <Text style={s.p}>
        Astuce : le virement instantané est gratuit et votre paiement nous parvient en quelques
        secondes. Un virement classique met en général 1 à 3 jours ouvrés.
      </Text>

      <Text style={s.h2}>Et ensuite ?</Text>
      <Text style={s.p}>
        Dès réception de votre virement, nous vous envoyons votre facture et préparons votre œuvre
        pour une expédition sous {shippingDelay}, assurée. Vous recevrez ensuite le numéro de suivi.
      </Text>

      <Section style={{ margin: "22px 0" }}>
        <Link href={orderUrl} style={s.button}>
          Voir ma commande
        </Link>
      </Section>

      <Text style={s.p}>
        Une question ? Répondez simplement à cet e-mail
        {ctx.whatsappHref ? (
          <>
            {" "}
            ou{" "}
            <Link href={ctx.whatsappHref} style={{ color: colors.text }}>
              écrivez-nous sur WhatsApp
            </Link>
          </>
        ) : null}
        {ctx.company.phone ? ` Vous pouvez aussi nous appeler au ${ctx.company.phone}.` : "."}
      </Text>
      <Text style={s.p}>L&apos;équipe Art Éclat</Text>
      <Text style={s.muted}>Facture proforma jointe.</Text>
    </EmailLayout>
  );
}
