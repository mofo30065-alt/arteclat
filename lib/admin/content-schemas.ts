/**
 * Schémas d'édition du contenu JSON des sections d'accueil (`home_sections.content`, lu par
 * lib/home/sections.ts) et des menus (`menus.content`, lu par lib/site/data.ts).
 */

export type FieldSpec =
  | {
      key: string;
      label: string;
      type: "text" | "textarea" | "link" | "number" | "bool" | "image";
      hint?: string;
    }
  | { key: string; label: string; type: "strings"; addLabel?: string; hint?: string }
  | {
      key: string;
      label: string;
      type: "list";
      item: ObjectSpec;
      itemLabel?: string;
      hint?: string;
    };

export type ObjectSpec = { fields: FieldSpec[] };

const VARS_HINT =
  "Variables : {{reservation_days}}, {{shipping_price}}, {{shipping_delay}}, {{withdrawal_days}}.";

const heading: FieldSpec[] = [
  { key: "eyebrow", label: "Sur-titre", type: "text" },
  { key: "title", label: "Titre", type: "text", hint: VARS_HINT },
  { key: "subtitle", label: "Sous-titre", type: "text" },
];
const cta: FieldSpec[] = [
  { key: "cta_label", label: "Texte du bouton", type: "text" },
  { key: "href", label: "Lien du bouton", type: "link" },
];
const enabled: FieldSpec = { key: "enabled", label: "Affiché", type: "bool" };

const visuals: FieldSpec = {
  key: "items",
  label: "Visuels",
  type: "list",
  itemLabel: "Visuel",
  item: {
    fields: [
      { key: "title", label: "Titre", type: "text" },
      { key: "href", label: "Lien", type: "link" },
      { key: "image", label: "Image", type: "image" },
      enabled,
    ],
  },
};

