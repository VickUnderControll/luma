// Gestor de anuncios de la serie LUMA (Google AdMob vía @capacitor-community/admob).
// OJO: en apps Android los anuncios de Google se gestionan con AdMob, no con AdSense
// (AdSense es solo para webs). Ambos se cobran en la misma cuenta de pagos de Google.
//
// Buenas prácticas incluidas (políticas de AdMob y retención de jugadores):
//  - Consentimiento UMP (GDPR/UE) antes de pedir anuncios + botón de "opciones de privacidad".
//  - Banner solo en menús, nunca durante la partida (evita clics accidentales = baneo).
//  - Intersticial con límite de frecuencia: cada N partidas, mínimo X segundos entre ellos,
//    periodo de gracia para jugadores nuevos y nunca justo después de un anuncio recompensado.
//  - Recompensados siempre opcionales (revivir, x2 gemas, gemas gratis).
//  - En el navegador (desarrollo) se simulan los anuncios para poder probar todo el flujo.
import { Capacitor } from '@capacitor/core';
import { Emitter } from './events.js';

const TEST_IDS = {
  appId: 'ca-app-pub-3940256099942544~3347511713',
  banner: 'ca-app-pub-3940256099942544/9214589741',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
};

export class Ads extends Emitter {
  /**
   * @param {object} cfg  { testing, banner, interstitial, rewarded, policy:{...}, testingDevices }
   * @param {Store} store guardado (para contadores de frecuencia y "sin anuncios")
   */
  constructor(cfg, store) {
    super();
    this.cfg = cfg;
    this.store = store;
    this.native = Capacitor.isNativePlatform();
    this.ready = false;
    this.canRequest = false;
    this.bannerVisible = false;
    this.bannerWanted = false;
    this.interLoaded = false;
    this.rewardLoaded = false;
    this.privacyRequired = false;
    this.sessionStart = Date.now();
    this.lastInterstitial = 0;
    this.lastRewarded = 0;
    this.runsSinceInter = 0;
    this.policy = Object.assign({
      interstitialEveryRuns: 3,      // como mucho 1 intersticial cada 3 partidas
      minSecondsBetween: 150,        // y nunca dos en menos de 2,5 min
      graceRuns: 3,                  // las primeras partidas de la vida del jugador sin intersticiales
      sessionGraceSeconds: 90,       // ni durante el primer minuto y medio de cada sesión
      afterRewardedCooldown: 60,     // ni justo después de ver uno recompensado
    }, cfg.policy || {});
  }

  id(kind) { return this.cfg.testing ? TEST_IDS[kind] : this.cfg[kind]; }
  get noAds() { return !!this.store.data.noAds; }

  async init() {
    if (!this.native) { this.ready = true; this.canRequest = true; return; }
    try {
      const m = await import('@capacitor-community/admob');
      this.m = m;
      const { AdMob, AdmobConsentStatus } = m;
      let info = await AdMob.requestConsentInfo({ testDeviceIdentifiers: this.cfg.testingDevices || [] });
      if (info.isConsentFormAvailable && info.status === AdmobConsentStatus.REQUIRED) {
        info = await AdMob.showConsentForm();
      }
      this.privacyRequired = info.privacyOptionsRequirementStatus === 'REQUIRED';
      this.canRequest = !!info.canRequestAds;
      if (!this.canRequest) { this.ready = true; return; }
      await AdMob.initialize({
        initializeForTesting: !!this.cfg.testing,
        testingDevices: this.cfg.testingDevices || [],
      });
      this._listen();
      this.ready = true;
      this.loadInterstitial();
      this.loadRewarded();
      if (this.bannerWanted) this.showBanner();
    } catch (e) {
      console.warn('[ads] init falló', e);
      this.ready = true;
    }
  }

  async _listen() {
    const { AdMob, BannerAdPluginEvents } = this.m;
    await AdMob.addListener(BannerAdPluginEvents.SizeChanged, (s) => {
      const h = this.bannerVisible ? (s && s.height) || 0 : 0;
      document.documentElement.style.setProperty('--banner-h', `${h}px`);
    });
  }

  // ---------------- Banner ----------------
  async showBanner() {
    this.bannerWanted = true;
    if (this.noAds) return;
    if (!this.native) { this._mockBanner(true); return; }
    if (!this.ready || !this.canRequest) return;
    const { AdMob, BannerAdSize, BannerAdPosition } = this.m;
    try {
      if (this._bannerCreated) await AdMob.resumeBanner();
      else {
        await AdMob.showBanner({
          adId: this.id('banner'), adSize: BannerAdSize.ADAPTIVE_BANNER,
          position: BannerAdPosition.BOTTOM_CENTER, margin: 0, isTesting: !!this.cfg.testing,
        });
        this._bannerCreated = true;
      }
      this.bannerVisible = true;
    } catch (e) { console.warn('[ads] banner', e); }
  }

  async hideBanner() {
    this.bannerWanted = false;
    document.documentElement.style.setProperty('--banner-h', '0px');
    if (!this.native) { this._mockBanner(false); return; }
    if (!this._bannerCreated) return;
    try { await this.m.AdMob.hideBanner(); } catch { /* */ }
    this.bannerVisible = false;
  }

