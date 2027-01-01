/** Local visual QA only. Run: node tests/ui-preview.mjs
 * Uses the actual index.html and an in-memory Firebase adapter. No app data leaves
 * the browser; CSP blocks connections and server routes never proxy production.
 */
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderTeamBoard, sendBoardAction, sampleBoardData } from './team-board-fixture.mjs';

/* One synthetic board for the whole preview session, so a Director request sent
   from /team-board-preview is still there after a refresh. Nothing leaves this
   process: the real functions run against an in-memory database. */
const boardCollections = sampleBoardData();
const boardNotes = [];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.UI_PREVIEW_PORT || 4173);

function fixtureBootstrap() {
  const errors = [];
  window.__previewErrors = errors;
  window.addEventListener('error', event => errors.push(event.message));
  window.addEventListener('unhandledrejection', event => errors.push(String(event.reason)));
  window.__previewNetwork = [];
  window.fetch = async function(input) {
    window.__previewNetwork.push(String(input));
    return new Response(JSON.stringify({ events: [], items: [], available: true, ok: true }), {
      status: 200, headers: { 'Content-Type': 'application/json' }
    });
  };
  window.open = () => null;
  class Timestamp {
    constructor(value = Date.now()) { this.value = value; this.seconds = Math.floor(value / 1000); this.nanoseconds = 0; }
    toDate() { return new Date(this.value); }
    toMillis() { return this.value; }
    static now() { return new Timestamp(); }
    static fromDate(date) { return new Timestamp(date.getTime()); }
  }
  const docs = new Map(), DELETED = null;
  const listeners = new Set();
  const today = new Date();
  const date = (offset) => { const d = new Date(today); d.setDate(d.getDate() + offset); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
  const statuses = ['pending', 'in-progress', 'waiting', 'on-hold', 'done'];
  const names = ['Plan the school open day campaign', 'Prepare the September newsletter', 'Review photography and video assets', 'Confirm the event venue and schedule', 'Publish the parent information pack'];
  for (const member of ['boss', 'dew', 'o', 'junior']) {
    names.forEach((topic, i) => docs.set(member + '_tasks/sample-' + i, {
      topic, title: topic, description: 'Preview content for layout and motion review. Long English and Thai content: ประชาสัมพันธ์กิจกรรมโรงเรียน',
      desc: 'Preview content for layout and motion review. Coordinate with the team and collect final approvals.',
      status: statuses[i], priority: i === 1 ? 'high' : 'normal', dueDate: date(i - 1), date: date(-2),
      createdAt: Timestamp.fromDate(new Date(today.getTime() - i * 1000)), updatedAt: Timestamp.now(),
      doneAt: i === 4 ? Timestamp.now() : null, subtasks: [], tags: [], type: 'individual',
      eventName: i === 0 ? 'School Open Day' : '', assignedTo: member,
    }));
    docs.set(member + '_notes/sample', { title: 'Campaign checklist', content: 'Confirm artwork, review Thai copy, and check all event dates.', createdAt: Timestamp.now() });
    docs.set(member + '_links/sample', { title: 'Brand guidelines', url: '#preview-brand', category: 'Resources', createdAt: Timestamp.now() });
  }
  [
    ['School Open Day', 'Prepare welcome packs', 'pending', '', 2],
    ['School Open Day', 'Approve the campaign', 'in-progress', 'boss', 1],
    ['School Open Day', 'Design the invitation', 'waiting', 'dew', 3],
    ['School Open Day', 'Book event photography', 'on-hold', 'o', 4],
    ['School Open Day', 'Publish registration form', 'done', 'junior', -2],
    ['School Open Day', 'Confirm the venue', 'done', 'boss', -1],
    ['School Open Day', 'Print extra banners', 'canceled', 'dew', 5],
    ['Christmas Fair', 'Design fair posters', 'done', 'dew', -5],
    ['Christmas Fair', 'Photograph the stalls', 'done', 'o', -4],
    ['Christmas Fair', 'Send the fair recap', 'done', 'junior', -3],
    ['Sports Day', 'Prepare the sports schedule', 'pending', 'boss', 14],
    ['Sports Day', 'Plan sports photography', 'in-progress', 'o', 18],
  ].forEach(([eventLabel, title, status, owner, offset], i) => {
    docs.set('event_tasks/preview-evt-' + (i + 1), {
      topic: title, title, status, priority: i === 0 ? 'high' : 'normal', dueDate: date(offset),
      eventLabel, owner, assignees: owner ? [owner] : [],
      createdBy: 'preview@example.test', createdAt: Timestamp.now(),
    });
  });
  /* One open Director request, so the card panel and the bell group are visible here. */
  docs.set('director_notes/preview-request', { status: 'new', taskKey: 'boss_tasks/sample-1',
    taskColl: 'boss_tasks', taskId: 'sample-1', taskTopic: 'Prepare the September newsletter',
    action: 'deadline', actionLabel: 'Needs to be done by', sentence: 'Needs to be done by 20 Sept 2026',
    value: '2026-09-20', note: 'Before the parent evening, please.', from: 'Khun Miki',
    owners: ['boss'], source: 'team-board', createdAtIso: new Date().toISOString(), createdAt: Timestamp.now() });
  /* ?role=designer|media|junior signs in as that member instead of the admin. */
  const previewRole = ['designer', 'media', 'junior'].includes(new URLSearchParams(location.search).get('role')) ? new URLSearchParams(location.search).get('role') : 'admin';
  docs.set('acl/preview@example.test', { role: previewRole, workspace: { designer: 'dew', media: 'o', junior: 'junior' }[previewRole] || null, disabled: false });
  docs.set('dept_settings/team', { names: { boss: 'Boss', dew: 'Dew', o: 'O', junior: 'Eye' } });
  docs.set('boss_settings/theme', { color: '#4B8FD0', textColor: 'auto' });
  docs.set('school_events/open-day', { title: 'School Open Day', name: 'School Open Day', date: date(7), category: 'School Event', color: '#4B8FD0', notes: 'Synthetic visual QA event' });
  /* Events coloured the way the team colours theirs: a fill with its own text
     colour (white, cream or dark), and one light colour with no text colour.
     Without them the checks never see an event's chosen colours (step 44). */
  [['teacher-day', 'Teacher Day', 4, '#e6a417', '#16202e'], ['sports-day', 'Sports Day', 21, '#d6336c', '#ffffff'],
    ['book-week', 'Book Week', 25, '#0d9488', ''], ['alumni-reunion', 'Alumni Reunion', 42, '#556b2f', '#fdf3da'],
    ['halloween', 'Halloween Fair', -55, '#e6a417', ''],
  ].forEach(([id, name, offset, color, textColor]) => docs.set('school_events/' + id,
    { title: name, name, date: date(offset), category: 'School Event', color, textColor, notes: 'Synthetic visual QA event' }));
  /* Two of Boss's tasks linked to coloured events, so their labels are checked too. */
  Object.assign(docs.get('boss_tasks/sample-0'), { eventId: 'open-day' });
  Object.assign(docs.get('boss_tasks/sample-1'), { eventId: 'sports-day', eventName: 'Sports Day' });
  /* Step 132: cards that wait, and a supplier to wait for. */
  Object.assign(docs.get('boss_tasks/sample-2'), { waitFor: 'The printer', waitWho: '', waitSince: date(-12) });
  Object.assign(docs.get('junior_tasks/sample-2'), { waitFor: 'Boss', waitWho: 'boss', waitSince: date(-1) });
  Object.assign(docs.get('school_events/open-day'), { suppliers: [{ id: 's1', name: 'Khun Somchai, banners', contact: '', phone: '', status: 'Contacted', note: '' }] });
  /* Step 134: a checklist half done on Dew's board and Boss's, and one with every step ticked. */
  const list = (texts, done, by, on) => Object.fromEntries(texts.map((text, i) => ['step' + i, { text, place: i + 1, done: i < done, ...(i < done ? { by, on: date(on) } : {}) }]));
  const design = ['Brief', 'First draft', 'Thai proof', 'Approval', 'Final files', 'Print or post'];
  Object.assign(docs.get('dew_tasks/sample-1'), { checks: list(design, 2, 'dew', -2) });
  Object.assign(docs.get('boss_tasks/sample-1'), { checks: list(['Venue', 'Suppliers', 'ป้ายและแบนเนอร์หน้าโรงเรียน', 'Run sheet for the whole day, with the names and telephone numbers of everybody', 'Thank-you post'], 3, 'junior', 0) });
  Object.assign(docs.get('o_tasks/sample-1'), { checks: list(['Shot list', 'Shoot', 'Upload'], 3, 'o', -1) });
  docs.set('dept_settings/announcements', { items: [{ id: 'preview', title: 'September planning', text: 'Coordinate the next campaign with your team.', body: 'Coordinate the next campaign with your team.', author: 'Boss', createdAt: Date.now() }] });
  /* ?empty=1 is a workspace on its first day: the person who signs in, the names, and nothing else.
     ?slow=<ms> answers every question to the database that much later, like a slow connection.
     ?refuse=<list>,<list> refuses these lists ('all' for every one), like a database over its limit. */
  const fixtureParams = new URLSearchParams(location.search), slow = Math.max(0, Number(fixtureParams.get('slow')) || 0);
  const refused = (fixtureParams.get('refuse') || '').split(',');
  if (fixtureParams.get('empty')) for (const key of [...docs.keys()]) if (!/^(acl|dept_settings\/team)/.test(key)) docs.delete(key);
  function docSnapshot(key) {
    return { id: key.split('/').at(-1), ref: new Ref(key, true), exists: docs.has(key), metadata: { fromCache: false, hasPendingWrites: false }, data: () => docs.get(key), get: field => docs.get(key)?.[field] };
  }
  /* Like the real database: only the lists and documents that a change belongs to are told, each in its own turn. */
  function tell(listener, wait = 0) { setTimeout(() => { if (listeners.has(listener)) { try { listener.fn(listener.ref.snapshot()); } catch (error) { errors.push(error.stack || String(error)); } } }, wait); }
  function broadcast(path) { const list = path.slice(0, path.lastIndexOf('/')); for (const listener of listeners) if (listener.ref.path === (listener.ref.single ? path : list)) tell(listener); }
  let nextId = 0;
  class Ref {
    constructor(value, single = false, filters = []) { this.path = value; this.id = value.split('/').at(-1); this.single = single; this.filters = filters; }
    collection(name) { return new Ref(this.path + '/' + name); }
    doc(id = 'preview-added-' + (++nextId)) { return new Ref(this.path + '/' + id, true); }
    where(field, op, value) { return new Ref(this.path, this.single, this.filters.concat([[field, op, value]])); }
    orderBy() { return this; }
    limit() { return this; }
    startAfter() { return this; }
    snapshot() {
      if (this.single) return docSnapshot(this.path);
      let result = [...docs.keys()].filter(key => key.startsWith(this.path + '/') && key.slice(this.path.length + 1).indexOf('/') < 0).map(docSnapshot);
      for (const [field, op, expected] of this.filters) result = result.filter(doc => {
        const actual = doc.data()[field];
        if (op === '==') return actual === expected;
        if (op === 'array-contains') return Array.isArray(actual) && actual.includes(expected);
        if (op === 'in') return expected.includes(actual);
        if (op === '!=') return actual !== expected;
        if (op === '>=') return actual >= expected;
        if (op === '<=') return actual <= expected;
        return true;
      });
      return { docs: result, size: result.length, empty: !result.length, metadata: { fromCache: false, hasPendingWrites: false }, forEach: fn => result.forEach(fn), docChanges: () => result.map(doc => ({ type: 'added', doc })) };
    }
    get() { return Promise.resolve(this.snapshot()); }
    onSnapshot(options, next, fail) {
      if (typeof options === 'function') [next, fail] = [options, next];
      if (refused.includes(this.path) || refused.includes('all')) { setTimeout(() => fail && fail({ code: 'resource-exhausted', message: 'Quota exceeded.' }), slow); return () => {}; }
      const listener = { ref: this, fn: next }; listeners.add(listener); tell(listener, slow);
      return () => listeners.delete(listener);
    }
    set(data, options) { docs.set(this.path, options?.merge ? { ...docs.get(this.path), ...data } : data); broadcast(this.path); return Promise.resolve(); }
    /* Like the real database: a.b.c changes that part only, and what is deleted is gone. */
    update(data) {
      const doc = structuredClone(docs.get(this.path) || {});
      for (const [name, value] of Object.entries(data)) {
        const parts = name.split('.'), last = parts.pop();
        const at = parts.reduce((into, part) => into[part] ||= {}, doc);
        if (value === DELETED) delete at[last];
        else if (value?.puts) at[last] = [...new Set([...at[last] || [], ...value.puts])];
        else if (value?.takes) at[last] = (at[last] || []).filter(x => !value.takes.includes(x));
        else at[last] = value;
      }
      return this.set(doc);
    }
    delete() { docs.delete(this.path); broadcast(this.path); return Promise.resolve(); }
    add(data) { const ref = this.doc(); return ref.set(data).then(() => ref); }
  }
  const database = {
    collection: name => new Ref(name), doc: name => new Ref(name, true), settings() {},
    enablePersistence: () => Promise.resolve(),
    batch() { const operations = []; const batch = { set: (...args) => { operations.push(() => args[0].set(...args.slice(1))); return batch; }, update: (...args) => { operations.push(() => args[0].update(...args.slice(1))); return batch; }, delete: ref => { operations.push(() => ref.delete()); return batch; }, commit: () => Promise.all(operations.map(fn => fn())) }; return batch; },
    runTransaction: async fn => fn({ get: ref => ref.get(), set: (ref, ...args) => ref.set(...args), update: (ref, ...args) => ref.update(...args), delete: ref => ref.delete() })
  };
  const firestore = () => database;
  firestore.Timestamp = Timestamp;
  firestore.FieldValue = { serverTimestamp: () => Timestamp.now(), delete: () => null, increment: value => value, arrayUnion: (...puts) => ({ puts }), arrayRemove: (...takes) => ({ takes }) };
  const user = { uid: 'local-preview', email: 'preview@example.test', displayName: 'Preview', getIdToken: async () => 'local-preview' };
  /* ?auth=out starts signed out; ?authDelay=<ms> slows the session check. */
  const authUser = fixtureParams.get('auth') === 'out' ? null : user;
  const authDelay = Math.max(0, Number(fixtureParams.get('authDelay')) || 0);
  const authState = { currentUser: authUser, onAuthStateChanged(fn) { const id = setTimeout(() => fn(authUser), authDelay); return () => clearTimeout(id); }, setPersistence: async () => {}, signOut: async () => {}, signInWithPopup: async () => ({ user }), signInWithEmailAndPassword: async () => ({ user }) };
  const auth = () => authState;
  auth.Auth = { Persistence: { LOCAL: 'LOCAL', SESSION: 'SESSION' } };
  auth.GoogleAuthProvider = class { setCustomParameters() {} };
  window.firebase = { initializeApp: () => ({}), apps: [{}], firestore, auth };
  window.previewRefresh = broadcast;
  const params = new URLSearchParams(location.search);
  if (!sessionStorage.getItem('preview-initialized')) {
    localStorage.removeItem('bb_dark'); localStorage.removeItem('uxp_sal'); localStorage.removeItem('uxp_sb_collapsed');
    sessionStorage.setItem('preview-initialized', '1');
  }
  /* ?theme=light opens in light mode even on a fresh session (the app defaults to dark). */
  if (params.get('theme') === 'light') localStorage.setItem('bb_dark', '0');
  window.addEventListener('DOMContentLoaded', () => setTimeout(() => {
    if (params.get('theme') === 'dark') document.documentElement.classList.add('dark');
    /* Only an explicit ?tab= moves the preview; otherwise the app opens where it really would. */
    const tab = params.get('tab');
    if (tab && typeof window.switchTab === 'function') window.switchTab(tab);
    window.dispatchEvent(new Event('preview-ready'));
  }, 600));
  window.previewReport = function() {
    const sample = selector => {
      const el = document.querySelector(selector); if (!el) return null;
      const style = getComputedStyle(el); const rect = el.getBoundingClientRect();
      return { text: el.textContent.trim().slice(0, 120), color: style.color, background: style.backgroundColor, border: style.borderBottomColor, animation: style.animationName, animationDelay: style.animationDelay, transition: style.transitionDuration, width: Math.round(rect.width), x: Math.round(rect.left), class: el.className, ariaSelected: el.getAttribute('aria-selected') };
    };
    const overflows = [...document.querySelectorAll('body *')].filter(el => {
      const r = el.getBoundingClientRect(), s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && (r.right > innerWidth + 2 || r.left < -2) && !el.closest('.tab-nav,.modal-overlay:not(.open),.cmdk-overlay:not(.open)');
    }).slice(0, 18).map(el => ({ selector: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '.' + String(el.className).replaceAll(' ', '.')), x: Math.round(el.getBoundingClientRect().x), width: Math.round(el.getBoundingClientRect().width) }));
    return { viewport: innerWidth, scrollWidth: document.documentElement.scrollWidth, theme: document.documentElement.className, selected: [...document.querySelectorAll('.tab-btn.a-active')].map(el => el.id), payday: sample('#sal-date'), paydayNote: sample('#sal-note'), daysLabel: sample('.salary-days-label'), tabs: ['overview','boss','dew','o','junior'].map(t => sample('#tab-' + t)), task: sample('.tab-panel.active .task-card'), overflows, errors: errors.slice(-12), interceptedFetches: window.__previewNetwork.slice(-6) };
  };
}

