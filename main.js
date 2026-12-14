const { app, BrowserWindow, shell, ipcMain, nativeImage } = require('electron');
const path = require('path');
const { autoUpdater } = require('electron-updater');

app.setAppUserModelId('app.orbit.chat');

let win;

function openExternal(url) {
  if (/^https:\/\//i.test(url)) shell.openExternal(url);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 360,
    minHeight: 520,
    backgroundColor: '#0d0e14',
    autoHideMenuBar: true,
    title: 'Orbit',
    icon: path.join(__dirname, 'www', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      additionalArguments: ['--orbit-version=' + app.getVersion()],
    },
  });
  win.loadFile(path.join(__dirname, 'www', 'index.html'));
  win.on('focus', () => win.flashFrame(false));
  // Links in messages open in the normal browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file:')) {
      e.preventDefault();
      openExternal(url);
    }
  });
}

function setupUpdates() {
  if (!app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-downloaded', (info) => {
    win?.webContents.send('update-ready', info.version);
  });
  autoUpdater.on('error', () => {});
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  check();
  setInterval(check, 30 * 60 * 1000);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app.whenReady().then(() => {
    createWindow();
    setupUpdates();
  });
  ipcMain.on('install-update', () => autoUpdater.quitAndInstall());
  ipcMain.on('focus-window', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });
  ipcMain.on('flash', () => {
    if (win && !win.isFocused()) win.flashFrame(true);
  });
  // Unread count shown on the taskbar icon (Windows overlay badge).
  ipcMain.on('set-badge', (_e, url, count) => {
    if (!win) return;
    if (typeof url !== 'string' || !url.startsWith('data:image/png;base64,')) {
      win.setOverlayIcon(null, '');
      return;
    }
    win.setOverlayIcon(nativeImage.createFromDataURL(url), count + ' unread');
  });
  app.on('window-all-closed', () => app.quit());
}
