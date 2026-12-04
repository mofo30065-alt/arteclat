import { Column, Img, Link, Row, Section, Text } from "@react-email/components";
import type { ReactNode } from "react";
import { formatPrice } from "@/lib/money";
import type { OrderLine, OrderView } from "@/lib/order/view";
import { colors, EmailLayout, s, type EmailContext } from "./Layout";
import { TransferTable } from "./OrderCreated";

/**
 * E-mails de la vie de la commande (spec 19, n° 2 à 13 et A2, A3) et e-mails sans commande
 * (alerte de disponibilité, artistes suivis, lien de suivi). Textes sobres, mêmes blocs que
 * l'e-mail 1 : la vue `OrderView` est la même qu'à l'écran et dans les PDF.
 */

type Common = {
  o: OrderView;
  ctx: EmailContext;
  orderUrl: string;
  imageUrl: (p: string) => string;
};

// ---------------------------------------------------------------------------
// Blocs
// ---------------------------------------------------------------------------

function Works({ lines, imageUrl }: { lines: OrderLine[]; imageUrl: (p: string) => string }) {
  return (
    <Section style={{ margin: "8px 0 18px" }}>
      {lines.map((l, i) => (
        <Row key={i} style={{ marginBottom: "10px" }}>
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
        </Row>
      ))}
    </Section>
  );
}

function Button({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Section style={{ margin: "22px 0" }}>
      <Link href={href} style={s.button}>
        {children}
      </Link>
    </Section>
  );
}

function Help({ ctx }: { ctx: EmailContext }) {
  return (
    <>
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
        . Vous pouvez aussi nous appeler au {ctx.company.phone}.
      </Text>
      <Text style={s.p}>L&apos;équipe Art Éclat</Text>
    </>
  );
}

function Demo({ o }: { o: OrderView }) {
  return o.transfer.demo ? (
    <Text style={{ ...s.box, ...s.p, borderColor: "#b26a00", color: "#b26a00" }}>
      Coordonnées bancaires de démonstration : n&apos;effectuez aucun virement.
    </Text>
  ) : null;
}

/** Titre court des œuvres d'une commande : « On aime la vie » ou « vos 2 œuvres ». */
export function worksTitle(o: OrderView) {
  return o.lines.length === 1 ? `« ${o.lines[0]!.title} »` : `vos ${o.lines.length} œuvres`;
}
const reserved = (o: OrderView) =>
  o.lines.length === 1 ? `${o.lines[0]!.title} est réservée` : "Vos œuvres sont réservées";

// ---------------------------------------------------------------------------
// 2. Rappel à 48 h — 3. Veille de l'échéance
// ---------------------------------------------------------------------------

export const paymentReminderSubject = () => "Votre œuvre vous attend — rappel pour votre virement";

export function PaymentReminderEmail({ o, ctx, orderUrl, imageUrl }: Common) {
  const t = o.transfer;
  return (
    <EmailLayout preview={`Réservée jusqu'au ${t.deadline} — référence ${t.reference}`} ctx={ctx}>
      <Demo o={o} />
      <Text style={s.p}>Bonjour {o.firstName},</Text>
      <Text style={s.p}>
        {reserved(o)} à votre nom jusqu&apos;au <strong>{t.deadline}</strong>. Pour finaliser votre
        commande {o.number}, il vous suffit d&apos;effectuer le virement ci-dessous.
      </Text>
      <Works lines={o.lines} imageUrl={imageUrl} />
      <TransferTable o={o} />
      <Text style={s.p}>
        N&apos;oubliez pas la référence <strong>{t.reference}</strong> dans le motif du virement. Le
        virement instantané est gratuit et nous parvient en quelques secondes.
      </Text>
      <Text style={s.p}>
        <strong>Déjà payé ?</strong> Ignorez ce message : nous confirmons dès réception de votre
        virement.
      </Text>
      <Button href={orderUrl}>Voir ma commande</Button>
      <Help ctx={ctx} />
    </EmailLayout>
  );
}

export const lastDaySubject = (o: OrderView) =>
  `Dernier jour de réservation pour ${o.lines.length === 1 ? o.lines[0]!.title : "vos œuvres"}`;

