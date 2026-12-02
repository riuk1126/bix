// Bix · programa de escritorio
const { app, BrowserWindow, ipcMain, Notification, shell } = require('electron');
const path = require('path');

const ICON = path.join(__dirname, 'build', 'icon.png');
let win = null;
let quitting = false;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
  if (process.platform === 'win32') app.setAppUserModelId('com.raiki.bix');
  app.whenReady().then(() => { createWin(); setupUpdates(); });
}

function createWin() {
  win = new BrowserWindow({
    width: 1280, height: 840, minWidth: 380, minHeight: 560,
    title: 'Bix', icon: ICON, backgroundColor: '#e7e4df',
    autoHideMenuBar: true, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true }
  });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.once('ready-to-show', () => win.show());
  // enlaces externos se abren en el navegador
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.on('closed', () => { win = null; });
}

// ---- actualizaciones automáticas (desde GitHub, igual que Kivo) ----
let updater = null;
let upd = { state: 'idle', version: null, percent: 0 };
function sendUpd(patch) {
  upd = Object.assign({}, upd, patch);
  if (win && !win.isDestroyed()) win.webContents.send('bix:update', upd);
}
function setupUpdates() {
  if (!app.isPackaged) { upd.state = 'dev'; return; }
  try {
    updater = require('electron-updater').autoUpdater;
    updater.autoDownload = true;
    updater.autoInstallOnAppQuit = true;
    updater.on('checking-for-update', () => sendUpd({ state: 'checking' }));
    updater.on('update-available', (i) => sendUpd({ state: 'downloading', version: i.version, percent: 0 }));
    updater.on('update-not-available', () => sendUpd({ state: 'latest' }));
    updater.on('download-progress', (p) => sendUpd({ state: 'downloading', percent: Math.round(p.percent || 0) }));
    updater.on('update-downloaded', (info) => {
      sendUpd({ state: 'ready', version: info.version, percent: 100 });
      if (Notification.isSupported()) new Notification({ title: 'Bix ' + info.version + ' está lista', body: 'Abre Bix y toca «Reiniciar y actualizar».', icon: ICON }).show();
    });
    updater.on('error', (e) => sendUpd({ state: 'error', error: String((e && e.message) || e).slice(0, 200) }));
    updater.checkForUpdates().catch(() => {});
    setInterval(() => { if (upd.state !== 'downloading' && upd.state !== 'ready') updater.checkForUpdates().catch(() => {}); }, 60 * 60 * 1000);
  } catch (e) { updater = null; upd.state = 'error'; }
}
ipcMain.handle('bix:update-state', () => upd);
ipcMain.handle('bix:check-update', async () => {
  if (!updater) return { state: 'error', error: 'solo funciona en la versión instalada' };
  if (upd.state === 'downloading' || upd.state === 'ready') return upd;
  try { await updater.checkForUpdates(); } catch (e) { sendUpd({ state: 'error', error: String((e && e.message) || e).slice(0, 200) }); }
  return upd;
});
ipcMain.handle('bix:version', () => app.getVersion());
ipcMain.on('bix:install-update', () => {
  if (!updater || upd.state !== 'ready') return;
  quitting = true;
  setImmediate(() => updater.quitAndInstall(false, true));
});

app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => app.quit());
