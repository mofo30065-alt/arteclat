import {
  Body,
  Container,
  Head,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import type { CSSProperties, ReactNode } from "react";

/** Identité et liens communs aux e-mails (spec 19 : pied avec coordonnées). */
export type EmailContext = {
  siteUrl: string;
  company: { legalName: string; address: string; email: string; phone: string; siret: string };
  whatsappHref: string | null;
  /** Lien « Renoncer au contrat ici » (14.3), quand il est pertinent. */
  withdrawalHref?: string | null;
};

export const colors = { text: "#1c1c1c", muted: "#5c5c5c", border: "#cfcfcf", bg: "#efefef" };
export const font = "'Nunito', 'Helvetica Neue', Helvetica, Arial, sans-serif";

export const s = {
  p: { fontSize: "15px", lineHeight: "24px", color: colors.text, margin: "0 0 14px" },
  muted: { fontSize: "13px", lineHeight: "20px", color: colors.muted, margin: "0 0 10px" },
  h1: {
    fontSize: "20px",
    lineHeight: "28px",
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    fontWeight: 400,
    margin: "0 0 18px",
    color: colors.text,
  },
  h2: {
    fontSize: "14px",
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    fontWeight: 700,
    margin: "24px 0 10px",
    color: colors.text,
  },
  button: {
    display: "inline-block",
    backgroundColor: colors.text,
    color: "#ffffff",
    padding: "14px 28px",
    borderRadius: "6px",
    fontSize: "13px",
    fontWeight: 600,
    letterSpacing: "0.1em",
    textTransform: "uppercase",
    textDecoration: "none",
  },
  box: {
    border: `1px solid ${colors.border}`,
    borderRadius: "8px",
    padding: "16px 18px",
    margin: "0 0 16px",
  },
} satisfies Record<string, CSSProperties>;

export function EmailLayout({
  preview,
  ctx,
  children,
}: {
  preview: string;
  ctx: EmailContext;
  children: ReactNode;
}) {
  return (
    <Html lang="fr">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: colors.bg, fontFamily: font, margin: 0, padding: "24px 0" }}>
        <Container style={{ backgroundColor: "#ffffff", maxWidth: "600px", padding: "32px 28px" }}>
          <Img
            src={`${ctx.siteUrl}/brand/png/logo-horizontal-noir-2000.png`}
            alt="Art Éclat"
            width="140"
            style={{ margin: "0 0 28px" }}
          />
          {children}
          <Hr style={{ borderColor: colors.border, margin: "28px 0 18px" }} />
          <Section>
            <Text style={s.muted}>
              Le bénéficiaire peut être un gestionnaire mandaté par Art Éclat pour encaisser les
              paiements. Les coordonnées peuvent évoluer : si elles changent pendant qu&apos;un
              virement est attendu, nous vous enverrons un e-mail avec les nouvelles instructions.
              Avant de payer, vérifiez toujours les coordonnées les plus récentes sur la page de
              votre commande.
            </Text>
            {ctx.withdrawalHref && (
              <Text style={s.muted}>
                Vous disposez d&apos;un droit de rétractation de 14 jours à compter de la réception
                de votre œuvre :{" "}
                <Link href={ctx.withdrawalHref} style={{ color: colors.text }}>
                  Renoncer au contrat ici
                </Link>
                .
              </Text>
            )}
            <Text style={{ ...s.muted, margin: 0 }}>
              {[
                ctx.company.legalName,
                ctx.company.address,
                ctx.company.siret ? `SIRET ${ctx.company.siret}` : "",
              ]
                .filter(Boolean)
                .join(" · ")}
              {[ctx.company.email, ctx.company.phone].filter(Boolean).length > 0 && (
                <>
                  <br />
                  {[ctx.company.email, ctx.company.phone].filter(Boolean).join(" · ")}
                </>
              )}
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
