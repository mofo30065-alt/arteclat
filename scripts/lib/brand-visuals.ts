/**
 * Visuels générés à partir de la charte Art Éclat (logo vectorisé, couleurs de public/brand).
 * Utilisés quand aucune photo propre à Art Éclat n'existe encore (ex. carte cadeau, D22) ;
 * remplaçables dans l'admin par une vraie photo.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const BRAND = path.join(process.cwd(), "public", "brand", "svg");

/** Contenu intérieur d'un SVG de logo (sans la balise <svg> racine). */
async function logoInner(file: string): Promise<{ inner: string; width: number; height: number }> {
  const svg = await fs.readFile(path.join(BRAND, file), "utf8");
  const [, w, h] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/) ?? [];
  const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  return { inner, width: Number(w), height: Number(h) };
}

/**
 * Carte cadeau Art Éclat (1 250 × 1 000 px, format 5:4 des visuels de menu) :
 * carte noire au logo blanc posée sur une carte or, sur le gris « mur » de la charte.
 */
export async function giftCardVisual(): Promise<Buffer> {
  const W = 1250;
  const H = 1000;
  const logo = await logoInner("logo-horizontal-blanc.svg");
  const logoScale = 1.35;

  const card = (fill: string, extra = "") => `
    <rect x="-380" y="-240" width="760" height="480" rx="28" fill="${fill}" ${extra}/>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="wall" cx="50%" cy="40%" r="75%">
      <stop offset="0" stop-color="#F7F7F7"/>
      <stop offset="1" stop-color="#E2E2E2"/>
    </radialGradient>
    <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="26" stdDeviation="28" flood-color="#000" flood-opacity="0.28"/>
    </filter>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#D9B45A"/>
      <stop offset="1" stop-color="#B8892E"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#wall)"/>
  <g transform="translate(${W / 2 + 70} ${H / 2 - 40}) rotate(9)" filter="url(#shadow)">${card("url(#gold)")}</g>
  <g transform="translate(${W / 2 - 40} ${H / 2 + 30}) rotate(-5)" filter="url(#shadow)">
    ${card("#1C1C1C")}
    <g transform="translate(-320 -190) scale(${logoScale})">${logo.inner}</g>
    <line x1="-320" y1="120" x2="-200" y2="120" stroke="#D9B45A" stroke-width="3"/>
    <text x="-320" y="180" fill="#FFFFFF" font-family="Arial, Helvetica, sans-serif" font-size="34" letter-spacing="8">CARTE CADEAU</text>
  </g>
</svg>`;

  return sharp(Buffer.from(svg)).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
}
