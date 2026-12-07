// Blackout Protocol – New Era: egyjátékos modpack.
//
// Ugyanaz a mechanika, mint a szerver kollekciónál (feliratkozás a Steam
// Workshop kollekcióra, várakozás a letöltésre), plusz a modpack szerzőjének
// config csomagja: a launcherhez mellékelt `assets/blackout` mappa a
// BLACKOUT PROTOCOL v4 csomag, benne az `install-map.json` fájllal. A
// telepítés ezt a térképet követi (forrás → cél, felülírási mód):
//
//   * presets (mod preset, trait presetek, sandbox preset) EGYESÍTVE kerülnek
//     be: a játékos saját presetjei soha nem tűnnek el, a miénk melléjük
//     kerül (a "Blackout REWORK" mod preset sora, a NeoiUltimate trait preset,
//     a Neoi-Suggested sandbox preset); a régi "Blackout Protocol" presetsort
//     töröljük (mentés készül róla), hogy csak egy pakk-preset maradjon,
//   * a mod lista (mods/default.txt) a pakk 624 modos sorrendjére áll – így a
//     játékba belépve azonnal a pakk modjai aktívak,
//   * a billentyűk (keysB42.ini), a Knox Inventory beállításai
//     (Lua/knox_settings.txt) és a 1300 tételes Neoi-suggested preset
//     (Lua/knox_presets) a pakk szerintiek: a preset-indexbe első, aktív
//     sorként kerül be, a játékos többi presetje megmarad,
//   * a ZombieBuddy jóváhagyások (.zombie_buddy/mod_approvals.json) és a
//     játék indítója (ProjectZomboid64.bat/.json) felülíródnak (mentés készül
//     róluk),
//   * helyi mod nincs a csomagban: a PZOPatchPhobosZReVaccinStub is workshopról
//     jön (3850065537), mert a helyi másolat duplikált mod ID-t okozna.
//
// A bemásolás minden egyjátékos indítás előtt lefut, a felülírt fájlokról
// mentés készül (%USERPROFILE%\Zomboid\eotl-backup-*).

const fs = require('fs');
const os = require('os');
const path = require('path');

const launch = require('./launch');
const modlist = require('./modlist');
const mods = require('./mods');
const paths = require('./paths');
const setup = require('./setup');
const workshop = require('./workshop');

const COLLECTION_ID = '3814595736';
const NAME = 'Blackout Protocol – New Era';
const WORKSHOP_URL = `https://steamcommunity.com/sharedfiles/filedetails/?id=${COLLECTION_ID}`;
const PROFILE_NAME = 'Blackout REWORK';
const PROFILE_FILE = 'pz_modlist_settings.cfg';

// A 0.9.59 előtti csomag presetsora. Telepítéskor ezt eldobjuk, hogy mindenkinél
// csak a „Blackout REWORK” maradjon: a régi sor 693 rendezetlen bejegyzést
// tartalmazott (duplikátumokkal), és ha valaki véletlenül azt választja a játék
// Mods fülén, a pakk nem a beállított sorrendben töltődik be. Mentés készül róla.
const LEGACY_PRESET_NAMES = ['Blackout Protocol'];
const PACK_ROOT = path.join(__dirname, '..', 'assets', 'blackout');
const PACK_TREE = path.join(PACK_ROOT, 'configs', 'Zomboid');
const INSTALL_MAP = path.join(PACK_ROOT, 'install-map.json');

// A játék nyelve két külön példányban él (magyar / angol options.ini sor).
// Indításkor a launcher nyelvéhez tartozó példány kerül az options.ini-be.
const LANG_VARIANTS = {
  hu: path.join(PACK_ROOT, 'lang', 'language.hu.txt'),
  en: path.join(PACK_ROOT, 'lang', 'language.en.txt'),
};

// A játék indítója csak akkor cserélhető le, ha ezek a játék mappájában vannak
// (a pakk .bat/.json ezekre hivatkozik – nélkülük a JVM el sem indulna).
const AGENT_FILES = ['ZombieBuddy.jar', 'PZOptimEngine.jar', 'zbNative.dll', 'pzo_native64.dll'];

