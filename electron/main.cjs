const { app, BrowserWindow, session, shell } = require('electron');
const path = require('path');
const { fileURLToPath, pathToFileURL } = require('url');

const DEV_SERVER_URL = process.argv.includes('--dev')
  ? process.env.VITE_DEV_SERVER_URL || 'http://localhost:3000'
  : process.env.VITE_DEV_SERVER_URL || null;

const ALLOWED_LOCAL_DEV_ORIGINS = new Set([
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);

const ALLOWED_EXTERNAL_URLS = new Set([
  'https://github.com/antrikotveguller',
  'https://antrikotveguller.itch.io/',
  'https://www.youtube.com/@AntrikotVeGuller',
  'https://www.instagram.com/antrikotveguller/',
  'https://www.linkedin.com/in/antrikotveguller/',
  'https://letterboxd.com/antrikotvegul/',
]);

function getValidatedDevUrl() {
  if (app.isPackaged || !DEV_SERVER_URL) return null;
  try {
    const parsed = new URL(DEV_SERVER_URL);
    if (ALLOWED_LOCAL_DEV_ORIGINS.has(parsed.origin)) {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function isLocalAllowedRequest(rawUrl, activeDevOrigin) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (
    parsed.protocol === 'blob:' ||
    parsed.protocol === 'data:' ||
    parsed.protocol === 'devtools:'
  ) {
    return true;
  }

  if (parsed.protocol === 'file:') {
    try {
      const allowedRoot = path.resolve(__dirname, '..', 'dist');
      const requestedPath = path.resolve(fileURLToPath(parsed));
      return (
        requestedPath === allowedRoot ||
        requestedPath.startsWith(allowedRoot + path.sep)
      );
    } catch {
      return false;
    }
  }

  if (activeDevOrigin && parsed.origin === activeDevOrigin) {
    return true;
  }

  if (
    !app.isPackaged &&
    activeDevOrigin &&
    (parsed.protocol === 'ws:' || parsed.protocol === 'wss:') &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
  ) {
    return true;
  }

  return false;
}

function configureSessionSecurity(activeDevOrigin) {
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });
  session.defaultSession.setPermissionCheckHandler(() => false);

  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    if (isLocalAllowedRequest(details.url, activeDevOrigin)) {
      callback({ cancel: false });
      return;
    }
    callback({ cancel: true });
  });
}

function createMainWindow(validatedDevUrl) {
  const activeDevOrigin = validatedDevUrl ? new URL(validatedDevUrl).origin : null;

  const mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: '#10100F',
    autoHideMenuBar: true,
    title: 'BiteGrind',
    icon: path.join(__dirname, '..', 'public', 'icons', 'icon-512.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  const distEntryPath = path.join(__dirname, '..', 'dist', 'index.html');
  const distEntryUrl = pathToFileURL(distEntryPath).toString();

  const isAllowedNavigationTarget = (targetUrl) => {
    try {
      const parsed = new URL(targetUrl);
      const isAllowedDev =
        Boolean(activeDevOrigin) && parsed.origin === activeDevOrigin && parsed.pathname === '/';
      const baseTargetUrl = parsed.href.split('#')[0].split('?')[0];
      const isDistEntry = parsed.protocol === 'file:' && baseTargetUrl === distEntryUrl;
      return isAllowedDev || isDistEntry;
    } catch {
      return false;
    }
  };

  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (!isAllowedNavigationTarget(targetUrl)) {
      event.preventDefault();
    }
  });

  mainWindow.webContents.on('will-redirect', (event, targetUrl) => {
    if (!isAllowedNavigationTarget(targetUrl)) {
      event.preventDefault();
    }
  });

  mainWindow.webContents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (ALLOWED_EXTERNAL_URLS.has(url)) {
      shell.openExternal(url).catch(() => undefined);
    }
    return { action: 'deny' };
  });

  if (validatedDevUrl) {
    mainWindow.loadURL(validatedDevUrl);
  } else {
    mainWindow.loadFile(distEntryPath);
  }

  return mainWindow;
}

app.whenReady().then(() => {
  const validatedDevUrl = getValidatedDevUrl();
  const activeDevOrigin = validatedDevUrl ? new URL(validatedDevUrl).origin : null;
  configureSessionSecurity(activeDevOrigin);
  createMainWindow(validatedDevUrl);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow(validatedDevUrl);
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
