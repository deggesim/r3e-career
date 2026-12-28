import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";
import type { AppBridge, AppState } from "../shared/contracts";

const bridge: AppBridge = {
  getState: () => ipcRenderer.invoke("app:getState"),
  getCatalog: () => ipcRenderer.invoke("app:getCatalog"),
  send: (command) => ipcRenderer.invoke("app:command", command),
  onState: (listener) => {
    const forward = (_event: IpcRendererEvent, state: AppState) =>
      listener(state);
    ipcRenderer.on("app:state", forward);
    return () => ipcRenderer.removeListener("app:state", forward);
  },
  minimizeWindow: () => ipcRenderer.send("window:minimize"),
  toggleMaximizeWindow: () => ipcRenderer.send("window:toggle-maximize"),
  closeWindow: () => ipcRenderer.send("window:close"),
};

contextBridge.exposeInMainWorld("app", bridge);