// A csomag azon fájljai, amiknek a játék Zomboid mappájában is meg kell lenniük
// ahhoz, hogy a modpack úgy induljon, ahogy a készítője beállította. Ha ezek
// közül bármelyik hiányzik, az ellenőrző lista nem mondhatja készre a configot.
const CONFIG_SENTINELS = [
  'mods/default.txt',
  'Lua/pz_modlist_settings.cfg',
  'Lua/keysB42.ini',
  'Lua/saved_builds.txt',
  'Lua/knox_settings.txt',
  'Lua/knox_presets/Neoi-suggested.txt',
  'Lua/knox_presets/index.txt',
  'Sandbox Presets/Neoi-Suggested.cfg',
];

// A Knox Inventory sajat presetje: ezt a fajlt szallitjuk, es ezt tesszuk a
// preset-indexbe elso, aktiv sorkent. A Knoxban egy hatokorbol az ELSO „on”
// nyer, ezert a tobbi preset sorat nem kell kikapcsolni (a tab- es mod-szintu
// presetet amugy is felulirja a pakk sajatja).
const KNOX_PRESET_FILE = 'Neoi-suggested.txt';

// Helyi mod nincs a csomagban: a PZO patch modok (PZOPatchPhobosZReVaccinStub,
// PZOPatchKeyRingKnox) a Steam workshopról jönnek, ezért a Zomboid/mods alatt
// nem kérhetőek számon – a játék a workshop mappából tölti be őket.

// --------------------------------------------------------------- alap adatok

function collectionId(cfg) {
  const raw = String((cfg && cfg.blackout && cfg.blackout.collectionId) || COLLECTION_ID).trim();
  return /^\d+$/.test(raw) ? raw : COLLECTION_ID;
}

function steamLibs() {
  const steam = paths.findSteamPath();
  return steam ? paths.parseLibraryPaths(steam) : [];
}

// A modpack profilja a játék pz_modlist_settings.cfg fájljából: az ebben a
// sorban felsorolt modok az engedélyezettek.
function profileOf(zomboidDir) {
  const file = path.join(zomboidDir, 'Lua', PROFILE_FILE);
  let text = null;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return { file, found: false, mods: [], mtime: 0 };
  }
  const line = text.split(/\r?\n/).find((l) => l.startsWith(PROFILE_NAME + ':'));
  const mods = line
    ? line
        .slice(PROFILE_NAME.length + 1)
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  let mtime = 0;
  try {
    mtime = Math.round(fs.statSync(file).mtimeMs);
  } catch {
    mtime = 0;
  }
  return { file, found: !!line, mods, mtime };
}

// A játék preset-listája (a pz_modlist_settings.cfg sornevei). Csak a naplóhoz
// kell: ha a pakk profilja hiányzik, ebből derül ki, mi látszik helyette a
// játék Mods fülén (a launcher a játékos presetjeihez nem nyúl).
function presetNames(zomboidDir) {
  let text = '';
  try {
    text = fs.readFileSync(path.join(zomboidDir, 'Lua', PROFILE_FILE), 'utf8');
  } catch {
    return [];
  }
  const names = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\r$/, '');
    if (!line || line.startsWith('!fav!')) continue;
    const i = line.indexOf(':');
    const name = i > 0 ? line.slice(0, i).trim() : '';
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

// A config csomag állapota a játék mappájában (az ellenőrző listához). A profil
// megléte önmagában nem elég: a mod lista, a presetek és a billentyűk is kellenek.
function configStatus() {
  const zomboidDir = paths.zomboidDir();
  const st = profileOf(zomboidDir);
  const wanted = CONFIG_SENTINELS.filter((rel) => fs.existsSync(path.join(PACK_TREE, rel)));
  const missing = wanted.filter((rel) => !fs.existsSync(path.join(zomboidDir, rel)));
  return {
    bundled: fs.existsSync(INSTALL_MAP),
    found: st.found,
    installed: st.found && missing.length === 0,
    profile: PROFILE_NAME,
    enabled: st.mods.length,
    mods: st.mods,
    configAt: st.found ? st.mtime : 0,
    file: st.file,
    files: wanted.length,
    missing,
  };
}

// Mi van tényleg engedélyezve? A játék a mods/default.txt listát tölti be, a
// pz_modlist_settings.cfg profil csak sablon – ezért a kettőt összevetjük.
function listCounts(zomboidDir, profileMods) {
  const enabled = modlist.listEnabledIds(modlist.readModList(zomboidDir));
  const have = new Set(enabled.map((id) => String(id).toLowerCase()));
  const wanted = new Set((profileMods || []).map((id) => String(id).toLowerCase()));
  return {
    enabled: enabled.length,
    missing: (profileMods || []).filter((id) => !have.has(String(id).toLowerCase())).length,
    extra: enabled.filter((id) => !wanted.has(String(id).toLowerCase())).length,
  };
}

