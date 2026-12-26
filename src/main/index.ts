import { app, BrowserWindow, dialog, ipcMain, Menu } from "electron";
import electronUpdater from "electron-updater";
import path from "node:path";
import type { AppCommand } from "../shared/contracts";
import { texts } from "../shared/texts";
import { createAppHost } from "./appHost";
import { findSteamFolders } from "./gameFiles";

const createWindow = (): BrowserWindow => {
  const window = new BrowserWindow({
    width: 1120,
    height: 780,
    minWidth: 720,
    minHeight: 520,
    backgroundColor: "#0e3b2c",
    show: false,
    webPreferences: {
      preload: path.join(import.meta.dirname, "../preload/index.cjs"),
      sandbox: true,
    },
  });
  window.once("ready-to-show", () => window.show());

  // The window shows this app only: no pop-ups and no other pages
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  return window;
};

const start = async (): Promise<void> => {
  await app.whenReady();
  if (app.isPackaged) Menu.setApplicationMenu(null);
  const window = createWindow();

  const host = createAppHost({
    settingsFile: path.join(app.getPath("userData"), "settings.json"),
    findSteamFolders,
    chooseFolder: async () => {
      const { filePaths } = await dialog.showOpenDialog(window, {
        title: texts.locate,
        properties: ["openDirectory"],
      });
      return filePaths[0];
    },
    onState: (state) => {
      if (!window.isDestroyed()) window.webContents.send("app:state", state);
    },
  });
  ipcMain.handle("app:getState", () => host.getState());
  ipcMain.handle("app:command", (_event, command: AppCommand) =>
    host.handle(command),
  );

  app.on("second-instance", () => {
    if (window.isMinimized()) window.restore();
    window.focus();
  });

  if (process.env.ELECTRON_RENDERER_URL)
    await window.loadURL(process.env.ELECTRON_RENDERER_URL);
  else
    await window.loadFile(
      path.join(import.meta.dirname, "../renderer/index.html"),
    );

  // Downloads in the background and installs when the app is closed
  if (app.isPackaged) {
    await electronUpdater.autoUpdater
      .checkForUpdatesAndNotify()
      .catch((error: unknown) => {
        console.warn("Update check failed:", error);
      });
  }
};

app.on("window-all-closed", () => app.quit());

// Two running copies could overwrite each other's save
if (app.requestSingleInstanceLock()) void start();
else app.quit();
