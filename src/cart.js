export const CART_STORAGE_KEY = "las-meninas-cart";

export function loadCartEntries(storage = window.localStorage) {
  try {
    const storedCart = storage.getItem(CART_STORAGE_KEY);
    if (!storedCart) return [];

    const entries = JSON.parse(storedCart);
    const isValidCart = Array.isArray(entries) && entries.every((entry) =>
      entry
      && Number.isSafeInteger(entry.id)
      && entry.id > 0
      && typeof entry.size === "string"
      && entry.size.trim().length > 0
      && entry.size.length <= 20
      && Number.isSafeInteger(entry.quantity)
      && entry.quantity > 0);

    if (!isValidCart) throw new Error("El carrito guardado tiene un formato inválido.");
    return entries;
  } catch (error) {
    console.error("No se pudo recuperar el carrito guardado.", error);
    return [];
  }
}

export function hydrateCart(entries, catalog) {
  return entries.flatMap((entry) => {
    const product = catalog.find((item) => item.id === entry.id);
    if (!product) return [];
    return [{
      ...product,
      size: entry.size,
      quantity: entry.quantity,
    }];
  });
}

export function serializeCart(cart) {
  return cart.map(({ id, size, quantity }) => ({ id, size, quantity }));
}
