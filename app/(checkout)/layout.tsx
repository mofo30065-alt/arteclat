import Image from "next/image";
import Link from "next/link";
import { GoogleTags } from "@/components/analytics/GoogleTags";
import { HowItWorks } from "@/components/checkout/HowItWorks";
import { IconLock } from "@/components/ui/icons";
import { tagIds } from "@/lib/analytics/ids";
import { getPublicSettings } from "@/lib/site/data";

/**
 * Tunnel de commande (spec 12.4) : pas de menu de navigation, pour réduire les sorties ; logo,
 * moyens de paiement acceptés (obligation 14.1, D34), « Comment ça marche ? », retour au panier.
 */
export default async function CheckoutLayout({ children }: LayoutProps<"/">) {
  const s = await getPublicSettings();
  const cardSoon = s.shop.show_card_unavailable === true;

  return (
    <>
      <a
        href="#contenu"
        className="sr-only z-[60] rounded-[6px] bg-btn-bg px-4 py-3 text-btn-text focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Aller au contenu
      </a>
      <header className="border-b border-border bg-bg-alt">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <Link
            href="/"
            className="shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-text"
          >
            <Image
              src="/brand/svg/logo-horizontal-noir.svg"
              alt="Art Éclat, retour à l'accueil"
              width={103}
              height={40}
              priority
              className="h-8 w-auto lg:h-10"
            />
          </Link>
          <Link
            href="/panier"
            className="text-[13px] underline underline-offset-4 hover:text-text-muted"
          >
            Retour au panier
          </Link>
        </div>
        <div className="bg-btn-bg text-btn-text">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2.5 text-center text-[13px] sm:px-8">
            <IconLock size={16} />
            <span>
              Paiement sécurisé par virement bancaire
              {cardSoon ? " — carte bancaire bientôt disponible" : ""}
            </span>
            <HowItWorks
              reservationDays={s.shop.reservation_days}
              holder={s.bank.account_holder}
              shippingDelay={s.shop.shipping_delay_label}
              withdrawalDays={s.shop.withdrawal_days}
              cardSoon={cardSoon}
            />
          </div>
        </div>
      </header>
      <main id="contenu" tabIndex={-1} className="flex flex-1 flex-col bg-bg outline-none">
        {children}
      </main>
      <footer className="border-t border-border bg-bg-alt">
        <p className="mx-auto max-w-[1200px] px-4 py-6 text-center text-[13px] text-text-muted sm:px-8">
          Une question avant de commander ?{" "}
          {[s.company.email, s.company.phone, s.company.response_hours].filter(Boolean).join(" · ")}
        </p>
      </footer>
      {/* Choix fait sur le site : appliqué ici aussi (pas de bandeau dans le tunnel). */}
      <GoogleTags ids={tagIds(s)} />
    </>
  );
}
