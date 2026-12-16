let analyticsInstance = null;

export async function updateGoogleAnalyticsConsent(granted) {
  const measurementId = import.meta.env.VITE_FIREBASE_MEASUREMENT_ID;
  if (!measurementId || (!granted && !analyticsInstance)) return false;

  const analytics = await import("firebase/analytics");
  if (granted && !analyticsInstance) {
    const { getFirebaseApp } = await import("./firebase.js");
    analyticsInstance = analytics.getAnalytics(getFirebaseApp());
  }
  if (!analyticsInstance) return false;

  analytics.setConsent(analyticsInstance, {
    analytics_storage: granted ? "granted" : "denied",
  });
  analytics.setAnalyticsCollectionEnabled(analyticsInstance, granted);
  return true;
}
