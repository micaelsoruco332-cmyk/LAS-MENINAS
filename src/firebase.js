import { getApp, getApps, initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaV3Provider } from "firebase/app-check";
import {
  collection,
  getDocs,
  getFirestore,
  query,
  where,
} from "firebase/firestore";

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyC1niMmRn11ind_vD_h_8WTVuNvwlYY4e4",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "las-meninas-92f94.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "las-meninas-92f94",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:1017210379497:web:46d91e4b14fe31083de478",
};
const appCheckSiteKey = import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY;
let appCheckInitialized = false;

function getDatabase() {
  const app = getApps().length ? getApp() : initializeApp(config);
  if (appCheckSiteKey && !appCheckInitialized) {
    initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(appCheckSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
    appCheckInitialized = true;
  }
  return getFirestore(app);
}

export async function fetchActiveProducts() {
  const productsQuery = query(
    collection(getDatabase(), "products"),
    where("active", "==", true),
  );
  const snapshot = await getDocs(productsQuery);
  return snapshot.docs
    .map((document) => document.data())
    .sort((left, right) => Number(left.id) - Number(right.id));
}