const script = `<script>(${fixtureBootstrap.toString()})();</script>`;
function shell(width) {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>MARCOM local UI preview</title><style>body{margin:0;background:#dce3ec;font:14px system-ui;color:#172339}header{padding:10px 16px;display:flex;gap:9px;align-items:center;flex-wrap:wrap;background:#172339;color:white}button,select{font:inherit;padding:6px 10px;border-radius:7px;border:1px solid #b4bfd0;cursor:pointer}iframe{display:block;height:calc(100vh - 55px);max-width:100%;margin:0 auto;border:0;background:white}pre{display:none;position:fixed;inset:60px 12px 12px auto;width:min(560px,90vw);overflow:auto;background:#101827;color:#d4f4e2;border:2px solid #62758c;border-radius:10px;padding:15px;z-index:20;white-space:pre-wrap;font:12px monospace}</style></head><body><header><b>Local UI preview · synthetic data</b><select id="width" aria-label="Preview viewport width"><option value="100%">Full width</option><option>1440</option><option>1024</option><option>900</option><option>768</option><option>390</option><option>320</option></select><button id="theme">Light / dark</button><button id="refresh">Simulate live refresh</button><button id="report">Diagnostics</button><button id="reload">Reload current source</button></header><iframe title="MARCOM preview" id="app" style="width:${width}px" src="/app"></iframe><pre id="diagnostics" role="status"></pre><script>const frame=document.getElementById('app'),picker=document.getElementById('width'),report=document.getElementById('diagnostics');picker.value='${width}';if(!picker.value)picker.value='100%';if(picker.value==='100%')frame.style.width='100%';picker.onchange=()=>{frame.style.width=picker.value==='100%'?'100%':picker.value+'px';report.style.display='none'};document.getElementById('theme').onclick=()=>frame.contentDocument.documentElement.classList.toggle('dark');document.getElementById('refresh').onclick=()=>frame.contentWindow.previewRefresh();document.getElementById('report').onclick=()=>{report.textContent=JSON.stringify(frame.contentWindow.previewReport(),null,2);report.style.display=report.style.display==='block'?'none':'block'};document.getElementById('reload').onclick=()=>frame.contentWindow.location.reload();window.previewReport=()=>frame.contentWindow.previewReport();</script></body></html>`;
}

/* The app preview must reach nothing at all. The team board preview may reach
   this server only, for the local stand-in of the Director action endpoint. */
const appPolicy = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net; img-src 'self' data:; connect-src 'none'; frame-src 'self'; form-action 'none'";
const boardPolicy = appPolicy.replace("connect-src 'none'", "connect-src 'self'");

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1:' + port);
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Content-Security-Policy', appPolicy);
  try {
    if (url.pathname === '/team-board-preview') {
      /* This one page posts back to /board-action below, so it needs connect-src.
         ?team={"names":{"junior":"Mint"}} shows it with other names and positions, as set in Team Settings. */
      response.setHeader('Content-Security-Policy', boardPolicy);
      const page = await renderTeamBoard({ collections: boardCollections, notes: boardNotes, team: JSON.parse(url.searchParams.get('team') || 'null') || undefined });
      response.writeHead(page.statusCode, page.headers);
      return response.end(page.body);
    }
    if (url.pathname === '/board-action' || url.pathname === '/.netlify/functions/board-action') {
      response.setHeader('Content-Security-Policy', boardPolicy);
      const raw = await new Promise(resolve => {
        let body = ''; request.on('data', chunk => { body += chunk; if (body.length > 20000) request.destroy(); });
        request.on('end', () => resolve(body));
      });
      let body = {}; try { body = JSON.parse(raw || '{}'); } catch (_) { body = {}; }
      const result = await sendBoardAction({ collections: boardCollections, notes: boardNotes,
        method: request.method, body });
      for (const record of (result.written.director_notes || [])) boardNotes.push(record);
      response.writeHead(result.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
      return response.end(JSON.stringify(result.body));
    }
    if (url.pathname === '/' || url.pathname === '/preview') {
      const requested = Number(url.searchParams.get('width'));
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      return response.end(shell(requested >= 280 && requested <= 2560 ? requested : '100%'));
    }
    if (url.pathname === '/app') {
      let html = await fs.readFile(path.join(root, 'index.html'), 'utf8');
      html = html.replace(/<script\b[^>]*\bsrc=["']https:\/\/www\.gstatic\.com\/firebasejs\/[^"']*["'][^>]*>\s*<\/script>/gi, '');
      html = html.replace(/<head>/i, '<head>' + script);
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      return response.end(html);
    }
    if (/^\/assets\/(?:brand\/)?[\w.-]+$/.test(url.pathname) || url.pathname === '/site.webmanifest') {
      const filepath = path.join(root, url.pathname.slice(1));
      const mime = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' }[path.extname(filepath)] || 'application/octet-stream';
      response.setHeader('Content-Type', mime); return response.end(await fs.readFile(filepath));
    }
    response.writeHead(404); response.end('Preview route unavailable');
  } catch (error) { response.writeHead(500); response.end(String(error)); }
});
server.listen(port, '127.0.0.1', () => process.stdout.write('Local UI preview: http://127.0.0.1:' + port + '/preview\n'));
