const { app, BrowserWindow, globalShortcut, desktopCapturer, ipcMain, screen, dialog, shell, Tray, Menu, Notification, nativeImage, net } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { execFile } = require('child_process');
// обновления: репозиторий GitHub вида 'имя/together' (пусто = ещё не настроено)
const UPDATE_REPO = 'gyro1503/together';
const UPDATE_BASE = UPDATE_REPO && `https://raw.githubusercontent.com/${UPDATE_REPO}/main/`;
const VERSION = require('./package.json').version;
const FILES = ['index.html', 'main.js', 'preload.js', 'package.json', 'sounds.js'];

async function download(name) {
  const r = await net.fetch(UPDATE_BASE + name, { cache: 'no-store' });
  if (!r.ok) throw new Error(name + ': ' + r.status);
  return Buffer.from(await r.arrayBuffer());
}

const newer = (a, b) => a.localeCompare(b, undefined, { numeric: true }) > 0;

async function update() {
  if (!UPDATE_BASE) return 'Обновления ещё не настроены.';
  const info = JSON.parse(await download('version.json'));
  if (!/^\d+\.\d+\.\d+$/.test(info.version)) throw new Error('version');
  if (!newer(info.version, VERSION)) return 'У тебя последняя версия.';
  const { response } = await dialog.showMessageBox(win, {
    message: `Есть версия ${info.version}. Обновить сейчас?`, detail: String(info.notes || '').slice(0, 500),
    buttons: ['Обновить', 'Позже'], cancelId: 1
  });
  if (response !== 0) return `Доступна версия ${info.version}.`;
  // сначала скачать и проверить всё, и только потом заменять
  const files = [];
  for (const name of FILES) {
    const data = await download(name);
    if (crypto.createHash('sha256').update(data).digest('hex') !== info.files[name]) throw new Error('hash ' + name);
    files.push([path.join(__dirname, name), data]);
  }
  for (const [file, data] of files) fs.writeFileSync(file + '.new', data);
  for (const [file] of files) fs.renameSync(file + '.new', file);
  app.relaunch(); app.quit();
  return 'Обновлено, перезапускаюсь…';
}

let shared = null, pointer = null, pointerHide, shaking = false;
let chosen = null, win, tray, note, mini = false, normal, quitting = false;
const ICON = 'data:image/png;base64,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';

function show() {
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
}

function notify(title, body) {
  if (process.platform === 'win32') return tray.displayBalloon({ title, content: body, iconType: 'info' });
  note = new Notification({ title, body });
  note.on('click', show); note.show();
}

function toggleMini() {
  mini = !mini;
  if (mini) {
    normal = win.getBounds();
    const a = screen.getDisplayMatching(normal).workArea;
    win.setMinimumSize(200, 120);
    win.setBounds({ x: a.x + a.width - 340, y: a.y + 20, width: 320, height: 200 });
    win.setAlwaysOnTop(true, 'screen-saver');
  } else {
    win.setAlwaysOnTop(false);
    win.setBounds(normal);
  }
  win.webContents.executeJavaScript(`document.body.classList.toggle('mini', ${mini})`);
}

const click = id => win.webContents.executeJavaScript(`document.getElementById('${id}').click()`, true);

