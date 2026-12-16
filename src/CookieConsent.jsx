import React, { useEffect, useState } from "react";
import { updateGoogleAnalyticsConsent } from "./analytics.js";

const CONSENT_STORAGE_KEY = "las-meninas-analytics-consent";

function CookieConsent({ openPreferences, onClosePreferences }) {
  const [consent, setConsent] = useState(null);
  const [consentLoaded, setConsentLoaded] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let savedConsent = null;
    try {
      const savedValue = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      if (savedValue === "accepted" || savedValue === "rejected") {
        savedConsent = savedValue;
        setConsent(savedValue);
      }
    } catch (storageError) {
      console.error("No se pudo leer la preferencia de cookies.", storageError);
    }

    if (savedConsent === "accepted") {
      updateGoogleAnalyticsConsent(true).catch((analyticsError) => {
        console.error("No se pudo iniciar Google Analytics tras el consentimiento.", analyticsError);
      });
    }
    setConsentLoaded(true);
  }, []);

  const chooseConsent = async (choice) => {
    setError("");
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
    } catch (storageError) {
      console.error("No se pudo guardar la preferencia de cookies.", storageError);
      setError("No pudimos guardar tu elección. Revisá la configuración de almacenamiento del navegador.");
      return;
    }

    setConsent(choice);
    onClosePreferences();
    try {
      const analyticsConfigured = await updateGoogleAnalyticsConsent(choice === "accepted");
      if (choice === "accepted" && !analyticsConfigured) {
        console.warn("Falta configurar VITE_FIREBASE_MEASUREMENT_ID para activar Google Analytics.");
      }
    } catch (analyticsError) {
      console.error("No se pudo actualizar el consentimiento de Google Analytics.", analyticsError);
      setError("Guardamos tu elección, pero no pudimos actualizar Google Analytics.");
    }
  };

  if (!consentLoaded || (consent !== null && !openPreferences)) return null;

  return (
    <section className="cookie-consent" aria-label="Preferencias de cookies">
      <div className="cookie-consent-copy">
        <strong>Tu privacidad importa</strong>
        <p>
          Usamos cookies opcionales de Google Analytics para entender cómo se usa la tienda.
          No activamos Analytics hasta que lo aceptes. Rechazarlas no afecta el carrito ni la compra.
        </p>
      </div>
      <div className="cookie-consent-actions">
        <button type="button" className="cookie-consent-reject" onClick={() => chooseConsent("rejected")}>
          Rechazar
        </button>
        <button type="button" className="cookie-consent-accept" onClick={() => chooseConsent("accepted")}>
          Aceptar cookies
        </button>
      </div>
      {error && <p className="cookie-consent-error" role="alert">{error}</p>}
    </section>
  );
}

export default CookieConsent;
