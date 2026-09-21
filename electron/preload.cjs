const { contextBridge, ipcRenderer } = require('electron');

// 렌더러에는 "현재 창 닫기" 하나만 노출한다. 임의 채널/명령 실행 API는 노출하지 않는다.
contextBridge.exposeInMainWorld('kioskApp', {
  close: () => ipcRenderer.send('kiosk-app:close-window'),
});
