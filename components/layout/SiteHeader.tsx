import { getMenus, getPublicSettings } from "@/lib/site/data";
import { whatsappHref } from "@/lib/site/whatsapp";
import { storageUrl } from "@/lib/storage";
import { HeaderShell } from "./header/HeaderShell";

/** En-tête : données éditables (menus, annonces, WhatsApp) lues en cache côté serveur. */
export async function SiteHeader() {
  const [{ header }, settings] = await Promise.all([getMenus(), getPublicSettings()]);

  // Un visuel sans image n'est jamais affiché (case vide dans le méga-menu).
  const menus = header.map((m) => ({
    ...m,
    visuals: m.visuals
      .filter((v) => !!v.image)
      .map((v) => ({ ...v, imageUrl: storageUrl(v.image!) })),
  }));

  return (
    <HeaderShell
      menus={menus}
      announcements={settings.announcements ?? []}
      whatsapp={whatsappHref(settings.contact)}
      cart={{
        shippingCents: settings.shop.shipping_cents,
        reservationDays: settings.shop.reservation_days,
        cardSoon: settings.shop.show_card_unavailable === true,
      }}
    />
  );
}
