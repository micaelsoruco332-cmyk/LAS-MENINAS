import assert from "node:assert/strict";
import test from "node:test";
import { CART_STORAGE_KEY, hydrateCart, loadCartEntries, serializeCart } from "./cart.js";

test("restores stored product IDs without requiring the demo catalog", () => {
  const storage = {
    getItem: (key) => key === CART_STORAGE_KEY
      ? JSON.stringify([{ id: 224, size: "L", quantity: 2 }])
      : null,
  };

  const entries = loadCartEntries(storage);
  const cart = hydrateCart(entries, [{ id: 224, name: "Producto nuevo", price: 25000 }]);

  assert.deepEqual(cart, [{
    id: 224,
    name: "Producto nuevo",
    price: 25000,
    size: "L",
    quantity: 2,
  }]);
});

test("drops saved cart lines for products that no longer exist", () => {
  const cart = hydrateCart(
    [{ id: 224, size: "L", quantity: 1 }],
    [{ id: 225, name: "Otro producto" }],
  );

  assert.deepEqual(cart, []);
});

test("serializes only the product ID and selected size for persistence", () => {
  const entries = serializeCart([
    { id: 12, size: "M", quantity: 3, name: "Producto", price: 1000 },
  ]);

  assert.deepEqual(entries, [{ id: 12, size: "M", quantity: 3 }]);
});