// A felület ehhez a rövid összefoglalóhoz nyúl (modális ablak, gombok).
function summary(cfg) {
  const b = (cfg && cfg.blackout) || {};
  const items = b.collection && Array.isArray(b.collection.items) ? b.collection.items : [];
  const libs = steamLibs();
  const st = configStatus();
  const list = st.found ? listCounts(paths.zomboidDir(), st.mods) : { enabled: 0, missing: 0, extra: 0 };
  // Mely modok hiányoznak konkrétan – a felület ezt nevekkel mutatja, nem csak
  // a „752/753” számmal (abból nem derül ki, mit kell pótolni).
  const missingItems = items.length
    ? items.filter((it) => !workshop.itemDir(libs, it.id))
    : [];
  return {
    name: NAME,
    collectionId: collectionId(cfg),
    workshopUrl: WORKSHOP_URL,
    title: (b.collection && b.collection.title) || NAME,
    collection: items.length ? b.collection : null,
    total: items.length,
    downloaded: items.length ? items.length - missingItems.length : 0,
    missingTotal: missingItems.length,
    missingNames: missingItems.slice(0, 8).map((it) => it.title || it.id),
    missingIds: missingItems.slice(0, 8).map((it) => String(it.id)),
    enabledCount: list.enabled || (st.installed ? st.enabled : Array.isArray(b.enabledIds) ? b.enabledIds.length : 0),
    listEnabled: list.enabled,
    listMissing: list.missing,
    listExtra: list.extra,
    unresolved: b.unresolved && typeof b.unresolved === 'object' ? Object.keys(b.unresolved).length : 0,
    configBundled: st.bundled,
    configInstalled: st.installed,
    configProfile: st.profile,
    configEnabled: st.enabled,
    configMissing: st.missing,
    configFiles: st.files,
    configAt: st.configAt,
    configFile: st.file,
    // A „Blackout REWORK” preset a játék saját preset-listájában
    // (pz_modlist_settings.cfg): a játék Mods fülén ezt a nevet látja a játékos.
    presetFound: st.found,
    presetMods: st.enabled,
    presetNames: st.found ? [] : presetNames(paths.zomboidDir()),
  };
}

// A pakk saját modlistája (assets/blackout/mods.txt). A Steam kollekció
// időnként kevesebb workshop elemet tartalmaz, mint a pakk – az ilyen modok
// nem kapcsolhatók ki „kollekción kívüli” címszóval.
function packModIds() {
  try {
    const raw = fs.readFileSync(path.join(PACK_ROOT, 'mods.txt'), 'utf8');
    const out = [];
    for (const line of raw.split(String.fromCharCode(10))) {
      const text = line.replace(String.fromCharCode(13), '').trim();
      if (!text) continue;
      const eq = text.indexOf('=');
      if (eq < 0 || text.slice(0, eq).trim() !== 'mod') continue;
      let id = text.slice(eq + 1).trim();
      if (id.endsWith(',')) id = id.slice(0, -1).trim();
      if (id) out.push(id);
    }
    return out;
  } catch {
    return [];
  }
}

// --------------------------------------------------------------- telepítés

// Feliratkozás + letöltés + engedélyezés, majd a config csomag bemásolása.
async function install({
  cfg,
  userDataDir,
  onLog = () => {},
  onProgress = () => {},
  openSubscribe,
  openSteamClient,
}) {
  const id = collectionId(cfg);
  onLog(`— ${NAME} modpack (Steam kollekció ${id}) —`);

  // A szerver kollekció kihagyásai (pl. Viewpoint nightly) itt nem érvényesek:
  // az egyjátékos modpack pontosan azt kapja, ami a kollekcióban van.
  const scoped = {
    ...cfg,
    collectionId: id,
    extraWorkshopIds: [],
    localCopies: [],
    unresolved: (cfg && cfg.blackout && cfg.blackout.unresolved) || {},
  };

  const res = await setup.runSetup({
    cfg: scoped,
    userDataDir,
    onLog,
    onProgress,
    openSubscribe,
    openSteamClient,
    skips: { download: new Map(), mods: new Set() },
    keepIds: packModIds(),
  });

  // A Viewpoint NIGHTLY ALAPBÓL nem települ (ez a játékos döntése az
  // Optimalizálás panelen) – csak akkor vesszük figyelembe, ha már bent van.
  const nightly = mods.nightlyStatus().installed ? mods.nightlyStatus() : null;

  // A config a modok után jön: beállítja a mod listát a modpack profiljára, így
  // a kihagyott (crash-t okozó) modok nem maradnak engedélyezve.
  const config = applyConfig({
    cfg,
    onLog,
    onProgress,
    lang: (cfg && cfg.uiLang) || 'hu',
  });

  return {
    collection: res.collection,
    enabledIds: res.enabledIds,
    unresolved: res.unresolved,
    downloaded: res.downloaded,
    nightly,
    config,
  };
}