export function LastDayEmail({ o, ctx, orderUrl, imageUrl }: Common) {
  const t = o.transfer;
  return (
    <EmailLayout preview={`Réservation jusqu'au ${t.deadline}`} ctx={ctx}>
      <Demo o={o} />
      <Text style={s.p}>Bonjour {o.firstName},</Text>
      <Text style={s.p}>
        La réservation de {worksTitle(o)} (commande {o.number}) prend fin le{" "}
        <strong>{t.deadline}</strong>. Sans virement d&apos;ici là, la commande sera annulée
        automatiquement, sans frais, et l&apos;œuvre remise en vente.
      </Text>
      <Works lines={o.lines} imageUrl={imageUrl} />
      <TransferTable o={o} />
      <Text style={s.p}>
        Pour que votre paiement nous parvienne à temps, choisissez le virement instantané (gratuit).
      </Text>
      <Text style={s.p}>
        <strong>Besoin de quelques jours de plus ?</strong> Répondez à cet e-mail : nous pouvons
        prolonger votre réservation.
      </Text>
      <Text style={s.p}>Déjà payé ? Ignorez ce message : nous confirmons dès réception.</Text>
      <Button href={orderUrl}>Voir ma commande</Button>
      <Help ctx={ctx} />
    </EmailLayout>
  );
}

// ---------------------------------------------------------------------------
// 4. Expiration — 9. Annulation
// ---------------------------------------------------------------------------

export const expiredSubject = () => "Votre réservation a expiré";

export function ExpiredEmail({
  o,
  ctx,
  imageUrl,
  stillAvailable,
  browseUrl,
}: Common & { stillAvailable: { title: string; url: string }[]; browseUrl: string }) {
  return (
    <EmailLayout preview={`Commande ${o.number} annulée — aucune somme due`} ctx={ctx}>
      <Text style={s.p}>Bonjour {o.firstName},</Text>
      <Text style={s.p}>
        Nous n&apos;avons pas reçu de virement pour votre commande {o.number} avant la fin de la
        réservation. La commande est donc annulée : <strong>aucune somme n&apos;est due</strong>.
      </Text>
      <Works lines={o.lines} imageUrl={imageUrl} />
      {o.amountReceivedCents > 0 && (
        <Text style={s.p}>
          Nous avons bien reçu {formatPrice(o.amountReceivedCents)} : cette somme vous sera
          intégralement remboursée. Nous revenons vers vous pour le remboursement.
        </Text>
      )}
      {stillAvailable.length > 0 ? (
        <>
          <Text style={s.p}>Bonne nouvelle : cette œuvre est encore disponible.</Text>
          {stillAvailable.map((w) => (
            <Button key={w.url} href={w.url}>
              Revoir « {w.title} »
            </Button>
          ))}
        </>
      ) : (
        <>
          <Text style={s.p}>Découvrez les dernières œuvres arrivées à la galerie.</Text>
          <Button href={browseUrl}>Voir les nouveautés</Button>
        </>
      )}
      <Help ctx={ctx} />
    </EmailLayout>
  );
}

export const cancelledSubject = (o: OrderView) => `Votre commande ${o.number} est annulée`;

const CANCEL_REASONS: Record<string, string> = {
  customer: "à votre demande",
  withdrawal: "suite à votre rétractation",
  expired: "faute de paiement avant la fin de la réservation",
};

export function CancelledEmail({ o, ctx, imageUrl }: Common) {
  const why = CANCEL_REASONS[o.cancelReason ?? ""] ?? "par la galerie";
  return (
    <EmailLayout preview={`Commande ${o.number} annulée`} ctx={ctx}>
      <Text style={s.p}>Bonjour {o.firstName},</Text>
      <Text style={s.p}>
        Votre commande {o.number} a été annulée {why}.
      </Text>
      <Works lines={o.lines} imageUrl={imageUrl} />
      {o.amountReceivedCents > 0 ? (
        <Text style={s.p}>
          Nous avions reçu {formatPrice(o.amountReceivedCents)} : cette somme vous sera remboursée
          par virement dans les meilleurs délais, et au plus tard sous 14 jours. Vous recevrez un
          e-mail de confirmation du remboursement.
        </Text>
      ) : (
        <Text style={s.p}>
          <strong>Vous n&apos;avez rien à payer.</strong> Si vous aviez lancé un virement
          entre-temps, répondez à cet e-mail : nous vous le rembourserons.
        </Text>
      )}
      <Help ctx={ctx} />
    </EmailLayout>
  );
}

