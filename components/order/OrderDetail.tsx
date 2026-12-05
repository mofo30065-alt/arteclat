import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { AccountInvite, CancelOrderButton } from "@/components/order/OrderActions";
import { CopyButton, PrintButton } from "@/components/order/CopyButton";
import {
  IconCheck,
  IconDownload,
  IconInfo,
  IconShield,
  IconTruck,
  IconWhatsApp,
} from "@/components/ui/icons";
import { formatPrice } from "@/lib/money";
import { qrSvg } from "@/lib/order/qr";
import { certificateId, PAID_STATUSES, viewOf, type LoadedOrder } from "@/lib/order/server";
import { epcPayload } from "@/lib/order/transfer";
import { canWithdraw, type OrderView } from "@/lib/order/view";
import { getPublicSettings } from "@/lib/site/data";
import type { PublicSettings } from "@/lib/site/types";
import { whatsappHref } from "@/lib/site/whatsapp";
import { artworkImageUrl } from "@/lib/storage";

const PENDING = new Set(["pending_payment", "payment_partial"]);

/**
 * Page d'une commande (spec 12.6, 15) : instructions de virement tant qu'elle n'est pas payée,
 * puis suivi, documents (proforma, facture, certificats), annulation et rétractation. Partagée
 * par le lien sécurisé (numéro + jeton) et l'espace client ; les informations de virement
 * viennent de `transferDetails`, comme l'e-mail et le PDF.
 */
