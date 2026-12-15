import {
  Store, Wallet, Daily, Missions, Haptics, AudioEngine, Ads, PortalAds,
  setupPlatform, exitApp, shareText, openStore,
  setupI18n, t, tr, getLang, languages, applyI18n,
  $, $$, show, hide, isShown, toast, countUp, confirmDialog, SERIES,
} from '@luma/core';
import { Game } from './game.js';
import { SKINS, skinById } from './skins.js';
import { MISSIONS, DAILY_REWARDS, UPGRADE_COST, UPGRADE_MAX } from './missions-def.js';
import { STRINGS } from './strings.js';
import { ADS, GAME, PORTALS } from './config.js';

// '' = app Android (AdMob) · 'crazygames' | 'gamedistribution' | 'poki' | 'itch' = versión web
const PORTAL = typeof __PORTAL__ !== 'undefined' ? __PORTAL__ : '';
import { SECTOR_LEN, sectorInfo } from './sectors.js';

const DEFAULTS = {
  gems: 0, best: 0, bestDist: 0, skin: 'spark', owned: ['spark'], adProgress: {}, noAds: false, freeGemsAt: 0,
  upgrades: { magnet: 0, shield: 0, x2: 0, boost: 0 },
  settings: { sound: true, music: true, vibration: true, hq: true, lang: '' },
  stats: { runs: 0, gemsEarned: 0, planets: 0, playTime: 0, bestCombo: 0, bestSector: 1, meters: 0 },
  missions: { active: [], levels: {}, completed: 0 },
  daily: { last: '', streak: 0 },
};

const MODALS = ['pause', 'revive', 'over', 'shop', 'missions', 'daily', 'settings', 'more'];

