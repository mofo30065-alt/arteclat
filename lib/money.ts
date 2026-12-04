/**
 * Formatage des prix en français (spec section 5.4).
 * Les montants sont stockés en centimes (entiers) dans toute l'application.
 * Résultat : « 1 350 € » (espace fine insécable U+202F pour les milliers,
 * espace insécable U+00A0 avant le symbole) ; 2 décimales seulement si le prix n'est pas rond.
 */
const roundFormatter = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const decimalFormatter = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPrice(cents: number): string {
  if (!Number.isInteger(cents)) {
    throw new TypeError(`Montant en centimes attendu (entier), reçu : ${cents}`);
  }
  const euros = cents / 100;
  return cents % 100 === 0 ? roundFormatter.format(euros) : decimalFormatter.format(euros);
}

/** Montant toujours à 2 décimales, pour les instructions de virement (« 510,00 € »). */
export function formatPriceExact(cents: number): string {
  if (!Number.isInteger(cents)) {
    throw new TypeError(`Montant en centimes attendu (entier), reçu : ${cents}`);
  }
  return decimalFormatter.format(cents / 100);
}