export const HOME_SECTION_TYPES: Record<string, { label: string; spec: ObjectSpec }> = {
  hero: {
    label: "Carrousel d'ouverture",
    spec: {
      fields: [
        {
          key: "slides",
          label: "Diapositives",
          type: "list",
          itemLabel: "Diapositive",
          item: {
            fields: [
              { key: "title", label: "Titre", type: "text" },
              { key: "href", label: "Lien", type: "link" },
              {
                key: "cta_label",
                label: "Texte du bouton",
                type: "text",
                hint: "Vide : « VOIR LA COLLECTION ».",
              },
              enabled,
              { key: "image", label: "Image (ordinateur)", type: "image" },
              { key: "image_mobile", label: "Image (mobile, facultative)", type: "image" },
            ],
          },
        },
      ],
    },
  },
  selections: { label: "Sélections", spec: { fields: [...heading, ...cta, visuals] } },
  universes: { label: "Univers", spec: { fields: [...heading, ...cta, visuals] } },
  editions: { label: "Éditions d'art", spec: { fields: [...heading, ...cta, visuals] } },
  sculptures: { label: "Sculptures", spec: { fields: [...heading, ...cta, visuals] } },
  papers: { label: "Œuvres sur papier", spec: { fields: [...heading, ...cta, visuals] } },
  new_arrivals: {
    label: "Nouveautés",
    spec: {
      fields: [
        ...heading,
        ...cta,
        { key: "limit", label: "Nombre d'œuvres", type: "number", hint: "24 au plus." },
      ],
    },
  },
  featured_artist: {
    label: "Artiste phare",
    spec: {
      fields: [
        ...heading,
        ...cta,
        { key: "artist_slug", label: "Artiste (adresse)", type: "text", hint: "Ex. samsofy" },
        { key: "catalogue", label: "Catalogue (adresse, facultatif)", type: "text" },
        { key: "limit", label: "Nombre d'œuvres", type: "number" },
      ],
    },
  },
  iconic_artist: {
    label: "Artiste emblématique",
    spec: {
      fields: [
        ...heading,
        ...cta,
        { key: "artist_slug", label: "Artiste (adresse)", type: "text" },
        { key: "catalogue", label: "Catalogue (adresse, facultatif)", type: "text" },
        { key: "limit", label: "Nombre d'œuvres", type: "number" },
      ],
    },
  },
  arguments: {
    label: "Arguments au défilement",
    spec: {
      fields: [
        { key: "background", label: "Image de fond", type: "image" },
        {
          key: "blocks",
          label: "Blocs",
          type: "list",
          itemLabel: "Bloc",
          item: {
            fields: [
              { key: "title", label: "Titre", type: "text", hint: VARS_HINT },
              enabled,
              { key: "cta_label", label: "Texte du bouton", type: "text" },
              { key: "href", label: "Lien", type: "link" },
              {
                key: "paragraphs",
                label: "Paragraphes",
                type: "strings",
                addLabel: "Ajouter un paragraphe",
              },
              { key: "image", label: "Image", type: "image" },
            ],
          },
        },
      ],
    },
  },
  about: {
    label: "Qui sommes-nous",
    spec: {
      fields: [
        { key: "title", label: "Titre", type: "text" },
        ...cta,
        {
          key: "paragraphs",
          label: "Paragraphes",
          type: "strings",
          addLabel: "Ajouter un paragraphe",
          hint: VARS_HINT,
        },
        { key: "image", label: "Image", type: "image" },
      ],
    },
  },
  how_to_buy: {
    label: "Acheter en 3 étapes",
    spec: {
      fields: [
        { key: "title", label: "Titre", type: "text" },
        ...cta,
        {
          key: "steps",
          label: "Étapes",
          type: "list",
          itemLabel: "Étape",
          item: {
            fields: [
              { key: "title", label: "Titre", type: "text" },
              { key: "text", label: "Texte", type: "textarea", hint: VARS_HINT },
            ],
          },
        },
      ],
    },
  },
  faq: {
    label: "Questions fréquentes",
    spec: {
      fields: [
        { key: "title", label: "Titre", type: "text" },
        ...cta,
        {
          key: "items",
          label: "Questions",
          type: "list",
          itemLabel: "Question",
          item: {
            fields: [
              { key: "question", label: "Question", type: "text" },
              enabled,
              { key: "answer", label: "Réponse", type: "textarea", hint: VARS_HINT },
              { key: "href", label: "Lien « En savoir plus »", type: "link" },
            ],
          },
        },
      ],
    },
  },
  seo_text: {
    label: "Texte de référencement",
    spec: {
      fields: [
        { key: "title", label: "Titre", type: "text" },
        {
          key: "items",
          label: "Paragraphes dépliables",
          type: "list",
          itemLabel: "Paragraphe",
          item: {
            fields: [
              { key: "title", label: "Titre", type: "text" },
              { key: "html", label: "Texte (HTML simple)", type: "textarea" },
            ],
          },
        },
      ],
    },
  },
};

const menuLinks = (label: string): FieldSpec => ({
  key: "links",
  label,
  type: "list",
  itemLabel: "Lien",
  item: {
    fields: [
      { key: "label", label: "Texte", type: "text" },
      { key: "href", label: "Adresse", type: "link" },
      enabled,
    ],
  },
});

export const MENU_SPECS: Record<"header" | "footer", ObjectSpec> = {
  header: {
    fields: [
      { key: "label", label: "Libellé du menu", type: "text" },
      { key: "href", label: "Lien du libellé", type: "link" },
      { key: "text", label: "Texte d'accroche (facultatif)", type: "textarea" },
      {
        key: "columns",
        label: "Colonnes",
        type: "list",
        itemLabel: "Colonne",
        item: {
          fields: [
            { key: "title", label: "Titre de la colonne", type: "text" },
            menuLinks("Liens"),
          ],
        },
      },
      {
        key: "visuals",
        label: "Visuels",
        type: "list",
        itemLabel: "Visuel",
        item: {
          fields: [
            { key: "title", label: "Titre", type: "text" },
            { key: "subtitle", label: "Sous-titre", type: "text" },
            { key: "href", label: "Lien", type: "link" },
            enabled,
            { key: "image", label: "Image", type: "image" },
          ],
        },
      },
    ],
  },
  footer: {
    fields: [{ key: "label", label: "Titre de la colonne", type: "text" }, menuLinks("Liens")],
  },
};