// ---------------------------------------------------------------------------
// 5. Paiement reçu — 8. Paiement partiel — prolongation
// ---------------------------------------------------------------------------

export const paymentReceivedSubject = () => "Paiement reçu — votre œuvre est à vous";

export function PaymentReceivedEmail({
  o,
  ctx,
  orderUrl,
  imageUrl,
  shippingDelay,
}: Common & { shippingDelay: string }) {
  return (
    <EmailLayout preview={`Virement de ${formatPrice(o.amountReceivedCents)} bien reçu`} ctx={ctx}>
      <Text style={s.p}>Bonjour {o.firstName},</Text>
      <Text style={s.p}>
        Nous avons bien reçu votre virement de <strong>{formatPrice(o.amountReceivedCents)}</strong>{" "}
        pour la commande {o.number}. Merci ! {o.lines.length === 1 ? "L'œuvre" : "Les œuvres"} vous
        {o.lines.length === 1 ? " appartient" : " appartiennent"} désormais.
      </Text>
      <Works lines={o.lines} imageUrl={imageUrl} />
      <Text style={s.h2}>Et maintenant ?</Text>
      <Text style={s.p}>
        Nous emballons votre œuvre avec soin pour une expédition sous {shippingDelay}, assurée. Vous
        recevrez le numéro de suivi dès son départ ; la livraison se fait contre signature.
      </Text>
      <Text style={s.p}>
        Votre facture {o.invoiceNumber} est jointe à cet e-mail. Le certificat d&apos;authenticité
        est disponible sur la page de votre commande.
      </Text>
      <Button href={orderUrl}>Voir ma commande et mon certificat</Button>
      <Help ctx={ctx} />
    </EmailLayout>
  );
}

export const partialSubject = (o: OrderView) =>
  `Il manque ${formatPrice(o.transfer.amountCents)} pour finaliser votre commande`;

export function PartialEmail({ o, ctx, orderUrl }: Common) {
  const t = o.transfer;
  return (
    <EmailLayout preview={`Reste à payer : ${t.amount} — référence ${t.reference}`} ctx={ctx}>
      <Demo o={o} />
      <Text style={s.p}>Bonjour {o.firstName},</Text>
      <Text style={s.p}>
        Nous avons bien reçu {formatPrice(o.amountReceivedCents)} pour votre commande {o.number},
        dont le total est de {formatPrice(o.totalCents)}. Il reste <strong>{t.amount}</strong> à
        régler.
      </Text>
      <Text style={s.p}>
        Votre réservation est prolongée jusqu&apos;au <strong>{t.deadline}</strong>, le temps
        d&apos;effectuer ce complément :
      </Text>
      <TransferTable o={o} />
      <Text style={s.p}>
        Indiquez la même référence <strong>{t.reference}</strong> dans le motif du virement.
      </Text>
      <Button href={orderUrl}>Voir ma commande</Button>
      <Help ctx={ctx} />
    </EmailLayout>
  );
}

export const extendedSubject = (o: OrderView) =>
  `Votre réservation est prolongée jusqu'au ${o.transfer.deadline}`;

export function ExtendedEmail({ o, ctx, orderUrl }: Common) {
  const t = o.transfer;
  return (
    <EmailLayout preview={`Commande ${o.number} — nouvelle échéance`} ctx={ctx}>
      <Demo o={o} />
      <Text style={s.p}>Bonjour {o.firstName},</Text>
      <Text style={s.p}>
        Comme convenu, la réservation de {worksTitle(o)} (commande {o.number}) est prolongée
        jusqu&apos;au <strong>{t.deadline}</strong>.
      </Text>
      <Text style={s.p}>Pour rappel, nos coordonnées de virement :</Text>
      <TransferTable o={o} />
      <Button href={orderUrl}>Voir ma commande</Button>
      <Help ctx={ctx} />
    </EmailLayout>
  );
}

/** Coordonnées bancaires modifiées par la galerie (D5) : nouveau tableau, vérification invitée. */
export const bankUpdatedSubject = (o: OrderView) =>
  `Commande ${o.number} : nos coordonnées de virement ont été mises à jour`;

