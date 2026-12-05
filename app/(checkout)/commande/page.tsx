import type { Metadata } from "next";
import { AnalyticsEvent } from "@/components/analytics/AnalyticsEvent";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { countryOptions } from "@/lib/order/countries";
import { getPublicSettings } from "@/lib/site/data";

export const metadata: Metadata = {
  title: "Commande",
  robots: { index: false, follow: false },
};

/** Checkout en une page (spec 12.4). */
export default async function CheckoutPage() {
  const s = await getPublicSettings();
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-10 sm:px-8">
      <h1 className="mb-8 font-heading text-[22px] uppercase tracking-[0.06em] md:text-[26px]">
        Finaliser ma commande
      </h1>
      <AnalyticsEvent name="begin_checkout" params={{ currency: "EUR" }} />
      <CheckoutForm
        settings={{
          shippingCents: s.shop.shipping_cents,
          reservationDays: s.shop.reservation_days,
          shippingDelay: s.shop.shipping_delay_label,
          cardSoon: s.shop.show_card_unavailable === true,
          vatMention: s.shop.vat_mention ?? null,
        }}
        countries={countryOptions()}
        turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || null}
      />
    </div>
  );
}
