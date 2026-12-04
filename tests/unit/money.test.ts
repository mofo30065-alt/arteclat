import { describe, expect, it } from "vitest";
import { formatPrice, formatPriceExact } from "@/lib/money";

const NNBSP = " "; // séparateur de milliers
const NBSP = " "; // avant le symbole €

describe("formatPrice", () => {
  it("affiche un prix rond sans décimales", () => {
    expect(formatPrice(45000)).toBe(`450${NBSP}€`);
  });

  it("sépare les milliers par une espace fine insécable", () => {
    expect(formatPrice(135000)).toBe(`1${NNBSP}350${NBSP}€`);
  });

  it("affiche 2 décimales quand le prix n'est pas rond", () => {
    expect(formatPrice(4990)).toBe(`49,90${NBSP}€`);
  });

  it("refuse un montant qui n'est pas en centimes entiers", () => {
    expect(() => formatPrice(12.5)).toThrow(TypeError);
  });
});

describe("formatPriceExact", () => {
  it("affiche toujours 2 décimales", () => {
    expect(formatPriceExact(51000)).toBe(`510,00${NBSP}€`);
  });
});