export function BankUpdatedEmail({ o, ctx, orderUrl }: Common) {
  return (
    <EmailLayout preview="Vérifiez-les sur la page de votre commande" ctx={ctx}>
      <Demo o={o} />
      <Text style={s.p}>Bonjour {o.firstName},</Text>
      <Text style={s.p}>
        Les coordonnées bancaires d&apos;Art Éclat ont été mises à jour. Si vous n&apos;avez pas
        encore effectué votre virement pour la commande {o.number}, utilisez désormais celles-ci :
      </Text>
      <TransferTable o={o} />
      <Text style={s.p}>
        <strong>Par prudence, vérifiez-les sur la page de votre commande</strong>, sur notre site,
        avant de payer, ou appelez-nous au {ctx.company.phone}. Si vous avez déjà payé, ignorez ce
        message.
      </Text>
      <Button href={orderUrl}>Vérifier sur la page de ma commande</Button>
      <Help ctx={ctx} />
    </EmailLayout>
  );
}

// ---------------------------------------------------------------------------
// 6. Expédition — 7. Livraison (J+7)
// ---------------------------------------------------------------------------

export const shippedSubject = () => "Votre œuvre est en route";

export function ShippedEmail({ o, ctx, orderUrl, imageUrl }: Common) {
  const tr = o.tracking;
  return (
    <EmailLayout preview={tr ? `${tr.carrier} — suivi ${tr.number}` : "Expédiée"} ctx={ctx}>
      <Text style={s.p}>Bonjour {o.firstName},</Text>
      <Text style={s.p}>
        Bonne nouvelle : votre commande {o.number} vient d&apos;être expédiée, assurée.
      </Text>
      <Works lines={o.lines} imageUrl={imageUrl} />
      {tr && (
        <Section style={s.box}>
          <Text style={{ ...s.p, margin: 0 }}>
            Transporteur : <strong>{tr.carrier}</strong>
            <br />
            Numéro de suivi : <strong>{tr.number}</strong>
          </Text>
        </Section>
      )}
      {tr?.url && <Button href={tr.url}>Suivre mon colis</Button>}
      <Text style={s.h2}>À la réception</Text>
      <Text style={s.p}>
        La livraison se fait contre signature. Avant de signer, vérifiez l&apos;état du colis en
        présence du livreur. En cas de dommage, même léger, indiquez des réserves précises sur le
        bon de livraison, prenez des photos, puis prévenez-nous sous 48 heures.
      </Text>
      <Text style={s.p}>
        <Link href={orderUrl} style={{ color: colors.text }}>
          Voir ma commande
        </Link>
      </Text>
      <Help ctx={ctx} />
    </EmailLayout>
  );
}

export const deliveredSubject = () => "Votre œuvre est bien arrivée ?";

export function DeliveredEmail({ o, ctx, imageUrl }: Common) {
  return (
    <EmailLayout preview="Votre avis nous intéresse" ctx={ctx}>
      <Text style={s.p}>Bonjour {o.firstName},</Text>
      <Text style={s.p}>
        Votre œuvre est arrivée chez vous il y a quelques jours. Nous espérons qu&apos;elle vous
        apporte autant de plaisir qu&apos;à nous.
      </Text>
      <Works lines={o.lines} imageUrl={imageUrl} />
      <Text style={s.p}>
        Votre avis compte : <strong>répondez simplement à cet e-mail</strong> pour nous dire ce que
        vous en pensez. Avec votre accord, nous pourrons publier votre avis sur le site, avec votre
        prénom et l&apos;initiale de votre nom.
      </Text>
      <Text style={s.p}>
        Et si vous avez déjà trouvé sa place, une photo de l&apos;œuvre installée nous ferait très
        plaisir (elle ne sera jamais publiée sans votre accord).
      </Text>
      <Help ctx={ctx} />
    </EmailLayout>
  );
}

// ---------------------------------------------------------------------------
// 10. Rétractation — 11. Remboursement
// ---------------------------------------------------------------------------

export const withdrawalAckSubject = () => "Accusé de réception de votre rétractation";

export type WithdrawalInfo = {
  declaration: string;
  firstName: string;
  lastName: string;
  email: string;
  /** « 4 décembre 2026 à 21 h 35 » */
  sentAt: string;
  ibanMasked: string | null;
};

