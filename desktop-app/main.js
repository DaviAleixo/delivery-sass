const { app, BrowserWindow, Tray, Menu, nativeImage, shell, protocol, net } = require("electron");
const { autoUpdater } = require("electron-updater");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const { pathToFileURL } = require("url");

const DEFAULT_APP_URL = "https://pedemuleke.com/login";
let mainWindow = null;
let tray = null;
let spoolerProcess = null;
let isQuitting = false;

function resolveAppUrl() {
  const argUrl = process.argv.find((a) => a.startsWith("--url="));
  if (argUrl) return argUrl.replace("--url=", "").trim();
  return process.env.PEDEMULEKE_APP_URL || DEFAULT_APP_URL;
}

function resolveResourcePath(...parts) {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, ...parts);
  }
  return path.join(__dirname, ...parts);
}

function resolveSpoolerEntry() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "spooler", "server.js");
  }
  return path.join(__dirname, "..", "desktop-spooler", "server.js");
}

function resolveIconPath() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "icon.png");
  }
  return path.join(__dirname, "..", "public", "imgs", "mascote.png");
}

function resolveWebDistDir() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "web-dist");
  }
  return path.join(__dirname, "..", "dist");
}

function setupOfflineWebFallback() {
  const webDistDir = resolveWebDistDir();
  if (!fs.existsSync(webDistDir)) return;

  protocol.handle("https", async (request) => {
    try {
      return await net.fetch(request, { bypassCustomProtocolHandlers: true });
    } catch (err) {
      try {
        const urlObj = new URL(request.url);
        if (urlObj.hostname === "pedemuleke.com" || urlObj.hostname.endsWith(".pedemuleke.com")) {
          let reqPath = decodeURIComponent(urlObj.pathname || "/");
          if (reqPath === "/" || !path.extname(reqPath)) {
            reqPath = "/index.html";
          }
          const safeRel = path.normalize(reqPath).replace(/^(\.\.[\/\\])+/, "").replace(/^[\/\\]+/, "");
          let filePath = path.join(webDistDir, safeRel);
          if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
            filePath = path.join(webDistDir, "index.html");
          }
          return await net.fetch(pathToFileURL(filePath).toString());
        }
      } catch {}
      throw err;
    }
  });
}

function startSpooler() {
  if (spoolerProcess) return;
  const entry = resolveSpoolerEntry();
  if (!fs.existsSync(entry)) {
    console.warn("[desktop-app] Spooler não encontrado em:", entry);
    return;
  }

  const userDataDir = app.getPath("userData");
  const configFile = path.join(userDataDir, "spooler-config.json");
  const hubFile = path.join(userDataDir, "spooler-local-hub.json");
  const sqliteFile = path.join(userDataDir, "pedemuleke.sqlite");

  spoolerProcess = spawn(process.execPath, [entry], {
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      PORT: process.env.SPOOLER_PORT || "9100",
      SPOOLER_CONFIG_FILE: configFile,
      SPOOLER_HUB_FILE: hubFile,
      SPOOLER_SQLITE_FILE: sqliteFile,
    },
    stdio: "ignore",
    windowsHide: true,
  });

  spoolerProcess.on("exit", () => {
    spoolerProcess = null;
    if (!isQuitting) {
      setTimeout(startSpooler, 3000);
    }
  });
}

function stopSpooler() {
  if (spoolerProcess) {
    try {
      spoolerProcess.kill();
    } catch {}
    spoolerProcess = null;
  }
}

function createWindow() {
  const iconPath = resolveIconPath();
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 820,
    minWidth: 1024,
    minHeight: 680,
    title: "PedeMuleke",
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    backgroundColor: "#F7F9F8",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadURL(resolveAppUrl());

  mainWindow.webContents.on("did-fail-load", (_event, errorCode, _errorDesc, validatedURL) => {
    // Se falhar apenas por estar offline no primeiro acesso (antes do cache offline), mostra tela amigável
    if (errorCode === -106 || errorCode === -105) {
      const targetUrl = JSON.stringify(validatedURL || resolveAppUrl());
      mainWindow.loadURL(
        "data:text/html;charset=utf-8," +
          encodeURIComponent(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>PedeMuleke</title><style>body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#001222;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center;padding:24px}h2{margin:0 0 8px}p{color:#94a3b8;max-width:420px;line-height:1.5;margin:0 0 20px}button{background:#00d16a;color:#001222;border:0;padding:12px 22px;border-radius:8px;font-weight:700;cursor:pointer;font-size:14px}</style></head><body><div><h2>Sem conexão no primeiro acesso</h2><p>Conecte-se à internet na primeira vez para carregar os dados da sua loja. Depois disso, o PDV e as Mesas funcionam normalmente mesmo offline.</p><button onclick="location.href=${targetUrl}">Tentar novamente</button></div></body></html>`)
      );
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http://") || url.startsWith("https://")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  mainWindow.on("close", (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  const iconPath = resolveIconPath();
  const icon = fs.existsSync(iconPath)
    ? nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })
    : nativeImage.createEmpty();

  tray = new Tray(icon);
  tray.setToolTip("PedeMuleke — Painel & Impressora");

  const contextMenu = Menu.buildFromTemplate([
    {
      label: "Abrir PedeMuleke",
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    {
      label: "Reiniciar Impressora Local",
      click: () => {
        stopSpooler();
        startSpooler();
      },
    },
    { type: "separator" },
    {
      label: "Sair",
      click: () => {
        isQuitting = true;
        stopSpooler();
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on("double-click", () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (!mainWindow.isVisible()) mainWindow.show();
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    setupOfflineWebFallback();
    startSpooler();
    createWindow();
    createTray();

    if (app.isPackaged) {
      try {
        autoUpdater.autoDownload = true;
        autoUpdater.autoInstallOnAppQuit = true;
        autoUpdater.checkForUpdatesAndNotify().catch(() => {});
      } catch {}
    }
  });

  app.on("before-quit", () => {
    isQuitting = true;
    stopSpooler();
  });
}
