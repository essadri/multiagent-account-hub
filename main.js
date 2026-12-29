const { app, BrowserWindow, ipcMain, session, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

// Official start pages. Login always happens on the platform's own page,
// inside that account's isolated session. This app never sees or stores passwords.
const PLATFORMS = {
  TikTok: 'https://www.tiktok.com/login',
  Instagram: 'https://www.instagram.com/accounts/login/',
  YouTube: 'https://www.youtube.com/',
  Facebook: 'https://www.facebook.com/login',
  X: 'https://x.com/login',
  Muse: 'https://muse.ai/',
  Custom: null,
};

let accounts = [];
let sectionsData = [];
let mainWindow = null;
const downloadSessions = new WeakSet();

const dataFile = () => path.join(app.getPath('userData'), 'accounts.json');
const sectionsFile = () => path.join(app.getPath('userData'), 'sections.json');

function defaultSections() {
  return ['TikTok', 'Facebook', 'Instagram', 'YouTube', 'Muse'].map((name) => ({
    name, url: PLATFORMS[name], visible: true, builtin: true,
  }));
}

function loadSections() {
  try {
    const parsed = JSON.parse(fs.readFileSync(sectionsFile(), 'utf8'));
    if (Array.isArray(parsed) && parsed.length) {
      sectionsData = parsed.filter((x) => x && x.name).map((x) => ({ ...x, url: x.url || '' }));
    }
  } catch { /* first run */ }
  if (!sectionsData.length) sectionsData = defaultSections();
  // Migrate: any account platform without a section gets one.
  for (const account of accounts) {
    if (!sectionsData.some((x) => x.name === account.platform)) {
      sectionsData.push({ name: account.platform, url: account.url, visible: true, builtin: false });
    }
  }
  saveSections();
}

function saveSections() {
  fs.mkdirSync(path.dirname(sectionsFile()), { recursive: true });
  fs.writeFileSync(sectionsFile(), JSON.stringify(sectionsData, null, 2));
}

function cleanSections(input) {
  const seen = new Set();
  const clean = [];
  for (const item of Array.isArray(input) ? input : []) {
    const name = cleanName(item?.name, '');
    const url = validUrl(item?.url) || ''; // link optional: parking sections need none
    if (!name || name === 'Limit reached' || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    clean.push({ name, url, visible: item.visible !== false, builtin: Boolean(item.builtin) });
  }
  return clean;
}

function defaultAccounts() {
  return Array.from({ length: 10 }, (_, i) => ({
    id: `tiktok-${i + 1}`,
    name: `TikTok ${i + 1}`,
    platform: 'TikTok',
    url: PLATFORMS.TikTok,
    email: '',
    limitUntil: null,
  }));
}

function loadAccounts() {
  try {
    const parsed = JSON.parse(fs.readFileSync(dataFile(), 'utf8'));
    if (Array.isArray(parsed)) {
      accounts = parsed.filter((a) => a && a.id && a.name && a.url);
      return;
    }
  } catch {
    // First run: create TikTok 1..10.
  }
  accounts = defaultAccounts();
  saveAccounts();
}

function saveAccounts() {
  fs.mkdirSync(path.dirname(dataFile()), { recursive: true });
  fs.writeFileSync(dataFile(), JSON.stringify(accounts, null, 2));
}

function validUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.toString();
  } catch {
    return null;
  }
}

function cleanName(value, fallback) {
  const name = String(value || '').trim().slice(0, 60);
  return name || fallback;
}

// Email is only a label the user writes to remember which account is which.
// It is never used to log in, and no password is ever stored.
function cleanEmail(value) {
  return String(value || '').trim().slice(0, 80);
}

