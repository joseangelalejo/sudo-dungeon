// Expone al juego solo el archivo de partidas. El juego lo recoge en window.sdDesktop (src/ui/desktop-bridge.ts).
const { contextBridge, ipcRenderer } = require('electron');

const files = ipcRenderer.sendSync('sd:files');
contextBridge.exposeInMainWorld('sdDesktop', {
  files,
  write: (key, value) => ipcRenderer.send('sd:write', key, value),
  unlock: id => ipcRenderer.send('sd:unlock', id),
});