// --------------------------------------------------------------- config másolás

function walk(dir, base = dir, out = []) {
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, base, out);
    else if (entry.isFile()) out.push(path.relative(base, full));
  }
  return out;
}

// Javítás arra az esetre, amikor egy korábbi launcher-verzió (0.9.44–0.9.47)
// a szerver kollekcióhoz szűrve kikapcsolta a Blackout modok nagy részét: az
// engedélyezett lista ilyenkor jóval rövidebb a kollekciónál. A gépen meglévő
// kollekció-modokat visszakapcsoljuk (a profil szerinti sorrendet a config
// telepítése adja vissza).
function repairDisabledMods(cfg, onLog = () => {}) {
  const items = cfg && cfg.blackout && cfg.blackout.collection && Array.isArray(cfg.blackout.collection.items)
    ? cfg.blackout.collection.items
    : [];
  if (!items.length) return { added: [] };
  const wanted = new Set(items.map((it) => String(it.id)));
  let index;
  try {
    index = require('./modinfo').buildWorkshopIndex(steamLibs(), paths.PZ_APP_ID);
  } catch {
    return { added: [] };
  }
  const modIds = [];
  for (const [modId, m] of index) {
    if (m && m.itemId && wanted.has(String(m.itemId))) modIds.push(modId);
  }
  if (!modIds.length) return { added: [] };
  const res = modlist.ensureEnabled(paths.zomboidDir(), modIds);
  if (res.added && res.added.length) {
    onLog(
      `✓ ${res.added.length} mod újra engedélyezve a mod listában (egy korábbi launcher-hiba kikapcsolta őket).`
    );
  }
  return res;
}

// A default.txt (a launcher által is használt engedélyezett lista) a modpack
// profiljára állítva – a maps blokkot és a többi sort nem bántja.
function syncModList(zomboidDir, ids, onLog) {
  if (!ids.length) return { changed: false, count: 0 };
  const file = path.join(zomboidDir, 'mods', 'default.txt');
  let content = null;
  try {
    content = fs.readFileSync(file, 'utf8');
  } catch {
    content = null;
  }

  const nl = content && content.includes('\r\n') ? '\r\n' : '\n';
  const body = ['mods', '{']
    .concat(ids.map((id) => `    mod = ${id},`))
    .concat(['}'])
    .join(nl);

  let next;
  if (content === null) {
    next = ['VERSION = 1,', body, 'maps', '{', '}', ''].join(nl);
  } else {
    const block = /mods\s*\{[\s\S]*?\}/.exec(content);
    if (!block) {
      // Ismeretlen formátum: nem írjuk felül, csak jelezzük.
      onLog(`! A ${file} formátumát nem ismerem fel – a modok engedélyezését a játék profilja adja.`);
      return { changed: false, count: 0 };
    }
    next = content.slice(0, block.index) + body + content.slice(block.index + block[0].length);
  }

  try {
    if (next === content) return { changed: false, count: ids.length };
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (content !== null) {
      try {
        fs.copyFileSync(file, file + '.bak');
      } catch {
        // A mentés best effort.
      }
    }
    fs.writeFileSync(file, next, 'utf8');
    return { changed: true, count: ids.length };
  } catch (err) {
    onLog(`! A default.txt frissítése nem sikerült: ${err.message}`);
    return { changed: false, count: 0 };
  }
}

