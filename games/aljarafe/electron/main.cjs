// Aljarafe en escritorio: ventana, guardado en disco y logros de Steam (si steamworks.js está instalado).
const { app, BrowserWindow, ipcMain, shell, Menu, net, protocol, session, powerSaveBlocker } = require('electron');
const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
// El motor pide texturas y modelos con fetch, que file:// no permite: el juego se sirve desde app://aljarafe/
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.commandLine.appendSwitch('ignore-gpu-blocklist'); app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('disable-component-update'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.setName('Aljarafe');
// Una sola ventana. app.quit() deja que el resto del archivo siga y llega a abrir otra: hay que salir en seco y no ejecutar nada más.
if (!app.requestSingleInstanceLock()) { app.exit(0); return; }
let steam = null;
try {
  const f = [path.join(path.dirname(app.getPath('exe')), 'steam_appid.txt'), path.join(app.getAppPath(), 'steam', 'steam_appid.txt')].find(p => fs.existsSync(p)); const id = f ? parseInt(fs.readFileSync(f, 'utf8'), 10) : 0;
  // El 480 es el identificador de pruebas de Valve: con él Steam creería que juegas a otra cosa y activaría su capa, que penaliza los gráficos
  if (!id || (id === 480 && !process.env.ALJARAFE_STEAM_PRUEBA)) throw new Error('sin AppID propio'); const sw = require('steamworks.js'); steam = sw.init(id); sw.electronEnableSteamOverlay();
} catch (e) { console.log('Sin Steam:', e.message.split('\n')[0]); }
const dir = () => app.getPath('userData'); const file = () => path.join(dir(), 'partida.json');
const ok = s => { try { const o = JSON.parse(s); return o && typeof o.v === 'number'; } catch { return false; } };
/** Lee la partida; si el archivo está dañado, recurre a la copia anterior */
function read() { for (const f of [file(), file() + '.bak']) try { const s = fs.readFileSync(f, 'utf8'); if (ok(s)) return s; } catch { /* no existe */ } return null; }
let lastBak = 0;
function write(s) { if (typeof s !== 'string' || !ok(s)) return; try { fs.mkdirSync(dir(), { recursive: true }); const t = file() + '.tmp'; fs.writeFileSync(t, s); if (Date.now() - lastBak > 300000 && fs.existsSync(file())) { fs.copyFileSync(file(), file() + '.bak'); lastBak = Date.now(); } fs.renameSync(t, file()); } catch (e) { console.error('No se pudo guardar:', e.message); } }
let win = null;
const alFrente = () => { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); };
function create() {
  if (win) return alFrente();
  Menu.setApplicationMenu(null);
  session.defaultSession.setSpellCheckerEnabled(false); /* sin corrector: así no sale a buscar diccionarios a internet */
  win = new BrowserWindow({ width: 1600, height: 900, minWidth: 960, minHeight: 600, show: true, backgroundColor: '#1c4486', title: 'Aljarafe', icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true, fullscreen: !process.env.ALJARAFE_VENTANA && process.platform !== 'darwin' && app.isPackaged, webPreferences: { spellcheck: false, spellcheck: false, preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false } });
  win.on('closed', () => { win = null; }); win.webContents.on('render-process-gone', (_, d) => { if (d.reason !== 'clean-exit') setTimeout(() => win?.webContents.reload(), 400); }); win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; }); win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && (i.key === 'F11' || (i.key === 'Enter' && i.alt))) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  win.loadURL('app://aljarafe/index.html');
}
ipcMain.on('load', e => { e.returnValue = read(); }); ipcMain.on('save', (_, s) => write(s)); ipcMain.on('achieve', (_, id) => { if (steam && /^[A-Z0-9]+$/.test(id)) try { if (!steam.achievement.isActivated(id)) steam.achievement.activate(id); } catch (e) { console.error(e.message); } }); ipcMain.on('fullscreen', () => win?.setFullScreen(!win.isFullScreen())); ipcMain.on('quit', () => app.quit());
// Recuperar el ratón exige un gesto de la persona, y la tecla Escape no cuenta como tal: se pide desde aquí, que sí puede
ipcMain.on('raton', () => { if (win && win.isFocused()) win.webContents.executeJavaScript('window.__raton && window.__raton()', true).catch(() => { }); });
const RAIZ = path.join(__dirname, '..', 'dist'); const sirve = req => { const f = path.normalize(path.join(RAIZ, decodeURIComponent(new URL(req.url).pathname))); if (f !== RAIZ && !f.startsWith(RAIZ + path.sep)) return new Response('No', { status: 403 }); return net.fetch(pathToFileURL(f).toString()).catch(() => new Response('No encontrado', { status: 404 })); };
const VALE = new Set(['pointerLock', 'fullscreen', 'keyboardLock']);
app.whenReady().then(() => { protocol.handle('app', sirve); const s = session.defaultSession; s.setPermissionRequestHandler((_, p, cb) => cb(VALE.has(p))); s.setPermissionCheckHandler((_, p) => VALE.has(p)); powerSaveBlocker.start('prevent-display-sleep'); create(); }); app.on('second-instance', alFrente); app.on('window-all-closed', () => app.quit());