if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(() => {
  win = new BrowserWindow({
    width: 1040, height: 760, minWidth: 560, minHeight: 480, backgroundColor: '#0b0612', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false }
  });
  win.removeMenu();
  // демонстрация экрана: отдаём главный монитор, только после нажатия кнопки
  win.webContents.session.setDisplayMediaRequestHandler(async (request, callback) => {
    try {
      const sources = await desktopCapturer.getSources({ types: ['screen', 'window'] });
      const main = String(screen.getPrimaryDisplay().id);
      const video = sources.find(x => x.id === chosen) || sources.find(x => x.display_id === main) || sources[0];
      chosen = null;
      // указка работает, когда показывают весь экран: запоминаем, какой именно
      shared = video && video.id.startsWith('screen:') ? screen.getAllDisplays().find(d => String(d.id) === video.display_id) || screen.getPrimaryDisplay() : null;
      // звук компьютера: только Windows и только если его запросили
      callback(request.audioRequested && process.platform === 'win32' ? { video, audio: 'loopback' } : { video });
    } catch (e) { callback({}); }
  });
  ipcMain.on('lang', (e, lang) => {
    const t = lang === 'uk' ? ['Відкрити TOGETHER', 'Вийти'] : lang === 'en' ? ['Open TOGETHER', 'Quit'] : ['Открыть TOGETHER', 'Выйти'];
    tray.setContextMenu(Menu.buildFromTemplate([{ label: t[0], click: show }, { label: t[1], click: () => app.quit() }]));
  });
  ipcMain.handle('sources', async () => {
    const list = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 320, height: 180 } });
    return list.filter(x => !x.thumbnail.isEmpty()).map(x => ({ id: x.id, name: x.name, thumb: x.thumbnail.toDataURL() }));
  });
  ipcMain.handle('pick-source', (e, id) => { chosen = String(id); });
  // YouTube не играет без адреса страницы, а у файла на диске его нет
  win.webContents.session.webRequest.onBeforeSendHeaders({ urls: ['https://www.youtube-nocookie.com/*'] }, (details, done) => {
    done({ requestHeaders: { ...details.requestHeaders, Referer: 'https://gyro1503.github.io/together-site/' } });
  });
  // в маленьком окне крестик не закрывает программу, а возвращает большое
  // крестик прячет программу к часам, выход: значок у часов → «Выйти»
  win.on('close', e => {
    if (quitting) return;
    e.preventDefault();
    if (mini) return toggleMini();
    click('end'); // спрятанная программа не должна держать камеру включённой
    win.hide();
  });
  tray = new Tray(nativeImage.createFromDataURL(ICON));
  tray.setToolTip('TOGETHER');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Открыть TOGETHER', click: show },
    { label: 'Выйти', click: () => app.quit() }
  ]));
  tray.on('click', show);
  tray.on('balloon-click', show);
  ipcMain.on('notify', (e, kind, text) => {
    // не мешаем, если окно и так перед глазами
    if (win.isVisible() && (win.isFocused() || (mini && kind === 'chat'))) return;
    notify('TOGETHER', String(text).slice(0, 200));
  });
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https:')) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadFile('index.html');
  ipcMain.on('overlay', toggleMini);
  // копия кода, друзей и настроек на этом же компьютере: новая версия на Tauri заберёт их при первом запуске
  ipcMain.on('transfer', (e, data) => {
    if (typeof data === 'string' && data.length < 8e6) fs.writeFile(path.join(app.getPath('appData'), 'TOGETHER-transfer.json'), data, () => {});
  });
  ipcMain.handle('version', () => VERSION);
  ipcMain.handle('update', update);
  // клавиши назначаются в настройках, окно присылает список целиком
  ipcMain.handle('keys', (e, map) => {
    globalShortcut.unregisterAll();
    const failed = [];
    for (const [action, key] of Object.entries(map || {}).slice(0, 100)) {
      let run;
      if (action === 'pip') run = toggleMini;
      else if (['mic', 'cam', 'screen', 'end', 'miss'].includes(action)) run = () => click(action);
      else if (/^snd:[a-z0-9]{6,30}$/.test(action)) run = () => win.webContents.executeJavaScript(`window.playBound('${action.slice(4)}')`, true);
      else continue;
      try { if (!globalShortcut.register(String(key), run)) failed.push(String(key)); }
      catch (err) { failed.push(String(key)); }
    }
    return failed;
  });
  ipcMain.on('point', (e, x, y) => {
    if (!shared || !(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return;
    if (!pointer || pointer.isDestroyed()) {
      pointer = new BrowserWindow({ width: 80, height: 80, show: false, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, hasShadow: false });
      pointer.setIgnoreMouseEvents(true);
      pointer.setAlwaysOnTop(true, 'screen-saver');
      pointer.loadURL('data:text/html,' + encodeURIComponent('<style>body{margin:0;overflow:hidden}div{position:absolute;left:14px;top:14px;width:42px;height:42px;border-radius:50%;border:5px solid #ffd166;box-shadow:0 0 14px #ff2fa0;animation:r .5s ease-out infinite}@keyframes r{from{transform:scale(1.4);opacity:.3}to{transform:scale(.6);opacity:1}}</style><div></div>'));
    }
    const b = shared.bounds;
    pointer.setBounds({ x: Math.round(b.x + x * b.width - 40), y: Math.round(b.y + y * b.height - 40), width: 80, height: 80 });
    pointer.showInactive();
    clearTimeout(pointerHide);
    pointerHide = setTimeout(() => { if (!pointer.isDestroyed()) pointer.hide(); }, 1800);
  });
  // список говорящих поверх игры: окно не берёт ни мышь, ни фокус
  let talkers = null, talkersHide;
  ipcMain.on('talkers', (e, names) => {
    const list = Array.isArray(names) ? names.slice(0, 3).map(n => String(n).slice(0, 20)) : [];
    clearTimeout(talkersHide);
    const hide = () => { if (talkers && !talkers.isDestroyed()) talkers.hide(); };
    if (!list.length || win.isFocused()) return hide();
    if (!talkers || talkers.isDestroyed()) {
      talkers = new BrowserWindow({ width: 240, height: 130, show: false, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, hasShadow: false });
      talkers.setIgnoreMouseEvents(true);
      talkers.setAlwaysOnTop(true, 'screen-saver');
      talkers.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent('<meta charset="utf-8"><style>body{margin:0;overflow:hidden;font:600 14px Segoe UI,sans-serif;color:#fff}div{display:table;margin:0 0 6px;padding:5px 12px;border-radius:20px;background:rgba(20,8,35,.8);border:2px solid #4ade80}</style><body></body>'));
      talkers.webContents.once('did-finish-load', () => talkers.webContents.executeJavaScript(talkers.fill || ''));
    }
    talkers.fill = 'document.body.replaceChildren(...' + JSON.stringify(list) + '.map(n=>{const d=document.createElement("div");d.textContent="🎙️ "+n;return d}))';
    if (!talkers.webContents.isLoading()) talkers.webContents.executeJavaScript(talkers.fill);
    const area = screen.getPrimaryDisplay().workArea;
    talkers.setBounds({ x: area.x + 12, y: area.y + 12, width: 240, height: 130 });
    talkers.showInactive();
    talkersHide = setTimeout(hide, 1500);
  });
  ipcMain.on('shake', () => {
    if (shaking) return;
    if (!win.isVisible()) win.showInactive(); // не отбираем фокус у игры
    win.flashFrame(true);
    if (win.isMinimized()) return;
    shaking = true;
    const b = win.getBounds();
    let i = 0;
    const timer = setInterval(() => {
      win.setPosition(b.x + (i % 2 ? -14 : 14), b.y);
      if (++i < 14) return;
      clearInterval(timer); win.setBounds(b); win.flashFrame(false); shaking = false;
    }, 40);
  });
  // имена запущенных программ нужны, чтобы узнать игру; никуда, кроме окна, они не уходят
  const run = (file, args) => new Promise(done => {
    if (process.platform !== 'win32') return done('');
    execFile(file, args, { windowsHide: true, maxBuffer: 4e6, timeout: 10000 }, (err, out) => done(err ? '' : String(out)));
  });
  ipcMain.handle('processes', async () => [...new Set((await run('tasklist', ['/fo', 'csv', '/nh'])).split(/\r?\n/).map(line => (line.match(/^"([^"]+)"/) || [])[1]).filter(Boolean))]);
  ipcMain.handle('windows', async () => (await run('powershell', ['-NoProfile', '-Command',
    '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-Process | Where-Object { $_.MainWindowTitle } | ForEach-Object { $_.ProcessName + [char]9 + $_.MainWindowTitle }']))
    .split(/\r?\n/).map(line => line.split('\t')).filter(x => x[1]).map(([name, title]) => ({ exe: name + '.exe', title })));
  app.on('second-instance', show);
});
app.on('before-quit', () => { quitting = true; });
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
