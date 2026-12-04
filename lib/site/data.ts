import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { FooterColumn, HeaderMenu, MenuLink, MenuVisual, PublicSettings } from "./types";

/**
 * Données de structure du site, mises en cache et rafraîchies quand l'admin les modifie
 * (`revalidateTag("menus")`, `revalidateTag("settings")`).
 * Les liens et visuels désactivés (collections vides, D19) ne sont jamais renvoyés.
 */

const enabled = <T extends { enabled?: boolean }>(items: T[] | undefined): T[] =>
  (items ?? []).filter((i) => i.enabled !== false);

export async function getMenus(): Promise<{ header: HeaderMenu[]; footer: FooterColumn[] }> {
  "use cache";
  cacheTag("menus");
  cacheLife("hours");

  const { data, error } = await createPublicClient()
    .from("menus")
    .select("location, position, content")
    .order("position");
  if (error) throw new Error(`Lecture des menus impossible : ${error.message}`);

  const header: HeaderMenu[] = [];
  const footer: FooterColumn[] = [];
  for (const row of data) {
    const c = row.content as Record<string, unknown>;
    if (row.location === "header") {
      const columns = (c.columns as HeaderMenu["columns"] | undefined) ?? [];
      header.push({
        label: String(c.label),
        href: String(c.href),
        text: (c.text as string | null | undefined) ?? null,
        columns: columns
          .map((col) => ({ title: col.title ?? null, links: enabled<MenuLink>(col.links) }))
          .filter((col) => col.links.length > 0),
        visuals: enabled<MenuVisual>(c.visuals as MenuVisual[] | undefined),
      });
    } else if (row.location === "footer") {
      footer.push({ label: String(c.label), links: enabled<MenuLink>(c.links as MenuLink[]) });
    }
  }
  return { header, footer };
}

export async function getPublicSettings(): Promise<PublicSettings> {
  "use cache";
  cacheTag("settings");
  cacheLife("hours");

  const { data, error } = await createPublicClient().rpc("public_settings");
  if (error || !data) throw new Error(`Lecture des réglages impossible : ${error?.message}`);
  return data as unknown as PublicSettings;
}
