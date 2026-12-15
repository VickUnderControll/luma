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
  testing: true,
  banner: 'ca-app-pub-3952648681340921/6670274456',
  interstitial: 'ca-app-pub-3952648681340921/7642922263',
  rewarded: 'ca-app-pub-3952648681340921/7144228814',
  testingDevices: [],
  policy: {
    interstitialEveryRuns: 3,
    minSecondsBetween: 150,
    graceRuns: 3,
    sessionGraceSeconds: 90,
    afterRewardedCooldown: 60,
  },
};

export const GAME = {
  id: 'orbita',
  packageId: 'com.lumaseries.orbita',
  version: '1.0.0',
  privacyUrl: 'https://TU-USUARIO.github.io/luma/privacidad.html',
  reviveCostGems: 60,
  freeGemsAd: 25,
  freeGemsCooldownMin: 5,
};
