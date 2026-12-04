import { getMenus, getPublicSettings } from "@/lib/site/data";
import { whatsappHref } from "@/lib/site/whatsapp";
import { storageUrl } from "@/lib/storage";
import { HeaderShell } from "./header/HeaderShell";

/** En-tête : données éditables (menus, annonces, WhatsApp) lues en cache côté serveur. */
export async function SiteHeader() {
  const [{ header }, settings] = await Promise.all([getMenus(), getPublicSettings()]);

  const menus = header.map((m) => ({
    ...m,
    visuals: m.visuals.map((v) => ({ ...v, imageUrl: v.image ? storageUrl(v.image) : null })),
  }));

  return (
    <HeaderShell
      menus={menus}
      announcements={settings.announcements ?? []}
      whatsapp={whatsappHref(settings.contact)}
    />
  );
}