export function WithdrawalAckEmail({
  o,
  ctx,
  w,
  returnInfo,
}: Common & { w: WithdrawalInfo; returnInfo: string }) {
  const unpaid = o.status === "cancelled";
  return (
    <EmailLayout
      preview={`Rétractation reçue le ${w.sentAt}`}
      ctx={{ ...ctx, withdrawalHref: null }}
    >
      <Text style={s.p}>Bonjour {w.firstName},</Text>
      <Text style={s.p}>
        Nous accusons réception de votre rétractation pour la commande {o.number}, envoyée le{" "}
        <strong>{w.sentAt}</strong> (heure de Paris).
      </Text>
      <Section style={s.box}>
        <Text style={{ ...s.muted, margin: "0 0 6px" }}>Contenu de votre déclaration</Text>
        <Text style={{ ...s.p, margin: "0 0 6px" }}>« {w.declaration} »</Text>
        <Text style={{ ...s.muted, margin: 0 }}>
          Nom : {w.firstName} {w.lastName} · Commande : {o.number} · E-mail : {w.email}
          {w.ibanMasked ? ` · IBAN de remboursement : ${w.ibanMasked}` : ""}
          <br />
          Date et heure d&apos;envoi : {w.sentAt}
        </Text>
      </Section>
      <Text style={s.h2}>La suite</Text>
      {unpaid ? (
        <Text style={s.p}>
          Votre commande n&apos;était pas encore payée : elle est annulée et vous n&apos;avez rien à
          payer.
          {o.amountReceivedCents > 0
            ? ` Les ${formatPrice(o.amountReceivedCents)} déjà reçus vous seront remboursés sous 14 jours.`
            : ""}
        </Text>
      ) : (
        <>
          <Text style={s.p}>{returnInfo}</Text>
          <Text style={s.p}>
            Nous vous remboursons toutes les sommes versées, frais de livraison compris, au plus
            tard 14 jours après aujourd&apos;hui. Nous pouvons attendre d&apos;avoir récupéré
            l&apos;œuvre, ou que vous nous ayez envoyé la preuve de son expédition.
            {w.ibanMasked
              ? ` Le remboursement sera fait par virement sur l'IBAN indiqué (${w.ibanMasked}).`
              : " Nous vous demanderons l'IBAN sur lequel vous rembourser."}
          </Text>
        </>
      )}
      <Help ctx={ctx} />
    </EmailLayout>
  );
}

export const refundSubject = () => "Votre remboursement a été effectué";

export function RefundEmail({
  o,
  ctx,
  amountCents,
  date,
  ibanMasked,
}: Common & { amountCents: number; date: string; ibanMasked: string | null }) {
  return (
    <EmailLayout preview={`${formatPrice(amountCents)} remboursés le ${date}`} ctx={ctx}>
      <Text style={s.p}>Bonjour {o.firstName},</Text>
      <Text style={s.p}>
        Nous avons effectué le remboursement de <strong>{formatPrice(amountCents)}</strong> pour la
        commande {o.number}, par virement du {date}
        {ibanMasked ? ` sur le compte ${ibanMasked}` : ""}.
      </Text>
      <Text style={s.p}>
        Selon votre banque, la somme apparaît sur votre compte sous 1 à 3 jours ouvrés.
      </Text>
      <Help ctx={ctx} />
    </EmailLayout>
  );
}

// ---------------------------------------------------------------------------
// 12. Œuvre de nouveau disponible — 13. Artistes suivis — lien de suivi
// ---------------------------------------------------------------------------

export const availableSubject = (title: string) => `${title} est de nouveau disponible`;

export function AvailableEmail({
  ctx,
  title,
  artist,
  url,
  image,
  price,
}: {
  ctx: EmailContext;
  title: string;
  artist: string | null;
  url: string;
  image: string | null;
  price: string | null;
}) {
  return (
    <EmailLayout preview="Elle vient d'être remise en vente" ctx={{ ...ctx, withdrawalHref: null }}>
      <Text style={s.p}>Bonjour,</Text>
      <Text style={s.p}>
        Vous nous aviez demandé de vous prévenir : <strong>« {title} »</strong>
        {artist ? ` de ${artist}` : ""} est de nouveau disponible. Les pièces uniques partent vite,
        et seule la commande réserve l&apos;œuvre.
      </Text>
      {image && <Img src={image} alt="" width="240" style={{ margin: "0 0 12px" }} />}
      {price && <Text style={s.p}>{price}</Text>}
      <Button href={url}>Voir l&apos;œuvre</Button>
      <Text style={s.muted}>
        Ce message est unique : vous ne recevrez pas d&apos;autre alerte pour cette œuvre.
      </Text>
    </EmailLayout>
  );
}

