const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  list: () => ipcRenderer.invoke('accounts:list'),
  add: (account) => ipcRenderer.invoke('accounts:add', account),
  bulkAdd: (input) => ipcRenderer.invoke('accounts:bulk-add', input),
  rename: (id, name, email) => ipcRenderer.invoke('accounts:rename', id, name, email),
  move: (id, section) => ipcRenderer.invoke('accounts:move', id, section),
  reorderAccounts: (ids) => ipcRenderer.invoke('accounts:reorder', ids),
  remove: (id) => ipcRenderer.invoke('accounts:remove', id),
  logout: (id) => ipcRenderer.invoke('accounts:logout', id),
  setLimit: (id, days) => ipcRenderer.invoke('accounts:set-limit', id, days),
  clearLimit: (id) => ipcRenderer.invoke('accounts:clear-limit', id),
  checkLimits: () => ipcRenderer.invoke('accounts:check-limits'),
  sectionsList: () => ipcRenderer.invoke('sections:list'),
  sectionsSave: (sections) => ipcRenderer.invoke('sections:save', sections),
  sectionsRename: (oldName, newName) => ipcRenderer.invoke('sections:rename', oldName, newName),
  onDownload: (callback) => ipcRenderer.on('download:done', (_event, info) => callback(info)),
});
