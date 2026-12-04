/**
 * Sections de l'accueil (spec 8), lues dans `home_sections`. Module pur : lecture tolérante
 * du JSON saisi dans l'admin (un champ manquant ou mal typé ne casse pas la page), retrait des
 * éléments désactivés, variables de `settings` et typographie française appliquées aux textes.
 */
import { formatPrice } from "@/lib/money";
import { frenchSpacing } from "@/lib/text";

export type Visual = { image: string; title: string; href: string };
export type Slide = Visual & { imageMobile: string | null; ctaLabel: string };
export type ArgumentBlock = {
  title: string;
  paragraphs: string[];
  image: string | null;
  ctaLabel: string | null;
  href: string | null;
};
export type QA = { question: string; answer: string; href: string | null };
export type Step = { title: string; text: string };
export type Review = { author: string; text: string; date: string | null };

type Heading = { eyebrow: string | null; title: string; subtitle: string | null };
type Cta = { ctaLabel: string | null; href: string | null };

export type HomeSection =
  | { type: "hero"; id: string; slides: Slide[] }
  | ({
      type: "selections" | "universes" | "editions" | "sculptures" | "papers";
      id: string;
    } & Heading &
      Cta & { items: Visual[] })
  | ({ type: "new_arrivals"; id: string } & Heading & Cta & { limit: number })
  | ({ type: "featured_artist" | "iconic_artist"; id: string } & Heading &
      Cta & { artistSlug: string; catalogue: string | null; limit: number })
  | { type: "arguments"; id: string; background: string | null; blocks: ArgumentBlock[] }
  | ({ type: "about"; id: string } & Cta & {
        title: string;
        image: string | null;
        paragraphs: string[];
      })
  | ({ type: "how_to_buy"; id: string } & Cta & { title: string; steps: Step[] })
  | ({ type: "faq"; id: string } & Cta & { title: string; items: QA[] })
  | { type: "reviews"; id: string; title: string; items: Review[] }
  | { type: "seo_text"; id: string; title: string; items: { title: string; html: string }[] };

export type HomeRow = {
  id: string;
  type: string;
  position: number;
  enabled: boolean;
  content: unknown;
};

/** Valeurs de `settings` utilisables dans les textes : `{{reservation_days}}`, etc. */
export type HomeVars = Record<string, string>;

export function homeVars(shop: {
  reservation_days: number;
  shipping_cents: number;
  shipping_delay_label: string;
  withdrawal_days: number;
}): HomeVars {
  return {
    reservation_days: String(shop.reservation_days),
    shipping_price: formatPrice(shop.shipping_cents),
    shipping_delay: shop.shipping_delay_label,
    withdrawal_days: String(shop.withdrawal_days),
  };
}

/** Remplace les `{{variables}}` connues ; une variable inconnue est laissée telle quelle. */
export function fillVars(text: string, vars: HomeVars): string {
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k: string) => vars[k] ?? m);
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const list = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : []);
const on = (o: Obj) => o.enabled !== false;
const raw = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null;