export type DigestWork = { title: string; url: string; image: string | null; price: string };

export const artistDigestSubject = (artist: string, count: number) =>
  count > 1 ? `Nouvelles œuvres de ${artist}` : `Nouvelle œuvre de ${artist}`;

export function ArtistDigestEmail({
  ctx,
  artist,
  works,
  artistUrl,
  unsubscribeUrl,
}: {
  ctx: EmailContext;
  artist: string;
  works: DigestWork[];
  artistUrl: string;
  unsubscribeUrl: string;
}) {
  return (
    <EmailLayout
      preview={`${works.length} œuvre${works.length > 1 ? "s" : ""} à découvrir`}
      ctx={{ ...ctx, withdrawalHref: null }}
    >
      <Text style={s.p}>Bonjour,</Text>
      <Text style={s.p}>
        {artist}, que vous suivez, a{" "}
        {works.length > 1 ? "de nouvelles œuvres" : "une nouvelle œuvre"} à la galerie :
      </Text>
      {works.map((w) => (
        <Row key={w.url} style={{ marginBottom: "12px" }}>
          <Column style={{ width: "110px", verticalAlign: "top" }}>
            {w.image && <Img src={w.image} alt="" width="96" />}
          </Column>
          <Column style={{ verticalAlign: "top" }}>
            <Text style={{ ...s.p, margin: 0 }}>
              <Link href={w.url} style={{ color: colors.text }}>
                {w.title}
              </Link>
            </Text>
            <Text style={{ ...s.muted, margin: 0 }}>{w.price}</Text>
          </Column>
        </Row>
      ))}
      <Button href={artistUrl}>Toutes les œuvres de {artist}</Button>
      <Text style={s.muted}>
        Vous recevez cet e-mail car vous suivez {artist} (un e-mail par jour au plus).{" "}
        <Link href={unsubscribeUrl} style={{ color: colors.muted }}>
          Ne plus suivre cet artiste
        </Link>
        .
      </Text>
    </EmailLayout>
  );
}

export const orderLinkSubject = (number: string) => `Le lien de suivi de votre commande ${number}`;

export function OrderLinkEmail({ o, ctx, orderUrl }: Common) {
  return (
    <EmailLayout preview="Suivez votre commande en un clic" ctx={{ ...ctx, withdrawalHref: null }}>
      <Text style={s.p}>Bonjour {o.firstName},</Text>
      <Text style={s.p}>
        Voici le lien sécurisé vers votre commande {o.number} : vous y retrouvez son avancement, vos
        documents et, tant qu&apos;elle n&apos;est pas payée, nos coordonnées de virement.
      </Text>
      <Button href={orderUrl}>Suivre ma commande</Button>
      <Text style={s.muted}>
        Vous n&apos;avez pas demandé ce lien ? Ignorez ce message : personne d&apos;autre que vous
        ne le reçoit.
      </Text>
    </EmailLayout>
  );
}

// ---------------------------------------------------------------------------
// Connexion à l'espace client (lien magique)
// ---------------------------------------------------------------------------

export const magicLinkSubject = () => "Votre lien de connexion à Art Éclat";

export function MagicLinkEmail({ ctx, url }: { ctx: EmailContext; url: string }) {
  return (
    <EmailLayout
      preview="Valable une heure, utilisable une seule fois"
      ctx={{ ...ctx, withdrawalHref: null }}
    >
      <Text style={s.p}>Bonjour,</Text>
      <Text style={s.p}>
        Cliquez sur le bouton ci-dessous pour accéder à votre espace Art Éclat : vos commandes, vos
        factures et vos certificats d&apos;authenticité.
      </Text>
      <Button href={url}>Me connecter</Button>
      <Text style={s.muted}>
        Ce lien est valable une heure et ne peut servir qu&apos;une fois. Vous n&apos;avez rien
        demandé ? Ignorez ce message.
      </Text>
    </EmailLayout>
  );
}

