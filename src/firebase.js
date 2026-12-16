import { getApp, getApps, initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { getAuth, signInAnonymously } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  where,
} from "firebase/firestore";

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyC1niMmRn11ind_vD_h_8WTVuNvwlYY4e4",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "las-meninas-92f94.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "las-meninas-92f94",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:1017210379497:web:46d91e4b14fe31083de478",
  ...(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
    ? { measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID }
    : {}),
};
const appCheckSiteKey = import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY;
let appCheckInitialized = false;

export function getFirebaseApp() {
  const app = getApps().length ? getApp() : initializeApp(config);
  if (appCheckSiteKey && !appCheckInitialized) {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
    appCheckInitialized = true;
  }
  return app;
}

function getDatabase() {
  return getFirestore(getFirebaseApp());
}

export function getFirebaseAuth() {
  return getAuth(getFirebaseApp());
}

export function subscribeActiveProducts(onProducts, onError) {
  const productsQuery = query(
    collection(getDatabase(), "products"),
    where("active", "==", true),
  );
  return onSnapshot(productsQuery, (snapshot) => {
    onProducts(snapshot.docs
      .map((document) => document.data())
      .sort((left, right) => Number(left.id) - Number(right.id)));
  }, onError);
}

export async function fetchAdminProducts() {
  const snapshot = await getDocs(collection(getDatabase(), "products"));
  return snapshot.docs
    .map((document) => document.data())
    .sort((left, right) => Number(left.id) - Number(right.id));
}

export async function saveAdminProduct(product) {
  await setDoc(doc(getDatabase(), "products", String(product.id)), product);
}

export async function deleteAdminProduct(productId) {
  await deleteDoc(doc(getDatabase(), "products", String(productId)));
}

export async function reserveProductStock(items) {
  if (!appCheckSiteKey) {
    throw new Error("Falta configurar App Check para permitir reservas seguras.");
  }
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    throw new Error("El pedido no contiene productos válidos.");
  }

  const quantitiesByProduct = new Map();
  for (const item of items) {
    const id = Number(item.id);
    const size = String(item.size || "").trim();
    const quantity = Number(item.quantity);
    if (!Number.isSafeInteger(id) || id <= 0 || !size || size.length > 20
      || !Number.isSafeInteger(quantity) || quantity <= 0) {
      throw new Error("El pedido contiene un talle o una cantidad inválidos.");
    }

    const productQuantities = quantitiesByProduct.get(id) || new Map();
    const normalizedSize = size.toLocaleUpperCase("es");
    const nextQuantity = (productQuantities.get(normalizedSize)?.quantity || 0) + quantity;
    if (nextQuantity > 20) {
      throw new Error("No se pueden reservar más de 20 unidades por talle en un pedido.");
    }
    productQuantities.set(normalizedSize, { size, quantity: nextQuantity });
    quantitiesByProduct.set(id, productQuantities);
  }

  for (const productQuantities of quantitiesByProduct.values()) {
    const total = [...productQuantities.values()]
      .reduce((sum, item) => sum + item.quantity, 0);
    if (total > 20) {
      throw new Error("No se pueden reservar más de 20 unidades del mismo producto en un pedido.");
    }
  }

  const auth = getFirebaseAuth();
  if (!auth.currentUser) await signInAnonymously(auth);

  const database = getDatabase();
  await runTransaction(database, async (transaction) => {
    const productEntries = [...quantitiesByProduct.entries()];
    const snapshots = await Promise.all(productEntries.map(([id]) =>
      transaction.get(doc(database, "products", String(id)))));
    const updates = [];

    snapshots.forEach((snapshot, index) => {
      const [id, requestedVariants] = productEntries[index];
      if (!snapshot.exists()) throw new Error(`El producto ${id} ya no está disponible.`);
      const product = snapshot.data();
      if (product.active !== true) throw new Error(`El producto "${product.name}" ya no está disponible.`);
      const variants = Array.isArray(product.variants) ? product.variants : [];
      const updatedVariants = variants.map((variant) => {
        const requested = requestedVariants.get(String(variant.size || "").toLocaleUpperCase("es"));
        if (!requested) return variant;
        const currentStock = Number(variant.stock);
        if (!Number.isSafeInteger(currentStock) || currentStock < requested.quantity) {
          throw new Error(`No hay stock suficiente de "${product.name}" en talle ${requested.size}.`);
        }
        return { ...variant, stock: currentStock - requested.quantity };
      });

      for (const requested of requestedVariants.values()) {
        if (!variants.some((variant) =>
          String(variant.size || "").toLocaleUpperCase("es") === requested.size.toLocaleUpperCase("es"))) {
          throw new Error(`El talle ${requested.size} de "${product.name}" ya no está disponible.`);
        }
      }
      updates.push({ ref: snapshot.ref, variants: updatedVariants });
    });

    updates.forEach(({ ref, variants }) => transaction.update(ref, { variants }));
  });
}