async function boot() {
  const store = await new Store(`luma.${GAME.id}`, DEFAULTS).load();
  const S = store.data;
  setupI18n(STRINGS, S.settings.lang);

  const audio = new AudioEngine();
  audio.sfxOn = S.settings.sound; audio.musicOn = S.settings.music;
  const haptics = new Haptics(S.settings.vibration); haptics.init();
  const wallet = new Wallet(store);
  const missions = new Missions(store, MISSIONS, wallet);
  const daily = new Daily(store, DAILY_REWARDS);
  const ads = PORTAL
    ? new PortalAds(PORTAL === 'itch' ? 'none' : PORTAL, store, { gdGameId: PORTALS.gdGameId })
    : new Ads(ADS, store);
  if (PORTAL) {
    // Los portales no permiten enlaces externos ni compartir fuera; su privacidad la gestiona el portal
    ['btn-more', 'btn-share', 'btn-privacy-opts', 'btn-privacy-policy'].forEach((id) => { $('#' + id).style.display = 'none'; });
    if (PORTAL === 'itch') ['btn-free-gems', 'btn-double', 'btn-daily-x2', 'btn-revive-ad'].forEach((id) => { $('#' + id).style.display = 'none'; });
  }
  ads.on('open', () => audio.duck(true));
  ads.on('close', () => audio.duck(false));

  const mult = () => 1 + Math.min(29, Math.floor((S.missions.completed | 0) / 3));
  const game = new Game($('#game'), {
    audio, haptics, quality: S.settings.hq ? 'high' : 'low', getSkin: () => skinById(S.skin),
    getUpgrades: () => S.upgrades || {}, getMult: mult, getBest: () => S.bestDist | 0,
  });

  // ------------------------------------------------------------------ helpers
  const refreshGems = () => $$('.gem-count').forEach((el) => { el.textContent = wallet.balance; });
  wallet.on('change', refreshGems);
  const anyModal = () => MODALS.find((m) => isShown(m));
  const closeModals = () => MODALS.forEach(hide);
  const setAccent = (c) => document.documentElement.style.setProperty('--accent', c);

  // Desbloqueos por récord
  function checkBestUnlocks() {
    for (const sk of SKINS) {
      if (sk.unlock === 'best' && S.best >= sk.best && !S.owned.includes(sk.id)) {
        S.owned.push(sk.id); toast(`${t('unlocked')} ${tr(sk.name)}`); audio.coin();
      }
    }
    store.save();
  }

  // ------------------------------------------------------------------ menú
  function refreshMenu() {
    $('#menu-best').textContent = S.best;
    $('#menu-mult').textContent = `x${mult()}`;
    refreshGems();
    const st = daily.status();
    $('#btn-daily').hidden = !st.canClaim;
    const n = missions.claimable();
    $('#mission-badge').hidden = n === 0;
  }

  function goMenu() {
    closeModals();
    hide('hud');
    show('menu');
    ads.gameplayStop?.();
    setAccent(GAME.accent);
    game.newRun(true);
    refreshMenu();
    ads.showBanner();
  }

  // ------------------------------------------------------------------ partida
  let hintOn = false;
  let reviveOffered = false;
  function startGame() {
    audio.unlock(); audio.startMusic();
    closeModals();
    hide('menu');
    show('hud');
    ads.hideBanner();
    setAccent(GAME.accent);
    const assist = (S.stats.runs | 0) < 3;
    reviveOffered = false;
    game.start(assist);
    ads.gameplayStart?.();
    hintOn = !assist && (S.stats.runs | 0) < 6;
    $('#hint').classList.toggle('show', hintOn);
    $('#run-gems').textContent = '0';
    updateSectorName(game.sector);
  }

  function updateSectorName(si) {
    const info = sectorInfo(si * SECTOR_LEN);
    $('#sector-name').textContent = `${t('sector')} ${si + 1} · ${tr(info.def.name)}${info.suffix}`;
  }

  game.on('score', (s) => {
    const el = $('#score');
    el.textContent = s;
    el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
    if (s >= GAME.hintUntil && hintOn) { hintOn = false; $('#hint').classList.remove('show'); }
  });
  game.on('gems', (n) => { $('#run-gems').textContent = n; });
  const TIP_ARROW = { lane: '⇆', laneL: '←', laneR: '→', jump: '↑', vine: '↑', slide: '↓', turn: '⇆', turnL: '↰', turnR: '↱' };
  game.on('tip', (k) => {
    const el = $('#tip');
    if (!k) { el.classList.remove('show'); return; }
    $('#tip-text').textContent = t(`tip_${k}`);
    $('#tip-arrow').textContent = TIP_ARROW[k] || '';
    $('#tip-arrow').dataset.k = k;
    el.classList.add('show');
  });
  const POWER_COL = { magnet: '#ff5a6e', shield: '#5fb6ff', x2: '#ffd23d', boost: '#5fffb0' };
  game.on('powers', (list) => {
    $('#powers').innerHTML = list.map((p) => `<div class="pw" style="--c:${POWER_COL[p.kind]}"><span>${t('p_' + p.kind)}</span><i style="width:${Math.max(0, p.frac * 100)}%"></i></div>`).join('');
  });
  let fxTimer = null;
  const fxLine = (txt) => { const el = $('#fxline'); el.textContent = txt; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); clearTimeout(fxTimer); fxTimer = setTimeout(() => el.classList.remove('show'), 1100); };
  game.on('fx', (k) => fxLine(t(`fx_${k}`)));
  game.on('power', (k) => fxLine(t(`p_${k}`)));
  game.on('record', () => fxLine(t('record_passed')));
  game.on('lowfps', () => { S.settings.hq = false; store.save(); });
  game.on('progress', (local) => { $('#sector-fill').style.width = `${(local / SECTOR_LEN) * 100}%`; });
  let comboTimer = null;
  game.on('combo', (c) => {
    missions.report('combo', c);
    if (c < 2) return;
    const el = $('#combo');
    el.textContent = `${t('fx_streak')} ×${c}`;
    el.classList.add('show');
    clearTimeout(comboTimer);
    comboTimer = setTimeout(() => el.classList.remove('show'), 1300);
  });
  game.on('launch', () => { if (game.combo === 0) $('#combo').classList.remove('show'); });
  game.on('stat', (stat, v) => missions.report(stat, v));
  game.on('sector', (info) => {
    updateSectorName(info.si);
    setAccent(info.def.accent);
    const el = $('#banner-sector');
    $('#bs-num').textContent = info.si + 1;
    $('#bs-name').textContent = tr(info.def.name) + info.suffix;
    const intro = info.tier === 0 && info.def.intro ? t(`intro_${info.def.intro}`) : '';
    const em = $('#bs-intro'); em.textContent = intro; em.style.display = intro ? '' : 'none';
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  });

  // ------------------------------------------------------------------ muerte / revivir
  let reviveTimer = null;
  let lastSummary = null;
  game.on('dead', (sum) => {
    lastSummary = sum;
    if (sum.canRevive) openRevive(); else gameOver();
  });

  game.on('dying', () => ads.gameplayStop?.());

  function openRevive() {
    reviveOffered = true;
    const cost = GAME.reviveCostGems;
    $('#revive-cost').textContent = cost;
    $('#btn-revive-gems').disabled = !wallet.canAfford(cost);
    $('#btn-revive-ad').disabled = !ads.rewardedAvailable;
    show('revive');
    let left = 5.0;
    const ring = $('#revive-ring'), num = $('#revive-num');
    const C = 276.5;
    clearInterval(reviveTimer);
    reviveTimer = setInterval(() => {
      if (ads.busy) return;
      left -= 0.05;
      ring.style.strokeDashoffset = `${C * (1 - left / 5)}`;
      num.textContent = Math.max(0, Math.ceil(left));
      if (left <= 0) { clearInterval(reviveTimer); hide('revive'); gameOver(); }
    }, 50);
  }
  function doRevive() {
    clearInterval(reviveTimer);
    hide('revive');
    game.revive();
    ads.gameplayStart?.();
  }
  $('#btn-revive-ad').onclick = async () => {
    ads.busy = true;
    const ok = await ads.showRewarded();
    ads.busy = false;
    if (ok) doRevive(); else { toast(t('ad_unavailable')); }
  };
  $('#btn-revive-gems').onclick = () => { if (wallet.spend(GAME.reviveCostGems)) { audio.coin(); doRevive(); } };
  $('#btn-revive-skip').onclick = () => { clearInterval(reviveTimer); hide('revive'); gameOver(); };

  let doubled = false;
  function gameOver() {
    const s = lastSummary || game.summary();
    const isRecord = s.score > S.best;
    if (isRecord) S.best = s.score;
    S.stats.runs = (S.stats.runs | 0) + 1;
    S.stats.planets = (S.stats.planets | 0) + s.planets;
    S.bestDist = Math.max(S.bestDist | 0, s.planets);
    missions.report('meters', s.planets);
    S.stats.playTime = (S.stats.playTime | 0) + Math.round(s.time);
    S.stats.bestCombo = Math.max(S.stats.bestCombo | 0, s.combo);
    S.stats.bestSector = Math.max(S.stats.bestSector | 0, s.sector);
    wallet.add(s.gems, 'run');
    missions.report('score', s.score);
    missions.report('sector', s.sector);
    missions.report('gems', s.gems);
    missions.report('runs', 1);
    checkBestUnlocks();
    store.flush();

    $('#over-reason').textContent = t(`reason_${s.reason || 'void'}`);
    $('#over-record').hidden = !isRecord;
    countUp($('#over-score'), s.score, 800);
    $('#over-best').textContent = S.best;
    $('#over-planets').textContent = s.planets;
    $('#over-combo').textContent = s.combo;
    $('#over-sector').textContent = s.sector;
    $('#over-gems').textContent = s.gems;
    doubled = false;
    $('#btn-double').hidden = s.gems < 3;
    $('#btn-double').disabled = !ads.rewardedAvailable;
    renderMiniMissions();
    hide('hud');
    show('over');
    if (isRecord && s.score > 5) { audio.record(); haptics.success(); ads.happyTime?.(); }
    ads.showBanner();
  }

  $('#btn-double').onclick = async () => {
    if (doubled || !lastSummary) return;
    const ok = await ads.showRewarded();
    if (!ok) { toast(t('ad_unavailable')); return; }
    doubled = true;
    wallet.add(lastSummary.gems, 'double');
    countUp($('#over-gems'), lastSummary.gems * 2, 600, lastSummary.gems);
    $('#btn-double').hidden = true;
    audio.coin();
  };
  $('#btn-retry').onclick = async () => { audio.click(); hide('over'); await ads.maybeInterstitial({ skip: reviveOffered }); startGame(); };
  $('#btn-over-home').onclick = async () => { audio.click(); hide('over'); await ads.maybeInterstitial({ skip: reviveOffered }); goMenu(); };
  $('#btn-share').onclick = () => shareText({
    title: GAME.title,
    text: t('share_text', { n: lastSummary ? lastSummary.score : S.best }),
    url: GAME.storeUrl || undefined,
  });

  // ------------------------------------------------------------------ pausa
  function pause() {
    if (game.state !== 'playing' || game.paused) return;
    game.paused = true;
    ads.gameplayStop?.();
    refreshToggles();
    show('pause');
  }
  function resume() { hide('pause'); game.paused = false; ads.gameplayStart?.(); }
  $('#btn-pause').onclick = () => { audio.click(); pause(); };
  $('#btn-resume').onclick = () => { audio.click(); resume(); };
  $('#btn-pause-home').onclick = () => { audio.click(); game.paused = false; goMenu(); };

  // ------------------------------------------------------------------ entrada
  const cv = $('#game');
  // Deslizar: se decide la dirección en cuanto el dedo recorre ~26 px (respuesta inmediata).
  // Se pueden encadenar varios gestos sin levantar el dedo.
  let sw = null;
  const SW_MIN = 26;
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    sw = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  window.addEventListener('pointermove', (e) => {
    if (!sw || e.pointerId !== sw.id) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SW_MIN) return;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    sw.x = e.clientX; sw.y = e.clientY;
    if (game.state === 'playing' && !anyModal()) game.swipe(dir);
  });
  const release = () => { sw = null; };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('blur', release);
  document.addEventListener('pointerdown', () => { audio.unlock(); if (S.settings.music) audio.startMusic(); });
  // arranque: música desde el primer momento (en la app no hace falta tocar; en web arranca al primer toque)
  if (S.settings.music) { try { audio.unlock(); audio.startMusic(); } catch (e) {} }
  const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', Space: 'up', ArrowDown: 'down', KeyS: 'down' };
  document.addEventListener('keydown', (e) => {
    if (e.repeat || !(e.code in KEYS)) return;
    if (e.code === 'Space' && isShown('menu')) { startGame(); return; }
    e.preventDefault();
    if (game.state === 'playing' && !anyModal()) game.swipe(KEYS[e.code]);
  });

  $('#btn-play').onclick = () => { audio.unlock(); audio.click(); startGame(); };

  // ------------------------------------------------------------------ tienda
  function orbStyle(sk) {
    const sc = sk.glow === 'rainbow' ? 'conic-gradient(from 0deg, #ff5f5f, #ffd23d, #5ff3d6, #5f9bff, #d65fff, #ff5f5f)' : sk.scarf;
    const shadow = sk.glow === 'rainbow' ? '#ffffff' : sk.glow;
    return `background:linear-gradient(160deg, ${sk.outfit} 0 55%, ${sk.pants} 55%);box-shadow:0 0 18px ${shadow}88;--core:transparent;--scarf:${sc.startsWith('conic') ? '#fff' : sc};${sc.startsWith('conic') ? `--scarfbg:${sc}` : ''}`;
  }
  const POWER_BASE = { magnet: 8, shield: 14, x2: 9, boost: 4 }, POWER_STEP = { magnet: 2, shield: 3, x2: 2, boost: 0.8 };
  function renderUpgrades() {
    const box = $('#upgrades');
    box.innerHTML = '';
    for (const k of ['magnet', 'shield', 'x2', 'boost']) {
      const lv = S.upgrades[k] | 0;
      const el = document.createElement('div');
      el.className = 'upg';
      const pips = Array.from({ length: UPGRADE_MAX }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
      const dur = POWER_BASE[k] + POWER_STEP[k] * lv;
      const cost = UPGRADE_COST[lv];
      el.innerHTML = `<span class="ic" style="--c:${POWER_COL[k]}"></span><div class="info"><b>${t('p_' + k)}</b><small>${t('upgrade_desc', { n: Math.round(dur * 10) / 10 })}</small><div class="pips">${pips}</div></div>` +
        (lv >= UPGRADE_MAX ? `<span class="price">${t('upgrade_max')}</span>` : `<button class="btn small gemsbtn"><svg><use href="#i-gem"/></svg>${cost}</button>`);
      const b = el.querySelector('button');
      if (b) {
        b.disabled = !wallet.canAfford(cost);
        b.onclick = () => {
          if (!wallet.spend(cost)) { toast(t('not_enough')); return; }
          S.upgrades[k] = lv + 1; store.save(); audio.coin(); haptics.success(); renderShop();
        };
      }
      box.appendChild(el);
    }
  }
  function renderShop() {
    refreshGems();
    renderUpgrades();
    const grid = $('#skins-grid');
    grid.innerHTML = '';
    for (const sk of SKINS) {
      const owned = S.owned.includes(sk.id);
      const sel = S.skin === sk.id;
      const el = document.createElement('button');
      el.className = `skin${sel ? ' sel' : ''}${owned ? '' : ' locked'}`;
      let foot = '';
      if (sel) foot = `<span style="color:var(--accent)">${t('equipped')}</span>`;
      else if (owned) foot = `<span>${t('equip')}</span>`;
      else if (sk.unlock === 'gems') foot = `<span class="price"><svg><use href="#i-gem"/></svg>${sk.price}</span>`;
      else if (sk.unlock === 'ads') foot = `<span class="price"><svg><use href="#i-video"/></svg>${(S.adProgress[sk.id] | 0)}/${sk.ads}</span>`;
      else if (sk.unlock === 'best') foot = `<span class="price">${t('unlock_best', { n: sk.best })}</span>`;
      el.innerHTML = `${owned ? '' : '<svg class="lock"><use href="#i-lock"/></svg>'}<div class="orb" style="${orbStyle(sk)}"></div><span>${tr(sk.name)}</span>${foot}`;
      el.onclick = () => onSkin(sk);
      grid.appendChild(el);
    }
    const waitMs = S.freeGemsAt - Date.now();
    const fb = $('#btn-free-gems');
    $('#free-gems-lbl').textContent = waitMs > 0 ? t('wait_min', { n: Math.ceil(waitMs / 60000) }) : t('free_gems', { n: GAME.freeGemsAd });
    fb.disabled = waitMs > 0;
  }
  if (PORTAL === 'itch') SKINS.forEach((sk) => { if (sk.unlock === 'ads') { sk.unlock = 'gems'; sk.price = 300; } });

  async function onSkin(sk) {
    audio.click();
    if (S.owned.includes(sk.id)) { S.skin = sk.id; store.save(); renderShop(); haptics.light(); return; }
    if (sk.unlock === 'gems') {
      if (!wallet.spend(sk.price)) { toast(t('not_enough')); return; }
      S.owned.push(sk.id); S.skin = sk.id; store.save(); audio.coin(); haptics.success(); toast(t('unlocked'));
    } else if (sk.unlock === 'ads') {
      const ok = await ads.showRewarded();
      if (!ok) { toast(t('ad_unavailable')); return; }
      S.adProgress[sk.id] = (S.adProgress[sk.id] | 0) + 1;
      if (S.adProgress[sk.id] >= sk.ads) { S.owned.push(sk.id); S.skin = sk.id; toast(t('unlocked')); audio.coin(); }
      store.save();
    } else if (sk.unlock === 'best') {
      toast(t('unlock_best', { n: sk.best }));
    }
    renderShop();
  }
  $('#btn-free-gems').onclick = async () => {
    if (S.freeGemsAt > Date.now()) return;
    const ok = await ads.showRewarded();
    if (!ok) { toast(t('ad_unavailable')); return; }
    wallet.add(GAME.freeGemsAd, 'ad');
    S.freeGemsAt = Date.now() + GAME.freeGemsCooldownMin * 60000;
    store.save(); audio.coin(); renderShop();
  };
  $('#btn-shop').onclick = () => { audio.click(); renderShop(); show('shop'); };

  // ------------------------------------------------------------------ misiones y diaria
  function missionText(mi) {
    return t(`m_${mi.tid}`, { n: mi.target });
  }
  function renderMissions() {
    refreshGems();
    const c = S.missions.completed | 0;
    $('#mult-val').textContent = `x${mult()}`;
    $('#mult-next').textContent = mult() >= 30 ? '' : t('mult_next', { n: 3 - (c % 3), m: mult() + 1 });
    const list = $('#missions-list');
    list.innerHTML = '';
    missions.m.active.forEach((mi, i) => {
      const el = document.createElement('div');
      el.className = `mission${mi.done ? ' done' : ''}`;
      const pct = Math.min(100, (mi.progress / mi.target) * 100);
      el.innerHTML = `<div class="info"><span>${missionText(mi)}</span><div class="bar"><i style="width:${pct}%"></i></div><small class="muted" style="text-align:left">${Math.floor(mi.progress)} / ${mi.target}</small></div>
        <div class="rw">${mi.done ? `<button class="btn reward">${t('claim')}</button>` : ''}<span class="price" style="display:flex;gap:4px;align-items:center"><svg><use href="#i-gem"/></svg>${mi.reward}</span></div>`;
      const b = el.querySelector('button');
      if (b) b.onclick = () => {
        const before = mult();
        const r = missions.claim(i);
        if (r) { audio.coin(); haptics.success(); toast(mult() > before ? t('mult_up', { n: mult() }) : `+${r} ◆`); if (mult() > before) audio.record(); }
        renderMissions(); refreshMenu();
      };
      list.appendChild(el);
    });
    renderDays($('#days-row'));
  }
  function renderMiniMissions() {
    const box = $('#over-missions');
    box.innerHTML = missions.m.active.map((mi) => {
      const pct = Math.min(100, (mi.progress / mi.target) * 100);
      return `<div class="mm"><span style="flex:1">${mi.done ? '✓ ' : ''}${missionText(mi)}</span><div class="bar"><i style="width:${pct}%"></i></div></div>`;
    }).join('');
  }
  function renderDays(row) {
    const st = daily.status();
    const cur = st.dayIndex;
    row.innerHTML = DAILY_REWARDS.map((r, i) => {
      const got = st.canClaim ? i < cur : i <= cur;
      const today = st.canClaim && i === cur;
      return `<div class="${got ? 'got' : ''}${today ? ' today' : ''}">${t('day', { n: i + 1 })}<b>${r}</b></div>`;
    }).join('');
  }
  missions.on('complete', (mi) => { toast(`${t('mission_done')}: ${missionText(mi)}`, 2600); audio.coin(); });
  $('#btn-missions').onclick = () => { audio.click(); renderMissions(); show('missions'); };

  function openDaily() {
    const st = daily.status();
    if (!st.canClaim) return;
    renderDays($('#daily-days'));
    $('#daily-amount').textContent = st.reward;
    $('#btn-daily-x2').disabled = !ads.rewardedAvailable;
    show('daily');
  }
  function claimDaily(mult) {
    const n = daily.claim(mult);
    if (n) { wallet.add(n, 'daily'); audio.coin(); haptics.success(); toast(`+${n} ◆`); }
    hide('daily'); refreshMenu();
  }
  $('#btn-daily').onclick = () => { audio.click(); openDaily(); };
  $('#btn-daily-claim').onclick = () => claimDaily(1);
  $('#btn-daily-x2').onclick = async () => {
    const ok = await ads.showRewarded();
    if (ok) claimDaily(2); else toast(t('ad_unavailable'));
  };

  // ------------------------------------------------------------------ ajustes
  function refreshToggles() {
    $$('[data-setting]').forEach((el) => el.classList.toggle('on', !!S.settings[el.dataset.setting]));
    $('#lang-name').textContent = getLang().toUpperCase();
    $('#version').textContent = GAME.version;
  }
  $$('[data-setting]').forEach((el) => {
    el.onclick = () => {
      const k = el.dataset.setting;
      S.settings[k] = !S.settings[k];
      store.save();
      if (k === 'sound') audio.setSfx(S.settings.sound);
      if (k === 'music') { audio.setMusic(S.settings.music); if (S.settings.music) audio.startMusic(); }
      if (k === 'vibration') { haptics.enabled = S.settings.vibration; haptics.medium(); }
      if (k === 'hq') game.setQuality(S.settings.hq ? 'high' : 'low');
      audio.click();
      refreshToggles();
    };
  });
  $('#btn-lang').onclick = () => {
    const ls = languages();
    const next = ls[(ls.indexOf(getLang()) + 1) % ls.length];
    S.settings.lang = next; store.save();
    setupI18n(STRINGS, next);
    refreshToggles(); refreshMenu();
  };
  $('#btn-privacy-opts').onclick = () => ads.showPrivacyOptions();
  $('#btn-privacy-policy').onclick = () => window.open(GAME.privacyUrl, '_blank');
  $('#btn-reset').onclick = async () => {
    const ok = await confirmDialog({ title: t('reset_q'), text: t('reset_text'), ok: t('confirm'), cancel: t('cancel') });
    if (ok) { store.reset(); location.reload(); }
  };
  $('#btn-settings').onclick = () => { audio.click(); refreshToggles(); $('#btn-privacy-opts').hidden = ads.native && !ads.privacyRequired; show('settings'); };

  // ------------------------------------------------------------------ más juegos
  $('#btn-more').onclick = () => {
    const list = $('#series-list');
    list.innerHTML = '';
    for (const g of SERIES) {
      const el = document.createElement('button');
      el.className = 'series';
      el.style.width = '100%';
      el.innerHTML = `<i style="color:${g.color}"></i><span>${g.name}</span><small>${g.id === GAME.id ? '✓' : g.status === 'live' ? '▶' : t('soon')}</small>`;
      el.onclick = () => { if (g.status === 'live' && g.id !== GAME.id) openStore(g.packageId); else if (g.status !== 'live') toast(t('soon')); };
      list.appendChild(el);
    }
    show('more');
  };

  $$('[data-close]').forEach((b) => { b.onclick = () => { audio.click(); hide(b.dataset.close); refreshMenu(); }; });

  // ------------------------------------------------------------------ plataforma
  let backArmed = 0;
  await setupPlatform({
    onBack: () => {
      const m = anyModal();
      if (document.querySelector('.confirm')) { document.querySelector('.confirm').remove(); return; }
      if (m === 'pause') { resume(); return; }
      if (m === 'revive') return;
      if (m === 'over') { $('#btn-over-home').click(); return; }
      if (m) { hide(m); refreshMenu(); return; }
      if (game.state === 'playing') { pause(); return; }
      if (Date.now() - backArmed < 2000) { store.flush(); exitApp(); return; }
      backArmed = Date.now();
      toast(t('press_back_exit'));
    },
    onPause: () => { pause(); store.flush(); audio.suspend(); },
    onResume: () => { audio.resume(); },
  });

  // Etiqueta del marcador de récord dentro del mundo 3D
  game.theme.recordLabel = t('record_lbl');
  if (import.meta.env.DEV || location.search.includes('debug')) {
    window.__luma = { game, store, ads, missions };
    const sec = +new URLSearchParams(location.search).get('sector');
    if (sec > 1) game.debugStartId = (sec - 1) * SECTOR_LEN; // ?debug&sector=5 empieza en el sector 5
  }

  applyI18n();
  refreshToggles();
  goMenu();
  // Primero consentimiento + SDK de anuncios, después ofrecer la diaria
  ads.init().then(() => { ads.loadingDone?.(); if (isShown('menu')) ads.showBanner(); });
  setTimeout(() => { if (isShown('menu') && !anyModal()) openDaily(); }, 1200);
}

boot();