/** Lecture d'une ligne de `home_sections` ; `null` si elle est désactivée, inconnue ou vide. */
export function parseSection(row: HomeRow, vars: HomeVars): HomeSection | null {
  if (!row.enabled || !isObj(row.content)) return null;
  const c = row.content;
  const text = (v: unknown) => {
    const s = raw(v);
    return s ? frenchSpacing(fillVars(s, vars)) : null;
  };
  const texts = (v: unknown) =>
    (Array.isArray(v) ? v : []).map(text).filter((s): s is string => !!s);
  const heading: Heading = {
    eyebrow: text(c.eyebrow),
    title: text(c.title) ?? "",
    subtitle: text(c.subtitle),
  };
  const cta: Cta = { ctaLabel: text(c.cta_label), href: raw(c.href) };
  const limit = (fallback: number) =>
    typeof c.limit === "number" && c.limit > 0 ? Math.min(Math.floor(c.limit), 24) : fallback;
  const visuals = (v: unknown): Visual[] =>
    list(v)
      .filter(on)
      .flatMap((i) => {
        const image = raw(i.image);
        const href = raw(i.href);
        return image && href ? [{ image, href, title: text(i.title) ?? "" }] : [];
      });
  const id = row.id;

  switch (row.type) {
    case "hero": {
      const slides = list(c.slides)
        .filter(on)
        .flatMap((s) => {
          const image = raw(s.image);
          const href = raw(s.href);
          if (!image || !href) return [];
          return [
            {
              image,
              imageMobile: raw(s.image_mobile),
              title: text(s.title) ?? "",
              href,
              ctaLabel: text(s.cta_label) ?? "VOIR LA COLLECTION",
            },
          ];
        });
      return slides.length ? { type: "hero", id, slides } : null;
    }
    case "selections":
    case "universes":
    case "editions":
    case "sculptures":
    case "papers": {
      const items = visuals(c.items);
      return items.length ? { type: row.type, id, ...heading, ...cta, items } : null;
    }
    case "new_arrivals":
      return { type: "new_arrivals", id, ...heading, ...cta, limit: limit(12) };
    case "featured_artist":
    case "iconic_artist": {
      const artistSlug = raw(c.artist_slug);
      if (!artistSlug) return null;
      return {
        type: row.type,
        id,
        ...heading,
        ...cta,
        artistSlug,
        catalogue: raw(c.catalogue),
        limit: limit(row.type === "iconic_artist" ? 4 : 5),
      };
    }
    case "arguments": {
      const blocks = list(c.blocks)
        .filter(on)
        .flatMap((b) => {
          const title = text(b.title);
          return title
            ? [
                {
                  title,
                  paragraphs: texts(b.paragraphs),
                  image: raw(b.image),
                  ctaLabel: text(b.cta_label),
                  href: raw(b.href),
                },
              ]
            : [];
        });
      return blocks.length
        ? { type: "arguments", id, background: raw(c.background), blocks }
        : null;
    }
    case "about": {
      const paragraphs = texts(c.paragraphs);
      return paragraphs.length
        ? { type: "about", id, ...cta, title: heading.title, image: raw(c.image), paragraphs }
        : null;
    }
    case "how_to_buy": {
      const steps = list(c.steps).flatMap((s) => {
        const title = text(s.title);
        return title ? [{ title, text: text(s.text) ?? "" }] : [];
      });
      return steps.length ? { type: "how_to_buy", id, ...cta, title: heading.title, steps } : null;
    }
    case "faq": {
      const items = list(c.items)
        .filter(on)
        .flatMap((q) => {
          const question = text(q.question);
          const answer = text(q.answer);
          return question && answer ? [{ question, answer, href: raw(q.href) }] : [];
        });
      return items.length ? { type: "faq", id, ...cta, title: heading.title, items } : null;
    }
    case "reviews": {
      // Avis réels uniquement, publiés depuis l'admin : section masquée tant qu'il n'y en a pas (8.16).
      const items = list(c.items)
        .filter(on)
        .flatMap((r) => {
          const author = text(r.author);
          const body = text(r.text);
          return author && body ? [{ author, text: body, date: raw(r.date) }] : [];
        });
      return items.length ? { type: "reviews", id, title: heading.title, items } : null;
    }
    case "seo_text": {
      const items = list(c.items).flatMap((i) => {
        const title = text(i.title);
        const html = raw(i.html);
        return title && html ? [{ title, html }] : [];
      });
      return items.length ? { type: "seo_text", id, title: heading.title, items } : null;
    }
    default:
      // « instagram » : aucun compte relié au lancement (8.15) ; types inconnus ignorés.
      return null;
  }
}

export function parseSections(rows: HomeRow[], vars: HomeVars): HomeSection[] {
  return [...rows]
    .sort((a, b) => a.position - b.position)
    .map((r) => parseSection(r, vars))
    .filter((s): s is HomeSection => !!s);
}
