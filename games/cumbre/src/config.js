// ============================================================================
//  CONFIGURACIÓN DE ANUNCIOS (AdMob)
//  1) Crea la app en https://admob.google.com  -> obtendrás el "ID de aplicación"
//     (ca-app-pub-XXXX~YYYY). Ponlo en android/app/src/main/res/values/strings.xml
//     (clave admob_app_id).
//  2) Crea 3 bloques de anuncios: Banner, Intersticial y Bonificado (recompensado).
//     Copia sus IDs (ca-app-pub-XXXX/ZZZZ) aquí abajo.
//  3) Cambia TESTING a false SOLO para la versión que subas a Play Store.
//     ¡Nunca pulses tus propios anuncios reales! (Google bloquea la cuenta).
// ============================================================================
export const ADS = {
  // Anuncios de PRUEBA en todo excepto en la versión de tienda (npm run release → modo 'store')
  // Mientras los IDs estén vacíos se usan SIEMPRE anuncios de prueba (también en la versión de tienda).
  get testing() { return import.meta.env.MODE !== 'store' || !this.banner; },
  banner: '',        // ca-app-pub-3952648681340921/XXXXXXXXXX  (bloque Banner de esta app en AdMob)
  interstitial: '',  // ca-app-pub-3952648681340921/XXXXXXXXXX  (bloque Intersticial)
  rewarded: '',      // ca-app-pub-3952648681340921/XXXXXXXXXX  (bloque Bonificado)
  testingDevices: [],
  policy: {
    interstitialEveryRuns: 3,
    minSecondsBetween: 150,
    graceRuns: 3,
    sessionGraceSeconds: 90,
    afterRewardedCooldown: 60,
  },
};

// Versión web para portales: npm run web  -> genera un ZIP por portal en web-builds/
export const PORTALS = {
  // ID que te da GameDistribution al registrar el juego en su panel (developer.gamedistribution.com)
  gdGameId: 'PON-AQUI-TU-GAME-ID',
};

export const GAME = {
  id: 'cumbre',
  title: 'LUMA · Cumbre',
  accent: '#ffc27a',
  hintUntil: 60,
  packageId: 'com.lumaseries.cumbre',
  version: '1.0.5',
  // Enlace que se añade al compartir el récord. Pon aquí la ficha de la tienda cuando exista
  // (Xiaomi GetApps, Google Play…). Vacío = se comparte solo el texto.
  storeUrl: '',
  privacyUrl: 'https://claude.ai/artifact/7cSz88iWvmoEAQLcgB7Mzn',
  reviveCostGems: 60,
  freeGemsAd: 25,
  freeGemsCooldownMin: 5,
};
