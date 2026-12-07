const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld(
  'bitegrindDesktop',
  Object.freeze({
    platform: 'electron',
    versions: Object.freeze({
      electron: process.versions.electron || '',
      chrome: process.versions.chrome || '',
    }),
  })
);