// A mellékelt config csomag bemásolása a játék Zomboid mappájába, majd a
// modok engedélyezése a profil szerint.
// Az options.ini `language=` sorát a launcher választott nyelvére állítja.
// A config csomag többi részéhez nem nyúl.
function applyLanguageVariant(zomboidDir, lang) {
  const file = path.join(zomboidDir, 'options.ini');
  const variant = LANG_VARIANTS[lang === 'en' ? 'en' : 'hu'];
  let line;
  try {
    line = fs.readFileSync(variant, 'utf8').trim();
  } catch (err) {
    return { ok: false, error: `Hiányzó nyelvi példány: ${path.basename(variant)} (${err.message})` };
  }
  if (!line) return { ok: false, error: `Üres nyelvi példány: ${path.basename(variant)}` };

  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch (err) {
    return { ok: false, error: `Az options.ini nem olvasható (${err.message})` };
  }

  const next = /^language=.*$/m.test(raw)
    ? raw.replace(/^language=.*$/m, line)
    : raw.replace(/\r?\n*$/, `\n${line}\n`);
  if (next === raw) return { ok: true, changed: false, line };
  try {
    fs.writeFileSync(file, next, 'utf8');
    return { ok: true, changed: true, line };
  } catch (err) {
    return { ok: false, error: `Az options.ini nem írható (${err.message})` };
  }
}

// ------------------------------------------------------------------ egyesítés

// A telepítési térkép sorai (forrás → cél, felülírási móddal).
function installMap() {
  try {
    const raw = JSON.parse(fs.readFileSync(INSTALL_MAP, 'utf8'));
    return Array.isArray(raw.items) ? raw.items : null;
  } catch {
    return null;
  }
}

function resolveTarget(target, { zomboidDir, gameDir }) {
  const raw = String(target || '');
  if (!raw) return null;
  const wantsGame = /%PZ_GAME_DIR%/i.test(raw);
  if (wantsGame && !gameDir) return null;
  let out = raw.replace(/%USERPROFILE%/gi, os.homedir());
  if (wantsGame) out = out.replace(/%PZ_GAME_DIR%/gi, gameDir);
  return path.normalize(out);
}

const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A „Blackout REWORK” mod preset sora: a játékos többi presetje (és a
// !fav! sor) marad, csak ezt az egy sort írjuk be/frissítjük. A régi
// (LEGACY_PRESET_NAMES) presetsorokat eközben eldobjuk.
function mergePresetLine(dest, srcBuf, stats = null) {
  const srcText = srcBuf.toString('utf8');
  const raw = (srcText.split(/\r?\n/).find((l) => l.startsWith(PROFILE_NAME + ':')) || '').trim();
  // A játék minden id után `;`-t ír – ugyanígy adjuk át, hogy a sorunk pontosan
  // olyan legyen, mint amit a Mod Manager ment.
  const our = raw ? (raw.endsWith(';') ? raw : raw + ';') : '';
  const dropped = stats && Array.isArray(stats.dropped) ? stats.dropped : null;

  let text = '';
  try {
    text = fs.readFileSync(dest, 'utf8');
  } catch {
    return our ? Buffer.from(our + '\r\n', 'utf8') : srcBuf;
  }
  if (!text) return our ? Buffer.from(our + '\r\n', 'utf8') : srcBuf;

  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  let next = text;
  if (our) {
    const re = new RegExp('^' + escapeRe(PROFILE_NAME) + ':.*$', 'm');
    next = re.test(next)
      ? next.replace(re, our)
      : next.replace(/\r?\n*$/, nl) + our + nl;
  }

  // A régi presetsor(ok) törlése – a sorvégét is magával viszi, így nem marad üres sor.
  for (const name of LEGACY_PRESET_NAMES) {
    if (name === PROFILE_NAME) continue;
    let hit = false;
    next = next.replace(new RegExp('^' + escapeRe(name) + ':[^\\r\\n]*(?:\\r?\\n|$)', 'gm'), () => {
      hit = true;
      return '';
    });
    if (hit && dropped) dropped.push(name);
  }
  return Buffer.from(next, 'utf8');
}

// A Knox Inventory preset-indexe (Lua/knox_presets/index.txt): a pakk presetje
// legyen az első, aktív sor, de a játékos többi presetje és a megjegyzések
// maradjanak. Az `edit =` sor is a pakk presetjére mutat, hogy az editor ne
// írja át a szállított fájlt (a saját presetjét a játékos maga választja).
function mergeKnoxIndex(dest, srcBuf) {
  const srcLines = srcBuf.toString('utf8').split(/\r?\n/);
  const wanted =
    srcLines.find((l) => /^\s*preset\s*=/i.test(l)) || `preset = ${KNOX_PRESET_FILE} on`;
  const editLine =
    srcLines.find((l) => /^\s*edit\s*=/i.test(l)) || `edit = ${KNOX_PRESET_FILE}`;

  let text = '';
  try {
    text = fs.readFileSync(dest, 'utf8');
  } catch {
    return srcBuf;
  }
  if (!text.trim()) return srcBuf;

  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const comments = [];
  const rest = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\r$/, '');
    if (!line.trim()) continue;
    if (/^\s*#/.test(line)) {
      comments.push(line);
      continue;
    }
    if (/^\s*preset\s*=/i.test(line)) {
      const file = line
        .split('=')
        .slice(1)
        .join('=')
        .replace(/\s+on\s*$/i, '')
        .trim();
      if (file.toLowerCase() === KNOX_PRESET_FILE.toLowerCase()) continue;
      rest.push(line);
      continue;
    }
    if (/^\s*edit\s*=/i.test(line)) continue;
    rest.push(line);
  }

  const next = [...comments, wanted, editLine, ...rest].join(nl) + nl;
  return Buffer.from(next, 'utf8');
}