function partitionFor(id) {
  return `persist:acct-${String(id).replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

function prepareSession(ses) {
  // Deny camera/mic/location/notifications by default. File upload still works
  // through the normal file picker; it does not need these permissions.
  ses.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  ses.setPermissionCheckHandler(() => false);

  if (!downloadSessions.has(ses)) {
    downloadSessions.add(ses);
    ses.on('will-download', (_event, item) => {
      const savePath = path.join(app.getPath('downloads'), item.getFilename());
      item.setSavePath(savePath);
      item.once('done', (_e, state) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('download:done', {
            state,
            filename: item.getFilename(),
            path: savePath,
          });
        }
      });
    });
  }
}

async function clearAccountSession(id) {
  const ses = session.fromPartition(partitionFor(id));
  prepareSession(ses);
  await ses.clearStorageData();
  await ses.clearCache();
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    title: 'Multiagent Account Hub',
    icon: path.join(__dirname, 'build', 'icon.png'),
    backgroundColor: '#0f1115',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: true,
    },
  });

  mainWindow.loadFile('index.html');
  mainWindow.on('closed', () => { mainWindow = null; });

  // The hub UI itself never navigates away or opens windows.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    const safe = validUrl(url);
    if (safe) shell.openExternal(safe);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) event.preventDefault();
  });

  // Lock down every embedded account page: no Node, no preload, no hub access.
  mainWindow.webContents.on('will-attach-webview', (_event, webPreferences) => {
    delete webPreferences.preload;
    webPreferences.nodeIntegration = false;
    webPreferences.contextIsolation = true;
    webPreferences.sandbox = true;
  });
}

// Login popups (Google / Facebook / Apple buttons) open in a small window that
// shares the SAME account session, so the login lands in the right account.
app.on('web-contents-created', (_event, contents) => {
  if (contents.getType() !== 'webview') return;
  prepareSession(contents.session);
  contents.setWindowOpenHandler(({ url }) => {
    const safe = validUrl(url);
    if (!safe) return { action: 'deny' };
    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        width: 520,
        height: 720,
        title: 'Login',
        webPreferences: {
          session: contents.session,
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
        },
      },
    };
  });
});

function websiteKey(url) {
  try {
    const host = new URL(String(url || '')).hostname.toLowerCase().replace(/^www\./, '');
    const known = {
      'tiktok.com': 'TikTok', 'instagram.com': 'Instagram', 'youtube.com': 'YouTube',
      'youtu.be': 'YouTube', 'facebook.com': 'Facebook', 'x.com': 'X',
      'twitter.com': 'X', 'muse.ai': 'Muse',
    };
    return known[host] || host;
  } catch { return ''; }
}

// Same email + same website is blocked in ALL sections (Muse in a parking
// section still blocks Muse in the Muse section). Same email on a different
// website is allowed (YouTube + Muse).
function assertEmailFree(url, email, exceptId) {
  const clean = cleanEmail(email).toLowerCase();
  if (!clean) return;
  const site = websiteKey(url);
  const clash = accounts.find((a) => a.id !== exceptId && websiteKey(a.url) === site
    && cleanEmail(a.email).toLowerCase() === clean);
  if (clash) {
    const where = clash.limitUntil && new Date(clash.limitUntil).getTime() > Date.now()
      ? 'Limit reached' : clash.platform;
    throw new Error(`Email already exists in ${where} section.`);
  }
}

ipcMain.handle('accounts:list', () => accounts);

ipcMain.handle('accounts:add', (_event, input) => {
  // Preset platforms use their official URL. Custom sections keep their
  // own name and the URL the user set for the section.
  const requested = cleanName(input?.platform, 'Custom');
  const isPreset = Object.prototype.hasOwnProperty.call(PLATFORMS, requested) && PLATFORMS[requested];
  const platform = requested;
  const url = isPreset && !input?.url ? PLATFORMS[requested] : validUrl(input?.url) || PLATFORMS[requested];
  if (!url) throw new Error('Choose a website for this account.');
  assertEmailFree(url, input?.email, null);
  const account = {
    id: `${platform.toLowerCase()}-${crypto.randomUUID()}`,
    name: cleanName(input?.name, `${platform} account`),
    platform,
    url,
    email: cleanEmail(input?.email),
    limitUntil: null,
  };
  accounts.push(account);
  saveAccounts();
  return accounts;
});


ipcMain.handle('accounts:bulk-add', (_event, input) => {
  const section = cleanName(input?.section, '');
  if (!section || section === 'Limit reached') throw new Error('Choose a section first.');
  const website = cleanName(input?.website, '');
  const url = PLATFORMS[website] || validUrl(input?.url);
  if (!url) throw new Error('Choose a website for these accounts.');
  const base = PLATFORMS[website] ? website : websiteKey(url);
  const lines = Array.isArray(input?.emails) ? input.emails : [];
  // Continue numbering after the highest existing "Base N" in ALL sections
  // (Muse section, region problem, Limit reached, parking...).
  let next = 1;
  const namePattern = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} (\\d+)$`, 'i');
  for (const a of accounts) {
    const match = String(a.name || '').trim().match(namePattern);
    if (match) next = Math.max(next, Number(match[1]) + 1);
  }
  const takenNames = new Set(accounts.map((a) => String(a.name || '').trim().toLowerCase()));
  let created = 0;
  let skipped = 0;
  for (const line of lines) {
    const email = cleanEmail(line);
    if (!email) continue;
    // Same email + same website anywhere = skip. Different website = allowed.
    const duplicate = accounts.some((a) => websiteKey(a.url) === websiteKey(url)
      && cleanEmail(a.email).toLowerCase() === email.toLowerCase());
    if (duplicate) { skipped += 1; continue; }
    while (takenNames.has(`${base} ${next}`.toLowerCase())) next += 1;
    const name = `${base} ${next}`;
    next += 1;
    takenNames.add(name.toLowerCase());
    accounts.push({
      id: `${section.toLowerCase()}-${crypto.randomUUID()}`,
      name,
      platform: section,
      url,
      email,
      limitUntil: null,
    });
    created += 1;
  }
  if (created) saveAccounts();
  return { accounts, created, skipped };
});

