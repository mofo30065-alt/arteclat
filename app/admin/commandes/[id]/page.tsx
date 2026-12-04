import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminField, OrderActionForm } from "@/components/admin/OrderActionForm";
import { ADMIN_STATUS } from "@/lib/admin/orders";
import { getAdmin } from "@/lib/auth";
import { formatPrice } from "@/lib/money";
import { loadOrderById, PAID_STATUSES, viewOf } from "@/lib/order/server";
import { formatDateTime, maskIban } from "@/lib/order/transfer";
import { getPublicSettings } from "@/lib/site/data";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());

/** Détail d'une commande (spec 16.3) : client, œuvres, frise, documents, actions. */
export default async function AdminOrderPage({ params }: PageProps<"/admin/commandes/[id]">) {
  const { id } = await params;
  // Le layout vérifie aussi l'accès, mais il s'exécute en parallèle : lecture par la clé secrète
  // seulement après ce contrôle.
  if (!isUuid(id) || !(await getAdmin())) notFound();
  const loaded = await loadOrderById(id);
  if (!loaded) notFound();
  const s = await getPublicSettings();
  const o = await viewOf(loaded, s);
  const order = loaded.order;
  const supabase = await createClient();
  const [{ data: events }, { data: notes }, { data: payments }, { data: withdrawals }] =
    await Promise.all([
      supabase
        .from("order_events")
        .select("id, type, message, visibility, created_at")
        .eq("order_id", id)
        .order("created_at"),
      supabase.from("order_notes").select("id, body, created_at").eq("order_id", id).order("created_at"),
      supabase
        .from("payments")
        .select("id, amount_cents, received_on, transfer_type, note")
        .eq("order_id", id)
        .order("created_at"),
      supabase
        .from("withdrawals")
        .select("id, first_name, last_name, email, iban, declaration, created_at")
        .eq("order_id", id)
        .order("created_at"),
    ]);

  const awaiting = o.status === "pending_payment" || o.status === "payment_partial";
  const refundable = o.amountReceivedCents - o.refundedCents;
  const showRefund =
    refundable > 0 &&
    (o.status === "withdrawal_requested" ||
      o.status === "cancelled" ||
      (PAID_STATUSES.has(o.status) && o.amountReceivedCents - o.refundedCents > o.totalCents));
  const refundDefault =
    o.status === "withdrawal_requested" || o.status === "cancelled"
      ? refundable
      : refundable - o.totalCents;
  const euros = (c: number) => (c / 100).toFixed(2).replace(".", ",");
  const docBase = `/commande/confirmation/${o.number}`;

  return (
    <div className="max-w-5xl space-y-8">
      <Link href="/admin/commandes" className="text-[14px] underline">
        ← Commandes
      </Link>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl uppercase tracking-[0.06em]">Commande {o.number}</h1>
          <p className="text-text-muted">
            Passée le {o.date} · référence de virement{" "}
            <span className="font-mono font-semibold text-text">{o.transfer.reference}</span>
          </p>
        </div>
        <p className="rounded-full bg-text px-3 py-1 text-[13px] font-semibold text-white">
          {ADMIN_STATUS[o.status] ?? o.status}
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-3">
        <Card title="Client">
          <p>
            {o.firstName} {o.lastName}
          </p>
          <p>
            <a href={`mailto:${o.email}`} className="underline">
              {o.email}
            </a>
          </p>
          {o.phone && <p>{o.phone}</p>}
          {o.company && (
            <p>
              {o.company.name}
              {o.company.vat ? ` — TVA ${o.company.vat}` : ""}
            </p>
          )}
        </Card>
        <Card title="Livraison">
          {o.shipping.map((l, i) => (
            <p key={i}>{l}</p>
          ))}
        </Card>
        <Card title="Paiement">
          <p>Total : {formatPrice(o.totalCents)}</p>
          <p>Reçu : {formatPrice(o.amountReceivedCents)}</p>
          {o.refundedCents > 0 && <p>Remboursé : {formatPrice(o.refundedCents)}</p>}
          {awaiting && (
            <p className="font-semibold">Réservée jusqu&apos;au {o.transfer.deadline}</p>
          )}
          {o.invoiceNumber && <p>Facture {o.invoiceNumber}</p>}
        </Card>
      </div>

      <Card title="Œuvres">
        <ul className="divide-y divide-border">
          {o.lines.map((l, i) => (
            <li key={i} className="flex justify-between gap-4 py-2">
              <span>
                <strong>{l.artist}</strong> — {l.title} ({l.details}
                {l.quantity > 1 ? `, × ${l.quantity}` : ""}){l.reference ? ` · réf. ${l.reference}` : ""}
              </span>
              <span>{formatPrice(l.totalCents)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-right text-[14px] text-text-muted">
          Sous-total {formatPrice(o.subtotalCents)} · livraison {formatPrice(o.shippingCents)}
          {o.discountCents > 0 ? ` · carte cadeau −${formatPrice(o.discountCents)}` : ""}
        </p>
        {o.note && <p className="mt-2">Note du client : {o.note}</p>}
      </Card>

      <section className="space-y-4">
        <h2 className="font-heading text-lg uppercase tracking-[0.06em]">Actions</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {awaiting && (
            <>
              <Card title="Confirmer la réception du virement">
                <OrderActionForm orderId={id} op="confirm_payment" label="Confirmer la réception">
                  <AdminField
                    label="Montant reçu (€)"
                    name="amount"
                    defaultValue={euros(o.transfer.amountCents)}
                    required
                  />
                  <AdminField label="Date de réception" name="received_on" type="date" defaultValue={today()} />
                  <label className="flex flex-col gap-1 text-[13px] font-semibold">
                    Type de virement
                    <select
                      name="transfer_type"
                      className="h-10 rounded-[6px] border border-border bg-white px-3 font-normal"
                    >
                      <option value="classique">Classique</option>
                      <option value="instantane">Instantané</option>
                    </select>
                  </label>
                  <AdminField label="Note (facultatif)" name="note" />
                </OrderActionForm>
              </Card>
              <Card title="Réservation">
                <OrderActionForm orderId={id} op="extend" label="Prolonger" variant="outline">
                  <AdminField label="Jours supplémentaires" name="days" type="number" defaultValue="3" />
                </OrderActionForm>
                <div className="mt-4">
                  <OrderActionForm orderId={id} op="remind" label="Relancer le client" variant="outline" />
                </div>
                <div className="mt-4">
                  <OrderActionForm
                    orderId={id}
                    op="cancel"
                    label="Annuler la commande"
                    variant="outline"
                    confirm="Annuler cette commande et remettre l'œuvre en vente ?"
                  >
                    <AdminField label="Motif" name="reason" placeholder="Ex. : demande du client" />
                  </OrderActionForm>
                </div>
              </Card>
            </>
          )}
          {o.status === "paid" && (
            <Card title="Préparation">
              <OrderActionForm orderId={id} op="preparing" label="Passer en préparation" variant="outline" />
            </Card>
          )}
          {(o.status === "paid" || o.status === "preparing") && (
            <Card title="Expédier">
              <OrderActionForm orderId={id} op="ship" label="Enregistrer l'expédition">
                <AdminField label="Transporteur" name="carrier" required placeholder="Ex. : Colissimo" />
                <AdminField label="Numéro de suivi" name="tracking_number" required />
                <AdminField label="Lien de suivi (facultatif)" name="tracking_url" type="url" placeholder="https://" />
              </OrderActionForm>
            </Card>
          )}
          {o.status === "shipped" && (
            <Card title="Livraison">
              <OrderActionForm orderId={id} op="delivered" label="Marquer livrée">
                <AdminField label="Date de livraison" name="delivered_on" type="date" defaultValue={today()} />
              </OrderActionForm>
            </Card>
          )}
          {showRefund && (
            <Card title={o.status === "withdrawal_requested" ? "Traiter la rétractation" : "Rembourser"}>
              <OrderActionForm
                orderId={id}
                op="refund"
                label="Enregistrer le remboursement"
                confirm="Confirmez-vous avoir effectué ce virement de remboursement ?"
              >
                <AdminField label="Montant remboursé (€)" name="amount" defaultValue={euros(refundDefault)} required />
                <AdminField label="Date du virement" name="refunded_on" type="date" defaultValue={today()} />
                {o.status === "withdrawal_requested" && (
                  <label className="flex items-center gap-2 text-[13px]">
                    <input type="checkbox" name="restock" className="size-4" />
                    Œuvre récupérée et vérifiée : la remettre en vente
                  </label>
                )}
                <AdminField label="Note (facultatif)" name="note" />
              </OrderActionForm>
            </Card>
          )}
          {o.status === "cancelled" && (
            <Card title="Virement reçu après l'annulation ?">
              <p className="mb-3 text-[14px]">
                Si l&apos;œuvre est encore disponible, réactivez la commande puis confirmez le
                paiement. Sinon, remboursez le client.
              </p>
              <OrderActionForm orderId={id} op="reactivate" label="Réactiver la commande" variant="outline" />
            </Card>
          )}
        </div>
      </section>

      <Card title="Documents">
        <ul className="flex flex-wrap gap-4 text-[14px]">
          <li>
            <a className="underline" href={`${docBase}/proforma?t=${order.access_token}`}>
              Proforma
            </a>
          </li>
          {o.invoiceNumber && (
            <li>
              <a className="underline" href={`${docBase}/facture?t=${order.access_token}`}>
                Facture {o.invoiceNumber}
              </a>
            </li>
          )}
          {o.paidDate &&
            o.lines.map((l, i) => (
              <li key={i}>
                <a className="underline" href={`${docBase}/certificat/${i + 1}?t=${order.access_token}`}>
                  Certificat — {l.title}
                </a>
              </li>
            ))}
          <li>
            <a className="underline" href={`${docBase}?t=${order.access_token}`}>
              Page client de la commande
            </a>
          </li>
        </ul>
      </Card>

      {(withdrawals ?? []).length > 0 && (
        <Card title="Rétractation">
          {withdrawals!.map((w) => (
            <div key={w.id} className="space-y-1">
              <p>
                Reçue le <strong>{formatDateTime(w.created_at)}</strong> — {w.first_name} {w.last_name} ({w.email})
              </p>
              <p className="italic">« {w.declaration} »</p>
              <p>IBAN de remboursement : {w.iban ? maskIban(w.iban) : "non fourni (à demander)"}</p>
            </div>
          ))}
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card title="Historique">
          <ol className="space-y-2 text-[14px]">
            {(events ?? []).map((e) => (
              <li key={e.id}>
                <span className="text-text-muted">{formatDateTime(e.created_at)}</span> — {e.message}
                {e.visibility === "internal" && <span className="text-text-muted"> (interne)</span>}
              </li>
            ))}
            {(payments ?? []).map((p) => (
              <li key={p.id} className="text-text-muted">
                Virement {p.transfer_type === "instantane" ? "instantané" : "classique"} de{" "}
                {formatPrice(p.amount_cents)} reçu le {p.received_on}
                {p.note ? ` — ${p.note}` : ""}
              </li>
            ))}
          </ol>
        </Card>
        <Card title="Notes internes">
          <ul className="mb-4 space-y-2 text-[14px]">
            {(notes ?? []).map((n) => (
              <li key={n.id}>
                <span className="text-text-muted">{formatDateTime(n.created_at)}</span> — {n.body}
              </li>
            ))}
          </ul>
          <OrderActionForm orderId={id} op="note" label="Ajouter la note" variant="outline">
            <label className="flex flex-col gap-1 text-[13px] font-semibold">
              Nouvelle note (jamais visible par le client)
              <textarea
                name="body"
                rows={3}
                required
                className="rounded-[6px] border border-border bg-white p-2 text-[14px] font-normal"
              />
            </label>
          </OrderActionForm>
        </Card>
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[6px] border border-border bg-white p-5 text-[15px]">
      <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.08em] text-text-muted">
        {title}
      </h2>
      {children}
    </section>
  );
}
