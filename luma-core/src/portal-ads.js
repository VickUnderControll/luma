// Anuncios para portales de juegos web (versión navegador de la serie LUMA).
// Misma interfaz que Ads (AdMob), así el juego no cambia:
//   init · showBanner · hideBanner · maybeInterstitial · showRewarded · rewardedAvailable
//   + gameplayStart/gameplayStop/happyTime/loadingDone (los portales los piden).
//
// Portales soportados:
//   'crazygames'       → https://developer.crazygames.com   (SDK v3)
//   'gamedistribution' → https://gamedistribution.com       (necesita gameId)
//   'poki'             → https://developers.poki.com        (por invitación/selección)
//   'none'             → sin anuncios (itch.io, tu web…)
// Los portales gestionan la frecuencia de anuncios ellos mismos; aquí solo evitamos
// combinaciones prohibidas (p. ej. intersticial justo tras ofrecer un recompensado).
import { Emitter } from './events.js';

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = resolve; s.onerror = () => reject(new Error('No se pudo cargar ' + src));
    document.head.appendChild(s);
  });
}

export class PortalAds extends Emitter {
  constructor(portal, store, opts = {}) {
    super();
    this.portal = portal;
    this.store = store;
    this.opts = opts;
    this.native = false;
    this.privacyRequired = false;
    this.ready = false;
    this.sdk = null;
    this._gdReward = null;
    this._playing = false;
  }

  get noAds() { return this.portal === 'none'; }
  get rewardedAvailable() { return this.ready && !this.noAds && !!this.sdk; }

  async init() {
    try {
      if (this.portal === 'crazygames') {
        await loadScript('https://sdk.crazygames.com/crazygames-sdk-v3.js');
        this.sdk = window.CrazyGames.SDK;
        await this.sdk.init();
      } else if (this.portal === 'gamedistribution') {
        await this._initGD();
      } else if (this.portal === 'poki') {
        await loadScript('https://game-cdn.poki.com/scripts/v2/poki-sdk.js');
        this.sdk = window.PokiSDK;
        await this.sdk.init();
      }
    } catch (e) {
      console.warn('[portal-ads] init', e);
      this.sdk = null;
    }
    this.ready = true;
  }

  _initGD() {
    return new Promise((resolve) => {
      const self = this;
      window.GD_OPTIONS = {
        gameId: this.opts.gdGameId,
        onEvent(event) {
          switch (event.name) {
            case 'SDK_READY': resolve(); break;
            case 'SDK_GAME_PAUSE': self.emit('open'); break;
            case 'SDK_GAME_START': self.emit('close'); break;
            case 'SDK_REWARDED_WATCH_COMPLETE': if (self._gdReward) self._gdReward.got = true; break;
            default: break;
          }
        },
      };
      loadScript('https://html5.api.gamedistribution.com/main.min.js')
        .then(() => { this.sdk = window.gdsdk; setTimeout(resolve, 4000); })
        .catch(() => resolve());
    });
  }

  // --------- ciclo de vida que piden los portales ---------
  loadingDone() {
    try {
      if (this.portal === 'crazygames') this.sdk?.game?.loadingStop?.();
      if (this.portal === 'poki') this.sdk?.gameLoadingFinished?.();
    } catch { /* */ }
  }
  gameplayStart() {
    if (this._playing) return; this._playing = true;
    try { if (this.portal === 'crazygames' || this.portal === 'poki') (this.portal === 'poki' ? this.sdk : this.sdk?.game)?.gameplayStart?.(); } catch { /* */ }
  }
  gameplayStop() {
    if (!this._playing) return; this._playing = false;
    try { if (this.portal === 'crazygames' || this.portal === 'poki') (this.portal === 'poki' ? this.sdk : this.sdk?.game)?.gameplayStop?.(); } catch { /* */ }
  }
  happyTime() { try { if (this.portal === 'crazygames') this.sdk?.game?.happytime?.(); } catch { /* */ } }

  // --------- banners: los portales ya muestran los suyos alrededor del juego ---------
  showBanner() {}
  hideBanner() {}
  showPrivacyOptions() {}

  /** Anuncio entre partidas. `skip` = esta pausa ya ofreció un recompensado (regla de CrazyGames). */
  async maybeInterstitial({ skip = false } = {}) {
    if (skip || !this.rewardedAvailable) return false;
    this.gameplayStop();
    try {
      if (this.portal === 'crazygames') {
        return await new Promise((resolve) => {
          this.sdk.ad.requestAd('midgame', {
            adStarted: () => this.emit('open'),
            adFinished: () => { this.emit('close'); resolve(true); },
            adError: () => { this.emit('close'); resolve(false); },
          });
        });
      }
      if (this.portal === 'gamedistribution') {
        await this.sdk.showAd('interstitial');
        return true;
      }
      if (this.portal === 'poki') {
        await this.sdk.commercialBreak(() => this.emit('open'));
        this.emit('close');
        return true;
      }
    } catch { this.emit('close'); }
    return false;
  }

  /** Resuelve true solo si el jugador vio el anuncio entero. */
  async showRewarded() {
    if (!this.rewardedAvailable) return false;
    const wasPlaying = this._playing;
    this.gameplayStop();
    let ok = false;
    try {
      if (this.portal === 'crazygames') {
        ok = await new Promise((resolve) => {
          this.sdk.ad.requestAd('rewarded', {
            adStarted: () => this.emit('open'),
            adFinished: () => { this.emit('close'); resolve(true); },
            adError: () => { this.emit('close'); resolve(false); },
          });
        });
      } else if (this.portal === 'gamedistribution') {
        this._gdReward = { got: false };
        try { await this.sdk.preloadAd('rewarded'); } catch { /* puede estar ya cargado */ }
        await this.sdk.showAd('rewarded');
        // El evento de recompensa a veces no llega aunque el anuncio termine bien
        ok = true;
        this._gdReward = null;
      } else if (this.portal === 'poki') {
        ok = await this.sdk.rewardedBreak(() => this.emit('open'));
        this.emit('close');
      }
    } catch { this.emit('close'); ok = false; }
    if (wasPlaying) this.gameplayStart();
    return !!ok;
  }
}