ipcMain.handle('accounts:rename', (_event, id, name, email) => {
  const account = accounts.find((a) => a.id === id);
  if (account) {
    assertEmailFree(account.url, email, id);
    account.name = cleanName(name, account.name);
    account.email = cleanEmail(email);
    saveAccounts();
  }
  return accounts;
});

ipcMain.handle('accounts:move', (_event, id, section) => {
  const account = accounts.find((a) => a.id === id);
  const target = cleanName(section, '');
  if (!account || !target || target === 'Limit reached') return accounts;
  account.platform = target; // page url + login session stay with the account
  account.limitUntil = null;
  account.limitStartedAt = null;
  account.limitDays = null;
  saveAccounts();
  return accounts;
});

ipcMain.handle('accounts:reorder', (_event, ids) => {
  const order = new Map((Array.isArray(ids) ? ids : []).map((id, i) => [id, i]));
  accounts.sort((a, b) => (order.get(a.id) ?? 9999) - (order.get(b.id) ?? 9999));
  saveAccounts();
  return accounts;
});

ipcMain.handle('accounts:logout', async (_event, id) => {
  if (accounts.some((a) => a.id === id)) await clearAccountSession(id);
  return accounts;
});

ipcMain.handle('accounts:remove', async (_event, id) => {
  accounts = accounts.filter((a) => a.id !== id);
  saveAccounts();
  await clearAccountSession(id);
  return accounts;
});


// "Hit limit": account rests in the Limit reached section until limitUntil,
// then returns to its own section automatically. Login/session untouched.
ipcMain.handle('accounts:set-limit', (_event, id, days) => {
  const account = accounts.find((a) => a.id === id);
  const cleanDays = Math.min(365, Math.max(1, Number(days) || 8));
  if (account) {
    account.limitStartedAt = new Date().toISOString();
    account.limitDays = cleanDays;
    account.limitUntil = new Date(Date.now() + cleanDays * 24 * 60 * 60 * 1000).toISOString();
    saveAccounts();
  }
  return accounts;
});

ipcMain.handle('accounts:clear-limit', (_event, id) => {
  const account = accounts.find((a) => a.id === id);
  if (account) {
    account.limitUntil = null;
    account.limitStartedAt = null;
    account.limitDays = null;
    saveAccounts();
  }
  return accounts;
});

// Clears finished rests. Renderer calls this on start and every minute,
// so an account returns even if the app was closed when its time finished.
ipcMain.handle('accounts:check-limits', () => {
  const now = Date.now();
  const returned = [];
  for (const account of accounts) {
    if (account.limitUntil && new Date(account.limitUntil).getTime() <= now) {
      account.limitUntil = null;
      account.limitStartedAt = null;
      account.limitDays = null;
      returned.push(account.name);
    }
  }
  if (returned.length) saveAccounts();
  return { accounts, returned };
});


ipcMain.handle('sections:list', () => sectionsData);

ipcMain.handle('sections:save', (_event, input) => {
  const clean = cleanSections(input);
  if (!clean.length) throw new Error('Keep at least one section.');
  if (!clean.some((x) => x.visible)) throw new Error('Show at least one section.');
  sectionsData = clean;
  saveSections();
  return sectionsData;
});

ipcMain.handle('sections:rename', (_event, oldName, newName) => {
  const clean = cleanName(newName, '');
  if (!clean || clean === 'Limit reached') throw new Error('Invalid section name.');
  if (sectionsData.some((x) => x.name !== oldName && x.name.toLowerCase() === clean.toLowerCase())) {
    throw new Error('A section with this name already exists.');
  }
  for (const section of sectionsData) if (section.name === oldName) section.name = clean;
  for (const account of accounts) if (account.platform === oldName) account.platform = clean;
  saveSections();
  saveAccounts();
  return { sections: sectionsData, accounts };
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null); // premium app: no default File/Edit menu bar
  loadAccounts();
  loadSections();
  createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