// Nevek szerinti egyesítés (trait presetek): a játékos saját buildjei
// változatlanul maradnak, a pakk presetjei csak akkor kerülnek be, ha még
// nincs ilyen nevű build.
function mergeAppendMissing(dest, srcBuf) {
  const srcLines = srcBuf
    .toString('utf8')
    .split(/\r?\n/)
    .map((l) => l.replace(/\r$/, '').trim())
    .filter(Boolean);
  if (!srcLines.length) return srcBuf;

  let text = '';
  try {
    text = fs.readFileSync(dest, 'utf8');
  } catch {
    return srcBuf;
  }
  const names = new Set();
  for (const line of text.split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i > 0) names.add(line.slice(0, i).trim().toLowerCase());
  }
  const add = srcLines.filter((line) => {
    const i = line.indexOf(':');
    return i > 0 && !names.has(line.slice(0, i).trim().toLowerCase());
  });
  if (!add.length) return Buffer.from(text, 'utf8');

  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const next = text.replace(/\r?\n*$/, nl) + add.join(nl) + nl;
  return Buffer.from(next, 'utf8');
}

// A Steam (és a játék) írásvédetté teheti a launcher fájlokat – a csere előtt
// levesszük róla a védelmet.
function clearReadOnly(file) {
  try {
    const st = fs.statSync(file);
    if (st.isFile()) fs.chmodSync(file, st.mode | 0o200);
  } catch {
    // Nem gond: ha nem írható, a hibaüzenet megmondja.
  }
}

// Fájl kiírása mentéssel: csak akkor ír, ha a tartalom tényleg más.
function writePackFile(file, buf, backupFile) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file)) {
    let same = false;
    try {
      same = fs.readFileSync(file).equals(buf);
    } catch {
      same = false;
    }
    if (same) return { changed: false, backedUp: false };
    clearReadOnly(file);
    let backedUp = false;
    if (backupFile) {
      try {
        fs.mkdirSync(path.dirname(backupFile), { recursive: true });
        fs.copyFileSync(file, backupFile);
        backedUp = true;
      } catch {
        backedUp = false;
      }
    }
    fs.writeFileSync(file, buf);
    return { changed: true, backedUp };
  }
  fs.writeFileSync(file, buf);
  return { changed: true, backedUp: false };
}

function missingAgentFiles(gameDir) {
  return AGENT_FILES.filter((f) => !fs.existsSync(path.join(gameDir, f)));
}

