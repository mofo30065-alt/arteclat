import { Link, Section, Text } from "@react-email/components";
import { formatPrice } from "@/lib/money";
import type { OrderView } from "@/lib/order/view";
import { EmailLayout, s, type EmailContext } from "./Layout";
import { TransferTable } from "./OrderCreated";

export function adminNewOrderSubject(o: OrderView) {
  return `[Nouvelle commande] ${o.number} — ${formatPrice(o.totalCents)} en attente de virement`;
}

/** E-mail A1 « Nouvelle commande » (spec 19) : récapitulatif et lien vers l'admin. */
export function AdminNewOrderEmail({
  o,
  ctx,
  adminUrl,
}: {
  o: OrderView;
  ctx: EmailContext;
  adminUrl: string;
}) {
  return (
    <EmailLayout preview={`${o.firstName} ${o.lastName} — ${formatPrice(o.totalCents)}`} ctx={ctx}>
      <Text style={s.h1}>Nouvelle commande {o.number}</Text>
      <Text style={s.p}>
        <strong>
          {o.firstName} {o.lastName}
        </strong>{" "}
        · {o.email}
        {o.phone ? ` · ${o.phone}` : ""}
        <br />
        Commande du {o.date}, réservée jusqu&apos;au {o.transfer.deadline}.
      </Text>

      <Text style={s.h2}>Œuvres</Text>
      {o.lines.map((l) => (
        <Text key={`${l.slug}-${l.details}`} style={{ ...s.p, margin: "0 0 6px" }}>
          {l.artist} — {l.title} ({l.details}
          {l.quantity > 1 ? `, × ${l.quantity}` : ""}) : {formatPrice(l.totalCents)}
        </Text>
      ))}
      <Text style={s.p}>
        Sous-total {formatPrice(o.subtotalCents)} · Livraison {formatPrice(o.shippingCents)}
        {o.discountCents > 0 ? ` · Carte cadeau −${formatPrice(o.discountCents)}` : ""} ·{" "}
        <strong>Total {formatPrice(o.totalCents)}</strong>
      </Text>

      <Text style={s.h2}>Virement attendu</Text>
      <TransferTable o={o} />

      <Text style={s.h2}>Livraison</Text>
      <Text style={s.p}>
        {o.shipping.map((l, i) => (
          <span key={i}>
            {l}
            <br />
          </span>
        ))}
      </Text>
      {o.company && (
        <Text style={s.p}>
          Société : {o.company.name}
          {o.company.vat ? ` — TVA ${o.company.vat}` : ""}
        </Text>
      )}
      {o.note && <Text style={s.p}>Note du client : {o.note}</Text>}

      <Section style={{ margin: "22px 0" }}>
        <Link href={adminUrl} style={s.button}>
          Ouvrir l&apos;administration
        </Link>
      </Section>
    </EmailLayout>
  );
}
