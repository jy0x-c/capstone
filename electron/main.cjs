const { app, BrowserWindow, Menu, ipcMain, net, protocol } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { secure: true, standard: true, supportFetchAPI: true, stream: true } }
]);

// 시연 중 아이콘을 두 번 눌러도 창이 하나만 뜨게 한다. 두 번째 실행은 기존 창을 앞으로 가져온다.
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

/**
 * 담당자용 키보드 종료: Ctrl+Shift+Q (확인창 없이 바로 종료).
 * - 화면의 '프로그램 종료' 버튼과 확인창은 그대로 둔다(이용자용).
 * - 한글 입력 상태에서도 동작하도록 글자(key) 대신 물리 키 위치(code)로 판단한다.
 * - Windows 기본 Alt+F4 도 그대로 동작한다.
 */
function isStaffQuitShortcut(input) {
  return input.type === 'keyDown' && input.control && input.shift && !input.alt && input.code === 'KeyQ';
}

function createWindow() {
  const win = new BrowserWindow({
    // 해상도·방향은 Windows 디스플레이 설정을 그대로 따른다(전체 화면으로 현재 화면을 채울 뿐 설정은 바꾸지 않음).
    width: 1080,
    height: 1920,
    fullscreen: true,
    autoHideMenuBar: true,
    backgroundColor: '#ffffff',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  win.once('ready-to-show', () => win.show());

  win.webContents.on('before-input-event', (event, input) => {
    if (isStaffQuitShortcut(input)) {
      event.preventDefault();
      app.quit();
    }
  });

  // 키오스크 화면 밖(새 창·외부 사이트)으로 나가지 않게 막는다.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => {
    const allowed = app.isPackaged ? 'app://localhost' : 'http://localhost:5173';
    if (!url.startsWith(allowed)) event.preventDefault();
  });

  const isDev = !app.isPackaged;
  if (isDev) {
    win.loadURL('http://localhost:5173');
  } else {
    win.loadURL('app://localhost/');
  }
  return win;
}

// 프로그램 종료: 요청을 보낸 창(BrowserWindow) 하나만 닫는다. OS 종료·다른 프로세스와 무관.
ipcMain.on('kiosk-app:close-window', (event) => {
  if (event.senderFrame !== event.sender.mainFrame) return;
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win && !win.isDestroyed()) win.close();
});

app.on('second-instance', () => {
  const [win] = BrowserWindow.getAllWindows();
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});

app.whenReady().then(() => {
  if (!gotSingleInstanceLock) return;
  // 기본 메뉴(파일·편집·보기…)와 그 단축키(새로고침·확대 등)를 없앤다. Alt 키로 메뉴가 튀어나오지 않는다.
  Menu.setApplicationMenu(null);

  const distPath = path.join(__dirname, '../dist');
  const indexPath = path.join(distPath, 'index.html');

  protocol.handle('app', (request) => {
    // 설치 경로에 한글·공백이 있어도 되도록 경로를 풀고(file URL로 다시 인코딩), dist 밖은 열지 않는다.
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url).pathname);
    } catch {
      pathname = '/';
    }
    let filePath = path.join(distPath, pathname);
    if (!filePath.startsWith(distPath + path.sep) ||
        !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = indexPath;
    }

    return net.fetch(pathToFileURL(filePath).toString());
  });

  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
