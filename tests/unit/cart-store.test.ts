import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { addToCart, removeFromCart, setCartQty, useCart } from "@/lib/cart/store";

describe("panier du navigateur (12.3)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("ajoute, regroupe une même ligne dans la limite du stock, change la quantité, supprime", () => {
    const { result } = renderHook(() => useCart());
    act(() => addToCart({ slug: "edition-a", variantId: null, qty: 1 }, 3));
    act(() => addToCart({ slug: "edition-a", variantId: null, qty: 5 }, 3));
    expect(result.current).toEqual([{ slug: "edition-a", variantId: null, qty: 3 }]);

    // Un autre format de la même photo = une autre ligne.
    act(() => addToCart({ slug: "photo", variantId: "v1", qty: 1 }, 1));
    act(() => addToCart({ slug: "photo", variantId: "v2", qty: 1 }, 1));
    expect(result.current).toHaveLength(3);

    act(() => setCartQty({ slug: "edition-a", variantId: null }, 2));
    expect(result.current[0]?.qty).toBe(2);
    act(() => removeFromCart({ slug: "photo", variantId: "v1" }));
    expect(result.current.map((l) => `${l.slug}:${l.variantId}`)).toEqual([
      "edition-a:null",
      "photo:v2",
    ]);
  });

  it("ignore un stockage corrompu ou modifié à la main", () => {
    window.localStorage.setItem(
      "ae:panier",
      JSON.stringify([
        { slug: "ok", variantId: null, qty: 1 },
        { slug: 3 },
        { slug: "x", qty: -2 },
      ]),
    );
    const { result } = renderHook(() => useCart());
    expect(result.current).toEqual([{ slug: "ok", variantId: null, qty: 1 }]);
    window.localStorage.setItem("ae:panier", "{pas du json");
    const { result: again } = renderHook(() => useCart());
    expect(again.current).toEqual([]);
  });
});
