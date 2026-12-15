// Integración con Android: botón atrás, pausa/reanudar app, barra de estado, splash, compartir.
import { Capacitor } from '@capacitor/core';

export const isNative = Capacitor.isNativePlatform();
let App = null;

export async function setupPlatform({ onBack, onPause, onResume } = {}) {
  if (isNative) {
    try {
      ({ App } = await import('@capacitor/app'));
      if (onBack) App.addListener('backButton', onBack);
      if (onPause) App.addListener('pause', onPause);
      if (onResume) App.addListener('resume', onResume);
    } catch (e) { console.warn(e); }
    try { const { StatusBar } = await import('@capacitor/status-bar'); await StatusBar.hide(); } catch { /* */ }
    try { const { SplashScreen } = await import('@capacitor/splash-screen'); await SplashScreen.hide({ fadeOutDuration: 300 }); } catch { /* */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) onPause && onPause(); else onResume && onResume();
  });
}

export function exitApp() { if (App) App.exitApp(); }

export async function shareText({ title, text, url }) {
  try {
    if (isNative) {
      const { Share } = await import('@capacitor/share');
      await Share.share({ title, text, url, dialogTitle: title });
      return true;
    }
    if (navigator.share) { await navigator.share({ title, text, url }); return true; }
    await navigator.clipboard.writeText(`${text} ${url || ''}`);
    return true;
  } catch { return false; }
}

export function openStore(packageId) {
  const url = `https://play.google.com/store/apps/details?id=${packageId}`;
  window.open(url, '_blank');
}
