import { Link, Section, Text } from "@react-email/components";
import { colors, EmailLayout, s, type EmailContext } from "./Layout";

/**
 * E-mails hors commande (phase 10) : confirmation d'inscription à la newsletter (double opt-in,
 * 14.6) et message du formulaire de contact transmis à l'administrateur.
 */

export const newsletterConfirmSubject = () =>
  "Confirmez votre inscription à la newsletter Art Éclat";

export function NewsletterConfirmEmail({
  ctx,
  confirmUrl,
}: {
  ctx: EmailContext;
  confirmUrl: string;
}) {
  return (
    <EmailLayout
      preview="Un clic pour confirmer votre inscription"
      ctx={{ ...ctx, withdrawalHref: null }}
    >
      <Text style={s.p}>Bonjour,</Text>
      <Text style={s.p}>
        Vous avez demandé à recevoir la newsletter d&apos;Art Éclat : nouvelles œuvres, artistes à
        découvrir et sélections, de temps en temps. Confirmez votre adresse pour finaliser
        l&apos;inscription.
      </Text>
      <Section style={{ margin: "22px 0" }}>
        <Link href={confirmUrl} style={s.button}>
          Confirmer mon inscription
        </Link>
      </Section>
      <Text style={s.muted}>
        Vous n&apos;êtes pas à l&apos;origine de cette demande ? Ignorez ce message : sans
        confirmation, vous ne recevrez rien.
      </Text>
    </EmailLayout>
  );
}

export type ContactMessage = {
  name: string;
  email: string;
  phone: string | null;
  topic: string;
  orderNumber: string | null;
  message: string;
  sentAt: string;
};

export const contactSubject = (m: ContactMessage) =>
  `[Contact] ${m.topic}${m.orderNumber ? ` — ${m.orderNumber}` : ""} — ${m.name}`;

export function ContactMessageEmail({ ctx, m }: { ctx: EmailContext; m: ContactMessage }) {
  const row = (label: string, value: string | null) =>
    value ? (
      <Text style={{ ...s.p, margin: "0 0 6px" }}>
        <strong>{label} :</strong> {value}
      </Text>
    ) : null;
  return (
    <EmailLayout preview={`Message de ${m.name}`} ctx={{ ...ctx, withdrawalHref: null }}>
      <Text style={s.h1}>Nouveau message du site</Text>
      <Section style={s.box}>
        {row("De", m.name)}
        {row("E-mail", m.email)}
        {row("Téléphone", m.phone)}
        {row("Sujet", m.topic)}
        {row("Commande", m.orderNumber)}
        {row("Envoyé le", m.sentAt)}
      </Section>
      <Text style={{ ...s.p, whiteSpace: "pre-wrap" }}>{m.message}</Text>
      <Text style={{ ...s.muted, color: colors.muted }}>
        Répondez directement à cet e-mail : la réponse part à {m.email}.
      </Text>
    </EmailLayout>
  );
}