  // ---------------- Intersticial ----------------
  async loadInterstitial() {
    if (!this.native || !this.canRequest || this.noAds) return;
    try {
      await this.m.AdMob.prepareInterstitial({ adId: this.id('interstitial'), isTesting: !!this.cfg.testing });
      this.interLoaded = true;
    } catch (e) { this.interLoaded = false; setTimeout(() => this.loadInterstitial(), 30000); }
  }

  /** Llamar al terminar cada partida. Devuelve true si se mostró un anuncio. */
  async maybeInterstitial() {
    this.runsSinceInter++;
    const p = this.policy, now = Date.now();
    const totalRuns = this.store.data.stats.runs | 0;
    const ok = !this.noAds
      && totalRuns > p.graceRuns
      && this.runsSinceInter >= p.interstitialEveryRuns
      && now - this.lastInterstitial > p.minSecondsBetween * 1000
      && now - this.sessionStart > p.sessionGraceSeconds * 1000
      && now - this.lastRewarded > p.afterRewardedCooldown * 1000;
    if (!ok) return false;
    if (!this.native) { await this._mockFullscreen('Intersticial'); this._afterInter(); return true; }
    if (!this.interLoaded) { this.loadInterstitial(); return false; }
    const { AdMob, InterstitialAdPluginEvents } = this.m;
    return new Promise((resolve) => {
      const subs = [];
      let done = false;
      const finish = (shown) => {
        if (done) return; done = true;
        subs.forEach((s) => s.remove());
        this.interLoaded = false;
        this.emit('close');
        if (shown) this._afterInter();
        this.loadInterstitial();
        resolve(shown);
      };
      (async () => {
        subs.push(await AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => finish(true)));
        subs.push(await AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => finish(false)));
        this.emit('open');
        try { await AdMob.showInterstitial(); } catch { finish(false); }
      })();
    });
  }
  _afterInter() { this.lastInterstitial = Date.now(); this.runsSinceInter = 0; }

  // ---------------- Recompensado ----------------
  async loadRewarded() {
    if (!this.native || !this.canRequest) return;
    try {
      await this.m.AdMob.prepareRewardVideoAd({ adId: this.id('rewarded'), isTesting: !!this.cfg.testing });
      this.rewardLoaded = true;
      this.emit('rewardedReady', true);
    } catch (e) { this.rewardLoaded = false; setTimeout(() => this.loadRewarded(), 20000); }
  }

  get rewardedAvailable() { return !this.native || (this.canRequest && this.rewardLoaded); }

  /** Muestra un anuncio recompensado. Resuelve true SOLO si el usuario ganó la recompensa. */
  async showRewarded() {
    if (!this.native) { const ok = await this._mockFullscreen('Recompensado', true); if (ok) this.lastRewarded = Date.now(); return ok; }
    if (!this.canRequest) return false;
    if (!this.rewardLoaded) { await this.loadRewarded(); if (!this.rewardLoaded) return false; }
    const { AdMob, RewardAdPluginEvents } = this.m;
    return new Promise((resolve) => {
      const subs = [];
      let rewarded = false, done = false;
      const finish = () => {
        if (done) return; done = true;
        subs.forEach((s) => s.remove());
        this.rewardLoaded = false;
        if (rewarded) this.lastRewarded = Date.now();
        this.emit('close');
        this.loadRewarded();
        resolve(rewarded);
      };
      (async () => {
        subs.push(await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => { rewarded = true; }));
        subs.push(await AdMob.addListener(RewardAdPluginEvents.Dismissed, finish));
        subs.push(await AdMob.addListener(RewardAdPluginEvents.FailedToShow, finish));
        this.emit('open');
        try { await AdMob.showRewardVideoAd(); } catch { finish(); }
      })();
    });
  }

  // ---------------- Privacidad ----------------
  async showPrivacyOptions() {
    if (!this.native) { alert('Opciones de privacidad (solo en el móvil)'); return; }
    try { await this.m.AdMob.showPrivacyOptionsForm(); } catch (e) { console.warn(e); }
  }

  // ---------------- Simulación en navegador ----------------
  _mockBanner(show) {
    let el = document.getElementById('mock-banner');
    if (show && !el) {
      el = document.createElement('div');
      el.id = 'mock-banner';
      el.textContent = 'BANNER DE PRUEBA · AdMob';
      document.body.appendChild(el);
    }
    if (el) el.style.display = show ? 'flex' : 'none';
    document.documentElement.style.setProperty('--banner-h', show ? '50px' : '0px');
  }
  _mockFullscreen(label, rewarded = false) {
    this.emit('open');
    return new Promise((resolve) => {
      const el = document.createElement('div');
      el.id = 'mock-ad';
      el.innerHTML = `<div><b>Anuncio ${label} (simulado)</b><span>3</span>${rewarded ? '<button>Cerrar sin recompensa</button>' : ''}</div>`;
      document.body.appendChild(el);
      let n = 3; const sp = el.querySelector('span');
      const end = (ok) => { clearInterval(iv); el.remove(); this.emit('close'); resolve(ok); };
      const iv = setInterval(() => { n--; sp.textContent = n; if (n <= 0) end(true); }, 700);
      const b = el.querySelector('button'); if (b) b.onclick = () => end(false);
    });
  }
}
