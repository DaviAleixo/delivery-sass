const { app, BrowserWindow, Tray, Menu, nativeImage, shell } = require("electron");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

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
  return path.join(__dirname, "..", "public", "icons", "icon-512x512.png");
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

  spoolerProcess = spawn(process.execPath, [entry], {
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      PORT: process.env.SPOOLER_PORT || "9100",
      SPOOLER_CONFIG_FILE: configFile,
      SPOOLER_HUB_FILE: hubFile,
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
    startSpooler();
    createWindow();
    createTray();
  });

  app.on("before-quit", () => {
    isQuitting = true;
    stopSpooler();
  });
}
