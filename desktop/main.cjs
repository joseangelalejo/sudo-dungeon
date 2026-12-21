// Envoltorio de escritorio de sudo Dungeon. Carga el build de ./app (npm run build:desktop; compilado con VITE_DESKTOP=1 y --base=./)
// y guarda las partidas en <userData>/saves/saves.json, el archivo que Steam Auto-Cloud sincroniza.
const { app, BrowserWindow, ipcMain, Menu, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const savesDir = () => path.join(app.getPath('userData'), 'saves');
const savesFile = () => path.join(savesDir(), 'saves.json');

function readAll() {
  try { const o = JSON.parse(fs.readFileSync(savesFile(), 'utf8')); return o && typeof o === 'object' ? o : {}; }
  catch {
    // Si el archivo está estropeado se conserva una copia antes de empezar de cero.
    try { fs.copyFileSync(savesFile(), savesFile() + '.corrupto'); } catch { /* no existe */ }
    return {};
  }
}
/** Escritura atómica: archivo temporal y renombrado, para que un corte no deje la partida a medias. */
function writeAll(all) {
  fs.mkdirSync(savesDir(), { recursive: true });
  const tmp = savesFile() + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(all));
  fs.renameSync(tmp, savesFile());
}

/**
 * Steam (logros y overlay). Solo se activa con un App ID (variable SD_STEAM_APPID o archivo steam_appid.txt
 * junto a este) y con Steam abierto; si no, el juego funciona igual y los logros quedan guardados en la partida.
 */
let steam = null;
function initSteam() {
  let appId = Number(process.env.SD_STEAM_APPID);
  if (!appId) { try { appId = Number(fs.readFileSync(path.join(__dirname, 'steam_appid.txt'), 'utf8').trim()); } catch { /* sin archivo */ } }
  if (!appId) return;
  try {
    const sw = require('steamworks.js');
    steam = sw.init(appId);
    sw.electronEnableSteamOverlay();
  } catch (e) { steam = null; console.error('Steam no disponible:', e && e.message); }
}
ipcMain.on('sd:unlock', (_ev, id) => {
  if (!steam || typeof id !== 'string' || !/^[a-z0-9_]{1,64}$/.test(id)) return;
  try { steam.achievement.activate(id); } catch (e) { console.error('Logro no enviado', id, e && e.message); }
});

let all = {};
ipcMain.on('sd:files', ev => { ev.returnValue = all; });
ipcMain.on('sd:write', (_ev, key, value) => {
  if (typeof key !== 'string' || !/^sd-(save|backup):/.test(key)) return;
  if (value === null) delete all[key]; else if (typeof value === 'string' && value.length < 20e6) all[key] = value;
  try { writeAll(all); } catch (e) { console.error('No se pudo guardar', e); }
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 720, minWidth: 640, minHeight: 360, backgroundColor: '#05090a', autoHideMenuBar: true,
    title: 'sudo Dungeon',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: false, nodeIntegration: false },
  });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  // Nada de navegar fuera del juego: los enlaces externos van al navegador del sistema.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', ev => { if (!ev.url.startsWith('file:')) ev.preventDefault(); });
  win.webContents.on('before-input-event', (_ev, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') win.setFullScreen(!win.isFullScreen());
  });
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  all = readAll();
  initSteam();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => app.quit());
