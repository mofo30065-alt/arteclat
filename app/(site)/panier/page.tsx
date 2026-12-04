import type { Metadata } from "next";
import { CartPageView } from "@/components/cart/CartPageView";
import { getPublicSettings } from "@/lib/site/data";

export const metadata: Metadata = {
  title: "Panier",
  robots: { index: false, follow: true },
};

/** Page panier (spec 12.2, facultative après le tiroir). */
export default async function CartPage() {
  const s = await getPublicSettings();
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-8">
      <h1 className="mb-8 font-heading text-[22px] uppercase tracking-[0.06em] md:text-[26px]">
        Panier
      </h1>
      <CartPageView
        settings={{
          shippingCents: s.shop.shipping_cents,
          reservationDays: s.shop.reservation_days,
          cardSoon: s.shop.show_card_unavailable === true,
        }}
        shippingDelay={s.shop.shipping_delay_label}
      />
    </div>
  );
}