export async function OrderDetail({
  loaded,
  viewer,
}: {
  loaded: LoadedOrder;
  /** `guest` : lien sécurisé sans session ; `account` : client connecté, propriétaire. */
  viewer: "guest" | "account";
}) {
  const token = loaded.order.access_token;
  const s = await getPublicSettings();
  const o = await viewOf(loaded, s);
  const t = o.transfer;
  const pending = PENDING.has(o.status);
  const qr = pending ? await qrSvg(epcPayload(t)) : null;
  const docBase = `/commande/confirmation/${o.number}`;
  const proformaHref = `${docBase}/proforma?t=${token}`;
  const paid = PAID_STATUSES.has(o.status);
  const withdrawal = canWithdraw(o.status, loaded.order.delivered_at, s.shop.withdrawal_days);

  return (
    <div className="space-y-12">
      <Header o={o} pending={pending} />
      <Timeline status={o.status} />

      {o.tracking && (o.status === "shipped" || o.status === "delivered") && (
        <section
          aria-labelledby="expedition"
          className="flex flex-wrap items-center gap-4 rounded-[6px] border border-border bg-bg-alt p-5 text-[15px]"
        >
          <IconTruck size={28} aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h2 id="expedition" className="font-semibold">
              Expédiée le {o.shippedDate} avec {o.tracking.carrier}
            </h2>
            <p>
              Numéro de suivi : <span className="font-mono">{o.tracking.number}</span>
              {o.deliveredDate ? ` · livrée le ${o.deliveredDate}` : ""}
            </p>
          </div>
          {o.tracking.url && (
            <a
              href={o.tracking.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center rounded-[6px] bg-btn-bg px-5 text-[13px] font-semibold uppercase tracking-[0.08em] text-btn-text"
            >
              Suivre mon colis
            </a>
          )}
        </section>
      )}

      {pending && qr && (
        <>
          <section aria-labelledby="virement" className="space-y-5">
            {t.demo && (
              <p
                role="note"
                className="rounded-[6px] border-2 border-warning bg-warning/10 p-4 text-[15px] font-semibold"
              >
                Coordonnées bancaires de démonstration : n&apos;effectuez aucun virement. Les
                coordonnées réelles seront affichées ici dès qu&apos;elles auront été saisies dans
                l&apos;administration.
              </p>
            )}
            {o.status === "payment_partial" && (
              <p className="rounded-[6px] border border-border bg-bg-alt p-4 text-[15px]">
                Nous avons reçu {formatPrice(o.amountReceivedCents)}. Il reste{" "}
                <strong>{t.amount}</strong> à régler.
              </p>
            )}
            <div className="rounded-[8px] border-2 border-text bg-white p-5 sm:p-8">
              <h2
                id="virement"
                className="mb-5 font-heading text-lg uppercase tracking-[0.06em] sm:text-xl"
              >
                Vos informations de virement
              </h2>
              <div className="grid gap-8 md:grid-cols-[1fr_200px]">
                <dl className="divide-y divide-border text-[15px]">
                  <Row
                    label="Bénéficiaire (titulaire du compte)"
                    value={t.holder}
                    copy={t.holder}
                    copyLabel="le bénéficiaire"
                    done="Bénéficiaire copié"
                  />
                  <Row
                    label="IBAN"
                    value={t.iban}
                    copy={t.ibanRaw}
                    copyLabel="l'IBAN"
                    done="IBAN copié"
                    mono
                  />
                  <Row
                    label="BIC"
                    value={t.bic}
                    copy={t.bic}
                    copyLabel="le BIC"
                    done="BIC copié"
                    mono
                  />
                  <Row label="Banque" value={t.bankName} />
                  <Row
                    label="Montant exact"
                    value={t.amount}
                    copy={(t.amountCents / 100).toFixed(2).replace(".", ",")}
                    copyLabel="le montant"
                    done="Montant copié"
                    strong
                  />
                  <Row
                    label="Référence à indiquer dans le motif"
                    value={t.reference}
                    copy={t.reference}
                    copyLabel="la référence"
                    done="Référence copiée"
                    highlight
                  />
                </dl>
                <figure className="flex flex-col items-center gap-2 self-start text-center">
                  <div
                    role="img"
                    aria-label={`QR code de virement : ${t.amount} à ${t.holder}, référence ${t.reference}`}
                    className="w-[180px] [&_svg]:h-auto [&_svg]:w-full"
                    dangerouslySetInnerHTML={{ __html: qr }}
                  />
                  <figcaption className="text-[13px] text-text-muted">
                    Si votre application bancaire le permet, scannez ce code pour préremplir le
                    virement.
                  </figcaption>
                </figure>
              </div>
            </div>
            <p className="text-[15px]">
              Indiquez impérativement la référence <strong>{t.reference}</strong> dans le libellé
              (motif) de votre virement : c&apos;est elle qui nous permet d&apos;associer votre
              paiement à votre commande.
            </p>

            {/* Action principale : suivre la commande ; PDF et impression restent discrets. */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 print:hidden">
              {viewer === "guest" && (
                <Link
                  href="/compte"
                  className="inline-flex h-12 items-center rounded-[6px] bg-btn-bg px-6 text-[13px] font-semibold uppercase tracking-[0.08em] text-btn-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
                >
                  Suivre ma commande
                </Link>
              )}
              <a
                href={proformaHref}
                download
                className="inline-flex items-center gap-1.5 text-[14px] text-text-muted underline underline-offset-4 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
              >
                <IconDownload size={16} />
                Télécharger la facture proforma (PDF)
              </a>
              <PrintButton className="inline-flex items-center text-[14px] text-text-muted underline underline-offset-4 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text" />
            </div>
          </section>

          <div className="grid gap-4 md:grid-cols-3">
            <Box title="Vérification du bénéficiaire" icon={<IconInfo size={20} />}>
              Depuis le 9 octobre 2025, votre banque vérifie que le nom du bénéficiaire correspond
              bien à l&apos;IBAN avant chaque virement. Saisissez exactement « {t.holder} » : votre
              banque doit confirmer la correspondance. Si elle vous signale une non-correspondance,
              n&apos;envoyez pas le virement et contactez-nous.
            </Box>
            <Box title="Conseil" icon={<IconInfo size={20} />}>
              Choisissez le virement instantané : il est gratuit depuis janvier 2025 et votre
              paiement nous parvient en quelques secondes, ce qui accélère l&apos;expédition. Un
              virement classique met en général 1 à 3 jours ouvrés.
            </Box>
            <Box title="Votre sécurité" icon={<IconShield size={20} />}>
              Nos coordonnées bancaires ne changent jamais. Nous ne vous demanderons jamais, par
              e-mail, SMS ou téléphone, de payer sur un autre compte. En cas de doute, vérifiez-les
              dans votre espace client
              {s.company.phone ? ` ou appelez-nous au ${s.company.phone}` : ""}.
            </Box>
          </div>

          <section aria-labelledby="ensuite">
            <h2 id="ensuite" className="mb-4 font-heading text-lg uppercase tracking-[0.06em]">
              Que se passe-t-il ensuite ?
            </h2>
            <ol className="list-decimal space-y-2 pl-6 text-[15px] marker:font-semibold">
              <li>Nous recevons votre virement.</li>
              <li>Vous recevez un e-mail de confirmation et votre facture.</li>
              <li>
                Nous emballons votre œuvre avec soin et l&apos;expédions sous{" "}
                {s.shop.shipping_delay_label}, assurée.
              </li>
              <li>Vous recevez le numéro de suivi.</li>
              <li>Livraison avec signature.</li>
            </ol>
          </section>
        </>
      )}

      {paid && (
        <Documents
          o={o}
          docBase={docBase}
          token={token}
          withCertificates={o.status !== "refunded"}
        />
      )}

      {(pending || withdrawal) && (
        <section aria-labelledby="actions" className="space-y-3 print:hidden">
          <h2 id="actions" className="font-heading text-lg uppercase tracking-[0.06em]">
            Changer d&apos;avis
          </h2>
          {pending && (
            <>
              <p className="text-[15px] text-text-muted">
                Tant que votre virement n&apos;est pas parti, vous pouvez annuler la commande : vous
                n&apos;aurez rien à payer.
              </p>
              <CancelOrderButton number={o.number} token={viewer === "guest" ? token : null} />
            </>
          )}
          {withdrawal && (
            <p className="text-[15px]">
              Vous disposez de {s.shop.withdrawal_days} jours après la réception de votre œuvre pour
              vous rétracter, sans avoir à vous justifier :{" "}
              <Link
                href={`/renoncer-au-contrat?commande=${encodeURIComponent(o.number)}`}
                className="font-semibold underline underline-offset-4"
              >
                Renoncer au contrat ici
              </Link>
              .
            </p>
          )}
        </section>
      )}

      {viewer === "guest" && o.status !== "cancelled" && (
        <section
          aria-labelledby="espace"
          className="space-y-3 rounded-[6px] border border-border p-5 text-[15px] sm:p-6 print:hidden"
        >
          <h2 id="espace" className="font-heading text-lg uppercase tracking-[0.06em]">
            Votre espace Art Éclat
          </h2>
          <p>
            Créez votre espace en un clic pour suivre votre commande et retrouver votre facture et
            votre certificat d&apos;authenticité. Nous vous envoyons un lien de connexion, sans mot
            de passe.
          </p>
          <AccountInvite number={o.number} token={token} email={o.email} />
        </section>
      )}

      <Help o={o} s={s} />
      <Recap o={o} vatMention={s.shop.vat_mention ?? null} />
    </div>
  );
}

function Documents({
  o,
  docBase,
  token,
  withCertificates,
}: {
  o: OrderView;
  docBase: string;
  token: string;
  withCertificates: boolean;
}) {
  const link =
    "inline-flex min-h-11 items-center gap-2 rounded-[6px] border border-text px-4 py-2 text-[14px] font-semibold hover:bg-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text";
  return (
    <section aria-labelledby="documents" className="space-y-4 print:hidden">
      <h2 id="documents" className="font-heading text-lg uppercase tracking-[0.06em]">
        Vos documents
      </h2>
      <ul className="flex flex-wrap gap-3">
        {o.invoiceNumber && (
          <li>
            <a href={`${docBase}/facture?t=${token}`} download className={link}>
              <IconDownload size={18} />
              Facture {o.invoiceNumber} (PDF)
            </a>
          </li>
        )}
        {withCertificates &&
          o.lines.map((l, i) => (
            <li key={i}>
              <a href={`${docBase}/certificat/${i + 1}?t=${token}`} download className={link}>
                <IconDownload size={18} />
                Certificat d&apos;authenticité — {l.title}
                <span className="sr-only"> (n° {certificateId(o, i)}, PDF)</span>
              </a>
            </li>
          ))}
      </ul>
    </section>
  );
}

function Header({ o, pending }: { o: OrderView; pending: boolean }) {
  if (o.status === "cancelled" || o.status === "refunded") {
    const refunded = o.status === "refunded";
    return (
      <header>
        <h1 className="font-heading text-[22px] uppercase tracking-[0.04em] md:text-[28px]">
          Commande {o.number} {refunded ? "remboursée" : "annulée"}
        </h1>
        <p className="mt-3 text-[16px]">
          {refunded
            ? `Nous vous avons remboursé ${formatPrice(o.refundedCents)}${o.refundedDate ? ` le ${o.refundedDate}` : ""}.`
            : o.amountReceivedCents > 0
              ? `Cette commande a été annulée. Les ${formatPrice(o.amountReceivedCents)} reçus vous seront remboursés.`
              : "Cette commande a été annulée : aucun virement n'est attendu, vous n'avez rien à payer."}{" "}
          Une question ? Contactez-nous, nous vous répondons rapidement.
        </p>
      </header>
    );
  }
  const lead: Record<string, ReactNode> = {
    paid: `Votre paiement a bien été reçu${o.paidDate ? ` le ${o.paidDate}` : ""}. Merci ! Nous préparons l'expédition.`,
    preparing: "Paiement reçu : votre œuvre est en cours d'emballage.",
    shipped: "Votre œuvre est en route.",
    delivered: "Votre œuvre a été livrée. Nous espérons qu'elle vous plaît !",
    withdrawal_requested:
      "Votre rétractation est enregistrée. Nous vous recontactons pour le retour de l'œuvre et votre remboursement.",
  };
  return (
    <header className="flex items-start gap-4">
      <span
        aria-hidden="true"
        className="grid size-12 shrink-0 place-items-center rounded-full bg-success text-white"
      >
        <IconCheck size={26} />
      </span>
      <div>
        <h1 className="font-heading text-[22px] leading-tight tracking-[0.02em] md:text-[28px]">
          {pending
            ? `Merci ${o.firstName}, votre commande ${o.number} est enregistrée.`
            : `Commande ${o.number}`}
        </h1>
        {pending ? (
          <p className="mt-3 text-[16px] md:text-[18px]">
            <strong>
              Votre œuvre est réservée à votre nom jusqu&apos;au {o.transfer.deadline}.
            </strong>
          </p>
        ) : (
          <p className="mt-3 text-[16px]">{lead[o.status] ?? ""}</p>
        )}
        <p className="mt-1 text-[14px] text-text-muted">
          Passée le {o.date} · e-mails envoyés à {o.email}.
        </p>
      </div>
    </header>
  );
}

const STEPS = ["Commande", "Virement", "Paiement reçu", "Expédition", "Livraison"];

function currentStep(status: string): number {
  switch (status) {
    case "pending_payment":
    case "payment_partial":
      return 1;
    case "paid":
    case "preparing":
      return 3;
    case "shipped":
      return 4;
    case "delivered":
      return 5;
    default:
      return -1;
  }
}

function Timeline({ status }: { status: string }) {
  const current = currentStep(status);
  if (current < 0) return null;
  return (
    <nav aria-label="Suivi de la commande">
      <ol className="grid grid-cols-5 gap-1 text-center text-[12px] sm:text-[14px]">
        {STEPS.map((label, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <li
              key={label}
              aria-current={active ? "step" : undefined}
              className="flex flex-col items-center gap-2"
            >
              <span
                className={`grid size-8 place-items-center rounded-full border-2 text-[13px] font-semibold ${
                  done
                    ? "border-text bg-text text-white"
                    : active
                      ? "border-text bg-warning/20 ring-4 ring-warning/30"
                      : "border-border text-text-muted"
                }`}
              >
                {done ? <IconCheck size={16} /> : i + 1}
              </span>
              <span className={active ? "font-semibold" : done ? "" : "text-text-muted"}>
                {label}
                {done && <span className="sr-only"> (terminée)</span>}
                {active && <span className="sr-only"> (étape en cours)</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Row({
  label,
  value,
  copy,
  copyLabel,
  done,
  mono,
  strong,
  highlight,
}: {
  label: string;
  value: string;
  copy?: string;
  copyLabel?: string;
  done?: string;
  mono?: boolean;
  strong?: boolean;
  highlight?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3.5">
      <div className="min-w-0">
        <dt className="text-[13px] text-text-muted">{label}</dt>
        <dd
          className={`mt-0.5 break-all ${mono ? "font-mono tracking-[0.04em]" : ""} ${
            strong ? "text-lg font-bold" : ""
          } ${
            highlight
              ? "inline-block rounded-[4px] border-2 border-text px-2.5 py-1 font-mono text-lg font-bold tracking-[0.08em]"
              : ""
          }`}
        >
          {value}
        </dd>
      </div>
      {copy && copyLabel && done && (
        <CopyButton value={copy} label={`Copier ${copyLabel}`} done={done} />
      )}
    </div>
  );
}

function Box({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-[6px] border border-border bg-bg-alt p-5 text-[14px] leading-relaxed">
      <p className="mb-2 flex items-center gap-2 font-semibold">
        {icon}
        {title}
      </p>
      <p>{children}</p>
    </div>
  );
}

function Help({ o, s }: { o: OrderView; s: PublicSettings }) {
  const wa = whatsappHref(s.contact, `Bonjour, j'ai une question sur ma commande ${o.number}.`);
  return (
    <section
      aria-labelledby="aide"
      className="rounded-[6px] border border-border bg-bg-alt p-5 text-[15px] sm:p-6 print:hidden"
    >
      <h2 id="aide" className="mb-3 font-heading text-lg uppercase tracking-[0.06em]">
        Besoin d&apos;aide ?
      </h2>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {wa && (
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center gap-2 rounded-[6px] bg-[#25d366] px-5 font-semibold text-black"
          >
            <IconWhatsApp size={20} />
            Une question sur votre commande {o.number} ?
          </a>
        )}
        <p>
          {s.company.email && (
            <a href={`mailto:${s.company.email}`} className="underline underline-offset-4">
              {s.company.email}
            </a>
          )}
          {[s.company.phone, s.company.response_hours].filter(Boolean).length > 0 && (
            <>
              {s.company.email ? " · " : ""}
              {[s.company.phone, s.company.response_hours].filter(Boolean).join(" · ")}
            </>
          )}
        </p>
      </div>
    </section>
  );
}

function Recap({ o, vatMention }: { o: OrderView; vatMention: string | null }) {
  return (
    <section aria-labelledby="recap" className="space-y-6">
      <h2 id="recap" className="font-heading text-lg uppercase tracking-[0.06em]">
        Récapitulatif de la commande {o.number}
      </h2>
      <ul className="divide-y divide-border border-y border-border">
        {o.lines.map((l, i) => (
          <li key={i} className="flex gap-4 py-4 text-[15px]">
            <div className="grid size-20 shrink-0 place-items-center bg-bg">
              {l.imagePath && (
                <Image
                  src={artworkImageUrl(l.imagePath)}
                  alt=""
                  width={80}
                  height={80}
                  className="max-h-20 w-auto object-contain"
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-bold uppercase tracking-[0.04em]">{l.artist}</p>
              {l.slug ? (
                <Link href={`/oeuvres/${l.slug}`} className="hover:underline">
                  {l.title}
                </Link>
              ) : (
                <p>{l.title}</p>
              )}
              <p className="text-[14px] text-text-muted">{l.details}</p>
              {l.quantity > 1 && (
                <p className="text-[14px] text-text-muted">Quantité : {l.quantity}</p>
              )}
            </div>
            <p className="shrink-0">{formatPrice(l.totalCents)}</p>
          </li>
        ))}
      </ul>
      <dl className="ml-auto max-w-sm space-y-2 text-[15px]">
        <div className="flex justify-between">
          <dt>Sous-total</dt>
          <dd>{formatPrice(o.subtotalCents)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Livraison sécurisée et assurée</dt>
          <dd>{formatPrice(o.shippingCents)}</dd>
        </div>
        {o.discountCents > 0 && (
          <div className="flex justify-between">
            <dt>Carte cadeau</dt>
            <dd>−{formatPrice(o.discountCents)}</dd>
          </div>
        )}
        <div className="flex justify-between border-t border-border pt-2 text-lg font-semibold">
          <dt>Total TTC</dt>
          <dd>{formatPrice(o.totalCents)}</dd>
        </div>
        {vatMention && <p className="text-right text-[13px] text-text-muted">{vatMention}</p>}
      </dl>
      <div className="grid gap-6 text-[15px] sm:grid-cols-2">
        <div>
          <h3 className="mb-2 font-semibold">Adresse de livraison</h3>
          <address className="not-italic">
            {o.shipping.map((line, i) => (
              <span key={i} className="block">
                {line}
              </span>
            ))}
          </address>
        </div>
        <div>
          <h3 className="mb-2 font-semibold">Adresse de facturation</h3>
          <address className="not-italic">
            {o.billing.map((line, i) => (
              <span key={i} className="block">
                {line}
              </span>
            ))}
            {o.company && (
              <span className="block">
                {o.company.name}
                {o.company.vat ? ` — TVA ${o.company.vat}` : ""}
              </span>
            )}
          </address>
        </div>
      </div>
      {o.note && (
        <p className="text-[14px] text-text-muted">
          Votre note : <span className="text-text">{o.note}</span>
        </p>
      )}
    </section>
  );
}
