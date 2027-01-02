import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  Notification,
  shell,
  type OpenDialogOptions,
} from "electron";
import electronUpdater, { type ProgressInfo } from "electron-updater";
import { randomUUID } from "node:crypto";
import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import icon from "../../build/icon.png?asset";
import type { AppCommand } from "../shared/contracts";
import { createAppHost } from "./appHost";
import { createCloseGuard } from "./closeGuard";
import { createDamageReader } from "./damageReader";
import { findSteamFolders } from "./gameFiles";
import { closeGame, createLauncher, evaluate, isGameRunning } from "./launcher";
import { readOwnedPictures, type ImportOutcome } from "./ownedImporter";

const { autoUpdater } = electronUpdater;

const createWindow = (): BrowserWindow => {
  const window = new BrowserWindow({
    width: 1120,
    height: 780,
    minWidth: 900,
    minHeight: 520,
    // Without it the taskbar thumbnail shows Electron's icon under `npm run dev`
    icon,
    backgroundColor: "#0e3b2c",
    // The window draws its own title bar
    frame: false,
    show: false,
    webPreferences: {
      preload: path.join(import.meta.dirname, "../preload/index.cjs"),
      sandbox: true,
    },
  });
  window.once("ready-to-show", () => window.show());

  // The window shows this app only: no pop-ups and no other pages
  // The links of the Ko-fi widget open in the player's browser; no other new window
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://ko-fi.com/")) void shell.openExternal(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  return window;
};

const start = async (): Promise<void> => {
  await app.whenReady();
  if (app.isPackaged) Menu.setApplicationMenu(null);
  // Windows shows no notification without it: NSIS, unlike Squirrel, does not set it.
  // Not in development: Electron writes a Start menu shortcut for the id, and Windows would then
  // show Electron's icon on the taskbar, for the installed app too
  if (app.isPackaged) app.setAppUserModelId("com.deggesim.r3e-career");
  const window = createWindow();

  // Set by the automated test only: it must not read the player's results or start the game
  const testResults = app.isPackaged
    ? undefined
    : process.env.R3E_CAREER_RESULTS;
  const resultsFolder =
    testResults ??
    path.join(
      // Follows a Documents folder moved to OneDrive, unlike the home folder
      app.getPath("documents"),
      "My Games",
      "SimBin",
      "RaceRoom Racing Experience",
      "UserData",
      "Log",
      "Results",
    );
  const choose = async (options: OpenDialogOptions) =>
    (await dialog.showOpenDialog(window, options)).filePaths[0];

  const launcher = createLauncher(findSteamFolders);
  let updating = false;
  const host = createAppHost({
    userDataFolder: app.getPath("userData"),
    resultsFolder,
    aiAdaptationFile: path.join(
      resultsFolder,
      "..",
      "..",
      "Player1",
      "aiadaptation.xml",
    ),
    findSteamFolders,
    preferredLanguages: app.getPreferredSystemLanguages(),
    chooseFolder: (title) => choose({ title, properties: ["openDirectory"] }),
    chooseResultFile: (title, filterName) =>
      choose({
        title,
        defaultPath: resultsFolder,
        filters: [{ name: filterName, extensions: ["txt", "json"] }],
        properties: ["openFile"],
      }),
    chooseCareersFile: (title, filterName) =>
      choose({
        title,
        defaultPath: app.getPath("documents"),
        filters: [{ name: filterName, extensions: ["json"] }],
        properties: ["openFile"],
      }),
    chooseExportFile: async (title, filterName) =>
      (
        await dialog.showSaveDialog(window, {
          title,
          defaultPath: path.join(app.getPath("documents"), "r3e-careers.json"),
          filters: [{ name: filterName, extensions: ["json"] }],
        })
      ).filePath || undefined,
    trashFolder: (folder) =>
      testResults ? rm(folder, { recursive: true }) : shell.trashItem(folder),
    launch: async (address, isWanted) =>
      testResults ? "guided" : launcher.launchRace(address, isWanted),
    readOwnedPictures: async (isWanted) => {
      if (!testResults)
        return readOwnedPictures(
          {
            open: launcher.openMenu,
            evaluate,
            sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
            minimize: launcher.hideGame,
          },
          isWanted,
        );
      // The automated test writes what the menu would give
      const file = process.env.R3E_CAREER_OWNED;
      return file
        ? (JSON.parse(await readFile(file, "utf8")) as ImportOutcome)
        : { failure: "no-menu" };
    },
    createDamageReader: (layoutId) =>
      testResults
        ? { start: () => {}, stop: () => {}, damage: () => undefined }
        : createDamageReader({
            layoutId,
            onError: (error) => console.warn("Damage reader:", error.message),
          }),
    installUpdate: async (onProgress) => {
      const forward = ({ percent }: ProgressInfo) => onProgress(percent);
      autoUpdater.on("download-progress", forward);
      try {
        await autoUpdater.downloadUpdate();
      } finally {
        autoUpdater.removeListener("download-progress", forward);
      }
      // The installer waits for the app to leave: no question then
      updating = true;
      autoUpdater.quitAndInstall();
    },
    // It never takes the focus: the player may still be in the game
    notify: (title, body) => new Notification({ title, body }).show(),
    onState: (state) => {
      if (!window.isDestroyed()) window.webContents.send("app:state", state);
    },
    now: Date.now,
    newSeed: randomUUID,
    watchIntervalMs: testResults ? 200 : undefined,
  });
  ipcMain.handle("app:getState", () => host.getState());
  ipcMain.handle("app:getCatalog", () => host.getCatalog());
  ipcMain.handle("app:command", (_event, command: AppCommand) =>
    host.handle(command),
  );

  ipcMain.on("window:minimize", () => window.minimize());
  ipcMain.on("window:toggle-maximize", () => {
    if (window.isMaximized()) window.unmaximize();
    else window.maximize();
  });
  ipcMain.on("window:close", () => window.close());

  const guardClose = createCloseGuard({
    isGameRunning,
    closeGame,
    close: () => window.destroy(),
    ask: async () => {
      const texts = host.closeTexts();
      if (window.isMinimized()) window.restore();
      const choices = ["app", "both", "cancel"] as const;
      const { response } = await dialog.showMessageBox(window, {
        type: "question",
        message: texts.message,
        buttons: choices.map((choice) => texts[choice]),
        cancelId: 2,
        noLink: true,
      });
      return choices[response]!;
    },
  });
  window.on("close", (event) => {
    // The automated test never looks for the game
    if (testResults || updating) return;
    event.preventDefault();
    void guardClose();
  });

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

  // The player decides: nothing is downloaded before
  autoUpdater.autoDownload = false;
  if (app.isPackaged) {
    try {
      const found = await autoUpdater.checkForUpdates();
      if (found?.isUpdateAvailable)
        await host.offerUpdate(found.updateInfo.version);
    } catch (error) {
      console.warn("Update check failed:", error);
    }
  }
};

app.on("window-all-closed", () => app.quit());

// Two running copies could overwrite each other's save
if (app.requestSingleInstanceLock()) void start();
else app.quit();