// ---------------------------------------------------------------------------
// E-mails à l'administrateur : A2 rétractation, A3 IBAN modifié, trop-perçu
// ---------------------------------------------------------------------------

export const adminWithdrawalSubject = (o: OrderView) => `[Rétractation] ${o.number}`;

export function AdminWithdrawalEmail({
  o,
  ctx,
  w,
  adminUrl,
}: {
  o: OrderView;
  ctx: EmailContext;
  w: WithdrawalInfo;
  adminUrl: string;
}) {
  return (
    <EmailLayout
      preview={`${w.firstName} ${w.lastName} — ${w.sentAt}`}
      ctx={{ ...ctx, withdrawalHref: null }}
    >
      <Text style={s.h1}>Rétractation — {o.number}</Text>
      <Text style={s.p}>
        Reçue le <strong>{w.sentAt}</strong> de {w.firstName} {w.lastName} ({w.email}).
      </Text>
      <Section style={s.box}>
        <Text style={{ ...s.p, margin: 0 }}>« {w.declaration} »</Text>
      </Section>
      <Text style={s.p}>
        Statut de la commande :{" "}
        {o.status === "cancelled" ? "annulée (non payée)" : "rétractation demandée"}. Montant reçu :{" "}
        {formatPrice(o.amountReceivedCents)}.
        {w.ibanMasked ? ` IBAN de remboursement : ${w.ibanMasked}.` : " IBAN non fourni."}
      </Text>
      <Text style={s.p}>Remboursement à effectuer au plus tard 14 jours après cette date.</Text>
      <Button href={adminUrl}>Ouvrir la commande</Button>
    </EmailLayout>
  );
}

export const adminBankSubject = () => "[Sécurité] Les coordonnées bancaires ont été modifiées";

export type BankChange = {
  before: { account_holder?: string; iban?: string; bic?: string };
  after: { account_holder?: string; iban?: string; bic?: string };
  actor: string | null;
  ip: string | null;
  at: string;
};

export function AdminBankEmail({ ctx, c }: { ctx: EmailContext; c: BankChange }) {
  const row = (label: string, a?: string, b?: string) => (
    <Text style={{ ...s.p, margin: "0 0 6px" }}>
      {label} : {a || "—"} → <strong>{b || "—"}</strong>
    </Text>
  );
  return (
    <EmailLayout preview={`Modifiées le ${c.at}`} ctx={{ ...ctx, withdrawalHref: null }}>
      <Text style={s.h1}>Coordonnées bancaires modifiées</Text>
      <Text style={s.p}>
        Le {c.at}, par {c.actor ?? "un administrateur"}
        {c.ip ? ` (adresse IP ${c.ip})` : ""}.
      </Text>
      <Section style={s.box}>
        {row("Titulaire", c.before.account_holder, c.after.account_holder)}
        {row("IBAN", c.before.iban, c.after.iban)}
        {row("BIC", c.before.bic, c.after.bic)}
      </Section>
      <Text style={s.p}>
        <strong>Ce n&apos;est pas vous ?</strong> Changez immédiatement le mot de passe du compte
        administrateur, remettez les bonnes coordonnées et prévenez les clients dont la commande est
        en attente de virement.
      </Text>
    </EmailLayout>
  );
}

export const adminOverpaymentSubject = (o: OrderView, excess: number) =>
  `[Trop-perçu] ${o.number} — ${formatPrice(excess)} à rembourser`;

export function AdminOverpaymentEmail({
  o,
  ctx,
  excessCents,
  adminUrl,
}: {
  o: OrderView;
  ctx: EmailContext;
  excessCents: number;
  adminUrl: string;
}) {
  return (
    <EmailLayout preview={`${o.firstName} ${o.lastName}`} ctx={{ ...ctx, withdrawalHref: null }}>
      <Text style={s.h1}>Trop-perçu — {o.number}</Text>
      <Text style={s.p}>
        Reçu {formatPrice(o.amountReceivedCents)} pour un total de {formatPrice(o.totalCents)} :{" "}
        <strong>{formatPrice(excessCents)}</strong> à rembourser à {o.firstName} {o.lastName} (
        {o.email}).
      </Text>
      <Button href={adminUrl}>Ouvrir la commande</Button>
    </EmailLayout>
  );
}
