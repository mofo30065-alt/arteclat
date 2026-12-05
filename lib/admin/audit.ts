/** Libellés du journal des modifications (table audit_log). Module pur. */

export const AUDIT_ENTITY_LABELS: Record<string, string> = {
  artworks: "Œuvre",
  artwork_variants: "Format d'œuvre",
  artists: "Artiste",
  categories: "Collection",
  home_sections: "Section d'accueil",
  menus: "Menu",
  pages: "Page",
  faq: "FAQ",
  gift_cards: "Carte cadeau",
  settings: "Paramètres",
  orders: "Commande",
};

const ACTION_LABELS: Record<string, string> = {
  insert: "création",
  update: "modification",
  delete: "suppression",
  "settings.update": "modification des paramètres",
  "bank.update": "changement des coordonnées bancaires",
  "order.preparing": "commande en préparation",
  "order.shipped": "commande expédiée",
  "order.delivered": "commande livrée",
  "order.extend": "réservation prolongée",
  "order.remind": "relance envoyée",
  "order.refund": "remboursement",
  "order.reactivate": "commande réactivée",
};

export function auditActionLabel(action: string): string {
  return ACTION_LABELS[action] ?? ACTION_LABELS[action.split(".").pop() ?? ""] ?? action;
}

/** Résumé court des champs changés : « title, price_cents ». */
export function changedKeys(before: unknown, after: unknown): string[] {
  const keys = new Set<string>();
  for (const v of [before, after]) {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const o = v as Record<string, unknown>;
      // update_settings enregistre { changes: {...} }.
      const inner =
        o.changes && typeof o.changes === "object" ? (o.changes as Record<string, unknown>) : o;
      for (const k of Object.keys(inner)) keys.add(k);
    }
  }
  return [...keys].filter((k) => k !== "updated_at").sort();
}
