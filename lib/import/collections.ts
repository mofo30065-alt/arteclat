/**
 * Collections créées par l'import (spec 18.1.1, 18.2, 18.4) : catalogues, formats, thèmes, prix.
 * Les thèmes et formats sont reliés aux œuvres par artwork_categories ; les collections de prix
 * sont calculées par règle (rule.min_price_cents / rule.max_price_cents), sans lien matérialisé.
 */
import type { Format } from "@/lib/import/fiche";

/** Dossier de ressources/catalogues → slug du catalogue (tableau 18.1.1). */
export const CATALOGUE_DIRS: Record<string, string> = {
  "1 - Tableaux": "tableaux-contemporains",
  "2 - Editions d'art": "editions-art",
  "3 - Dessins sur papier": "dessin-sur-papier",
  "4 - Sculptures et supports atypiques": "sculpture",
  "5 - Photographies": "photo",
};

export type CollectionDef = {
  slug: string;
  kind: "format" | "theme" | "prix";
  name: string;
  heading?: string;
  rule: Record<string, unknown>;
  sort_order: number;
};

export const FORMAT_COLLECTIONS: (CollectionDef & { format: Format })[] = [
  {
    slug: "petit-format",
    kind: "format",
    name: "Petit format",
    format: "petit",
    rule: { format: "petit" },
    sort_order: 1,
  },
  {
    slug: "moyen-format",
    kind: "format",
    name: "Moyen format",
    format: "moyen",
    rule: { format: "moyen" },
    sort_order: 2,
  },
  {
    slug: "grand-format",
    kind: "format",
    name: "Grand format",
    format: "grand",
    rule: { format: "grand" },
    sort_order: 3,
  },
  {
    slug: "tres-grand-format",
    kind: "format",
    name: "Très grand format",
    format: "tres-grand",
    rule: { format: "tres-grand" },
    sort_order: 4,
  },
];

/** Thèmes : une œuvre en fait partie si elle porte l'un des tags (tags nettoyés, en minuscules). */
const THEMES: (CollectionDef & { tags: string[] })[] = [
  {
    slug: "tableaux-street-art",
    kind: "theme",
    name: "Street art",
    heading: "Tableaux street art",
    tags: [
      "style:street-art",
      "sous-categorie:art urbain",
      "sous-categorie:street art",
      "sous-categorie:tag",
      "sous-categorie:pochoir",
      "graffiti",
      "street art",
      "street pop art",
    ],
    rule: {},
    sort_order: 10,
  },
  {
    slug: "figuratif",
    kind: "theme",
    name: "Figuratif",
    heading: "Tableaux figuratifs",
    tags: ["style:figuratif", "figuratif"],
    rule: {},
    sort_order: 11,
  },
  {
    slug: "tableaux-abstraits",
    kind: "theme",
    name: "Abstrait",
    heading: "Tableaux abstraits",
    tags: ["style:abstrait"],
    rule: {},
    sort_order: 12,
  },
  {
    slug: "pop-art",
    kind: "theme",
    name: "Pop art",
    heading: "Peinture pop art",
    tags: ["sous-categorie:pop art", "street pop art"],
    rule: {},
    sort_order: 13,
  },
  {
    slug: "portraits",
    kind: "theme",
    name: "Portraits",
    heading: "Portraits peintures",
    tags: [
      "sous-categorie:portrait",
      "sous-categorie:portrait animalier",
      "sous-categorie:personnage célèbre",
    ],
    rule: {},
    sort_order: 14,
  },
  {
    slug: "tableaux-colores",
    kind: "theme",
    name: "Envie de couleurs",
    heading: "Tableaux colorés",
    tags: ["style:haut-en-couleur", "sous-categorie:tableaux colorés"],
    rule: {},
    sort_order: 15,
  },
  // Aucune œuvre importée n'est étiquetée « art brut » : collection vide, masquée (D19).
  {
    slug: "art-brut",
    kind: "theme",
    name: "Art brut",
    heading: "Art brut",
    tags: [],
    rule: {},
    sort_order: 16,
  },
];
export const THEME_COLLECTIONS = THEMES.map((t) => ({ ...t, rule: { tags: t.tags } }));

export const PRICE_COLLECTIONS: CollectionDef[] = [
  {
    slug: "un-noel-a-moins-de-50",
    kind: "prix",
    name: "De l'art à moins de 60 €",
    rule: { max_price_cents: 6000 },
    sort_order: 20,
  },
  {
    slug: "un-noel-a-moins-de-350",
    kind: "prix",
    name: "Des cadeaux sous 350 €",
    rule: { max_price_cents: 35000 },
    sort_order: 21,
  },
  {
    slug: "un-noel-a-plus-de-350",
    kind: "prix",
    name: "Des idées sans limites",
    rule: { min_price_cents: 35001 },
    sort_order: 22,
  },
  {
    slug: "tableaux-moins-de-300",
    kind: "prix",
    name: "Moins de 300 €",
    heading: "Tableaux à moins de 300 €",
    rule: { max_price_cents: 30000, catalogue: "tableaux-contemporains" },
    sort_order: 23,
  },
  {
    slug: "editions-moins-de-50",
    kind: "prix",
    name: "À moins de 50 €",
    heading: "Éditions d'art à moins de 50 €",
    rule: { max_price_cents: 5000, catalogue: "editions-art" },
    sort_order: 24,
  },
  {
    slug: "editions-moins-de-100",
    kind: "prix",
    name: "À moins de 100 €",
    heading: "Éditions d'art à moins de 100 €",
    rule: { max_price_cents: 10000, catalogue: "editions-art" },
    sort_order: 25,
  },
];

export function themesForTags(tags: string[]): string[] {
  const set = new Set(tags);
  return THEME_COLLECTIONS.filter((t) => t.tags.some((tag) => set.has(tag))).map((t) => t.slug);
}

export function formatCollection(format: Format | null): string | null {
  return FORMAT_COLLECTIONS.find((f) => f.format === format)?.slug ?? null;
}
