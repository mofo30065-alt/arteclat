import { GoogleTags } from "@/components/analytics/GoogleTags";
import { VisitBeacon } from "@/components/analytics/VisitBeacon";
import { CookieBanner } from "@/components/consent/CookieBanner";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { tagIds } from "@/lib/analytics/ids";
import { getPublicSettings } from "@/lib/site/data";
import { whatsappHref } from "@/lib/site/whatsapp";

/** Structure commune des pages publiques (spec 7) : en-tête, contenu, pied de page. */
export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const settings = await getPublicSettings();
  const ids = tagIds(settings);
  const trackersConfigured = !!(ids.ga4 || ids.ads);

  return (
    <>
      <a
        href="#contenu"
        className="sr-only z-[60] rounded-[6px] bg-btn-bg px-4 py-3 text-btn-text focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Aller au contenu
      </a>
      <SiteHeader />
      <main id="contenu" tabIndex={-1} className="flex flex-1 flex-col outline-none">
        {children}
      </main>
      <SiteFooter />
      <WhatsAppButton href={whatsappHref(settings.contact)} />
      <CookieBanner trackersConfigured={trackersConfigured} />
      <VisitBeacon />
      <GoogleTags ids={ids} />
    </>
  );
}
