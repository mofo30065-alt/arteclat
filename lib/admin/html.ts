import sanitizeHtml from "sanitize-html";

/**
 * Texte riche saisi dans l'administration (descriptions, biographies, pages, FAQ) : seules des
 * balises de mise en forme simples sont gardées. Pas de script, de style, d'iframe ni
 * d'attribut d'événement, même si l'admin colle du HTML venu d'ailleurs.
 */
export function cleanHtml(html: string | null | undefined): string | null {
  if (!html) return null;
  const clean = sanitizeHtml(html, {
    allowedTags: [
      "p",
      "br",
      "strong",
      "b",
      "em",
      "i",
      "u",
      "h2",
      "h3",
      "h4",
      "ul",
      "ol",
      "li",
      "a",
      "blockquote",
    ],
    allowedAttributes: { a: ["href", "target", "rel"] },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowProtocolRelative: false,
    transformTags: {
      b: "strong",
      i: "em",
      div: "p",
      h1: "h2",
      a: (tagName, attribs) => {
        const href = attribs.href ?? "";
        const out: Record<string, string> = { href };
        if (/^https?:\/\//i.test(href)) {
          out.target = "_blank";
          out.rel = "noopener noreferrer";
        }
        return { tagName, attribs: out };
      },
    },
    exclusiveFilter: (frame) =>
      ["p", "h2", "h3", "h4", "li", "blockquote"].includes(frame.tag) &&
      !frame.text.trim() &&
      !frame.mediaChildren.length,
  })
    .replace(/(<br \/>\s*){3,}/g, "<br /><br />")
    .trim();
  return clean || null;
}