// A csomag telepítése az install-map.json szerint.
// zomboidDir / gameDir csak teszteléshez adható meg – élesben a valódi útvonalak.
function applyConfig({
  cfg = null,
  onLog = () => {},
  onProgress = () => {},
  lang = 'hu',
  zomboidDir: customZomboid = null,
  gameDir: customGame = null,
} = {}) {
  const mapItems = installMap();
  if (!mapItems) {
    const error = 'A launcherhez mellékelt Blackout config csomag hiányzik (assets/blackout/install-map.json).';
    onLog('✗ ' + error);
    return { ok: false, error };
  }

  const testing = !!(customZomboid || customGame);
  if (!testing && launch.isGameRunning()) {
    const error = 'A játék fut – a config csak zárt játék mellett másolható be. Zárd be, és indítsd újra.';
    onLog('⚠ ' + error);
    return { ok: false, running: true, error };
  }

  const zomboidDir = customZomboid || paths.zomboidDir();
  const gameDir = customGame || paths.resolveGamePath(cfg || {}) || '';
  const stamp = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 14);
  const backupDir = path.join(zomboidDir, `eotl-backup-${stamp}`);

  // Feladatok: fájlok (egyesítéssel).
  const jobs = [];
  for (const item of mapItems) {
    const source = String((item && item.source) || '');
    const target = String((item && item.target) || '');
    if (!source || !target) continue;
    if (/^steam:/i.test(target) || /^n\/a$/i.test(String(item.merge || ''))) continue;

    jobs.push({ kind: 'file', source, target, merge: String(item.merge || 'replace'), label: source });
  }

  if (!jobs.length) {
    const error = 'A config csomag install-map.json fájljában nincs telepíthető elem.';
    onLog('✗ ' + error);
    return { ok: false, error };
  }

  let total = 0;
  for (const job of jobs) {
    total += job.kind === 'tree' ? Math.max(1, walk(job.source).length) : 1;
  }
  let done = 0;
  const step = (label) => {
    done++;
    onProgress({ label: label || 'Modpack config bemásolása…', done, total });
  };

  let copied = 0;
  let backedUp = 0;
  let unchanged = 0;
  const failed = [];
  const skipped = [];
  const merged = [];

  for (const job of jobs) {
    if (job.kind === 'tree') {
      const files = walk(job.source);
      let any = false;
      for (const rel of files) {
        step('Modpack config bemásolása…');
        const src = path.join(job.source, rel);
        const dest = path.join(job.target, rel);
        try {
          const written = writePackFile(dest, fs.readFileSync(src), null);
          if (written.changed) any = true;
          copied++;
        } catch (err) {
          failed.push({ file: rel, error: err.message });
          onLog(`✗ ${path.join(job.label, rel)}: ${err.message}`);
        }
      }
      if (!failed.length) onLog(`✓ Helyi patch mod a helyén: Zomboid\\mods\\${job.label}`);
      else if (any) onLog(`! A(z) ${job.label} patch mod csak részben került be.`);
      continue;
    }

    step(job.label);
    const usesGame = /%PZ_GAME_DIR%/i.test(job.target);
    const dest = resolveTarget(job.target, { zomboidDir, gameDir });

    if (!dest) {
      skipped.push(job.target);
      onLog(`! ${job.label}: a játék mappája nem található – a fájl nem cserélhető le.`);
      continue;
    }

    // A játék indítója csak akkor cserélhető, ha az agent fájlok bent vannak;
    // nélkülük a .bat/.json a JVM indításakor elhasal, és a játék el sem indul.
    if (usesGame) {
      const missing = missingAgentFiles(gameDir);
      if (missing.length) {
        skipped.push(job.target);
        onLog(
          `⚠ A játék indítója nem cserélhető le: hiányzik a játék mappájából: ${missing.join(', ')}. ` +
            'Enélkül a pakk .bat/.json fájlja nem indítaná el a játékot – maradt a jelenlegi.'
        );
        continue;
      }
    }

    const srcFile = path.join(PACK_ROOT, job.source);
    let buf;
    try {
      buf = fs.readFileSync(srcFile);
    } catch (err) {
      failed.push({ file: job.source, error: err.message });
      onLog(`✗ ${job.source}: ${err.message}`);
      continue;
    }

    let next = buf;
    try {
      if (job.merge === 'preset-line') {
        const presetStats = { dropped: [] };
        next = mergePresetLine(dest, buf, presetStats);
        merged.push(path.basename(dest));
        for (const name of presetStats.dropped) {
          onLog(`✓ Régi „${name}” mod presetsor törölve – csak a „${PROFILE_NAME}” marad.`);
        }
      } else if (job.merge === 'append-missing') {
        next = mergeAppendMissing(dest, buf);
        merged.push(path.basename(dest));
      } else if (job.merge === 'knox-index') {
        next = mergeKnoxIndex(dest, buf);
        merged.push(path.basename(dest));
      }
    } catch (err) {
      failed.push({ file: job.source, error: err.message });
      onLog(`✗ ${job.source}: ${err.message}`);
      continue;
    }

    // A Zomboid mappán belül időbélyeges mentésmappába, azon kívül (játék
    // mappa, .zombie_buddy) a fájl mellé .bak-ként mentünk.
    const inside = path.relative(zomboidDir, dest);
    const backupFile =
      inside && !inside.startsWith('..') && !path.isAbsolute(inside)
        ? path.join(backupDir, inside)
        : dest + '.bak';

    try {
      const res = writePackFile(dest, next, backupFile);
      if (res.changed) copied++;
      else unchanged++;
      if (res.backedUp) backedUp++;
    } catch (err) {
      failed.push({ file: job.source, error: err.message });
      onLog(`✗ ${path.basename(dest)}: ${err.message}`);
      if (err && (err.code === 'EPERM' || err.code === 'EACCES')) {
        onLog('! A játék mappája védett – indítsd a launchert rendszergazdaként.');
      }
    }
  }

  // A bemásolt options.ini nyelvét a launcher nyelvéhez igazítjuk.
  const langRes = applyLanguageVariant(zomboidDir, lang);
  if (langRes.error) onLog('! ' + langRes.error);

  const profile = profileOf(zomboidDir);

  // A mod lista: ha a pakk listája a helyére került, nem írjuk újra; ha a
  // játékos profilja több/kevesebb modot tartalmaz, a profil a mérvadó.
  const list = profile.found ? listCounts(zomboidDir, profile.mods) : { enabled: 0, missing: 0, extra: 0 };
  let listSync = { changed: false, count: 0 };
  if (profile.found && (list.missing > 0 || list.extra > 0)) {
    listSync = syncModList(zomboidDir, profile.mods, onLog);
  }

  // Ha a Viewpoint NIGHTLY bent van (Optimalizálás panel), az alap workshop
  // Viewpoint nem kapcsolódhat be mellé, és a nightly maradjon engedélyezve.
  // A profil a gyűjtemény Viewpointjára mutat, ezért ezt itt igazítjuk.
  if (mods.nightlyStatus().installed) {
    mods.removeBaseViewpoint({ log: onLog });
    const nightlyEnabled = modlist.ensureEnabled(zomboidDir, [mods.NIGHTLY_MOD_ID]);
    if (nightlyEnabled.changed) onLog(`✓ ${mods.NIGHTLY_MOD_ID} (NIGHTLY) engedélyezve.`);
    mods.logNightlyCompat({ log: onLog });
  }

  if (merged.length) {
    onLog('✓ A saját presetjeid megmaradtak – a pakk presetjei melléjük kerültek.');
  }
  onLog(
    `✓ Modpack config a helyén: ${copied} fájl a játék Zomboid mappájában` +
      (backedUp ? `, ${backedUp} felülírt fájl mentve: ${backupDir}` : '')
  );
  if (profile.found) {
    onLog(`✓ ${profile.mods.length} mod engedélyezve a(z) „${PROFILE_NAME}” profil szerint`);
  } else {
    onLog(`✗ A ${PROFILE_FILE} nem tartalmazza a(z) „${PROFILE_NAME}” profilt.`);
    const other = presetNames(zomboidDir);
    if (other.length) onLog(`• A játékban most ezek a presetek vannak: ${other.join(', ')}`);
    onLog('• Zárd be a játékot, és indítsd újra a launchert – a játék bezáráskor felülírja ezt a fájlt.');
  }

  const after = configStatus();
  return {
    ok: failed.length === 0 && (after.installed || !!customZomboid),
    copied,
    unchanged,
    skipped,
    merged,
    backedUp: backedUp ? backupDir : null,
    failed,
    profile: PROFILE_NAME,
    enabled: profile.mods.length,
    installed: after.installed,
    missing: after.missing,
    listChanged: listSync.changed,
  };
}

module.exports = {
  COLLECTION_ID,
  NAME,
  WORKSHOP_URL,
  PROFILE_NAME,
  PACK_ROOT,
  PACK_TREE,
  INSTALL_MAP,
  CONFIG_SENTINELS,
  AGENT_FILES,
  LANG_VARIANTS,
  applyLanguageVariant,
  collectionId,
  summary,
  install,
  applyConfig,
  configStatus,
  profileOf,
  presetNames,
  packModIds,
  repairDisabledMods,
  installMap,
  mergePresetLine,
  mergeAppendMissing,
  mergeKnoxIndex,
  KNOX_PRESET_FILE,
};
