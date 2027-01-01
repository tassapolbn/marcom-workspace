/* Who is who in the team: the names and positions as Boss has set them in the app (dept_settings/team, plan 28), for the
   Director's page and for the chat. Where nothing is set, or it cannot be read, the standard ones.
   nameAt and nameWritten give what was written earlier the right name for its day, exactly as the functions of the same
   name in index.html, where it is explained; tests/ui-step167.test.mjs asks both the same. */
const ORDER = ['boss', 'dew', 'o', 'junior'];
const STANDARD = {
  boss: { name: 'Boss', role: 'Marcom Manager' },
  dew: { name: 'Dew', role: 'Graphic Designer' },
  o: { name: 'O', role: 'Photographer & Video Editor' },
  junior: { name: 'Eye', role: 'Junior Events Coordinator' }
};

/* "Khun" in front of a name, and what stands between several names. */
const KHUN = /^(?:khun\s+|k\.\s*|\u0e04\u0e38\u0e13(?![\u0e30-\u0e3a\u0e47-\u0e4e])\s*)/i;
const BETWEEN = /(\s*[,;/&+]\s*(?:(?:and|or)\s+)?|\s+(?:and\s*\/\s*or|and|or|with)\s+|\s*(?:\u0e41\u0e25\u0e30|\u0e01\u0e31\u0e1a|\u0e2b\u0e23\u0e37\u0e2d)\s*)/i;

function teamFrom(saved) {
  const names = saved.names || {}, positions = saved.positions || {}, before = saved.before || {};
  const nameOf = w => String(names[w] || '').trim().replace(/\s+/g, ' ') || (STANDARD[w] ? STANDARD[w].name : String(w || ''));
  const roleOf = w => String(positions[w] || '').trim() || (STANDARD[w] ? STANDARD[w].role : '');
  const namesBefore = w => (Array.isArray(before[w]) ? before[w] : []);
  /* What somebody was called in the end. */
  const calledFrom = (w, i) => {
    const was = namesBefore(w);
    while (was[i] && was[i].same) i++;
    return was[i] ? was[i].name : nameOf(w);
  };
  /* A moment, also a time stamp of the database, or a day: it ends in Bangkok; Netlify itself runs in UTC. */
  const momentOf = when => {
    const at = typeof when === 'string' ? Date.parse(when.length === 10 ? when + 'T23:59:59+07:00' : when) : Number(when && when.toMillis ? when.toMillis() : when || NaN);
    return Number.isNaN(at) ? Infinity : at;
  };
  const nameAt = (w, when) => {
    const at = momentOf(when);
    return calledFrom(w, namesBefore(w).findIndex(b => at <= b.until));
  };
  const plain = s => s.trim().replace(/\s+/g, ' ').toLowerCase(), bare = s => plain(s).replace(KHUN, '') || plain(s);
  const nameUse = (name, at, w) => {
    const all = [];
    ORDER.filter(who => !w || who === w).forEach(who => namesBefore(who).concat({ name: nameOf(who), until: Infinity }).forEach((b, i, was) => {
      const since = i ? was[i - 1].until : 0, far = at > b.until ? Math.min(at, 8e15) - b.until : at > since ? 0 : since - at + 1;
      if (bare(b.name) === bare(name) && at > since - 864e5) all.push({ who, i, until: b.until, far, other: plain(b.name) !== plain(name) });
    }));
    return all.sort((a, b) => a.far - b.far || a.other - b.other)[0];
  };
  const nameWritten = (text, when, w) => {
    const name = String(text || '').trim(), parts = name.split(BETWEEN), each = Array.isArray(w);
    if (each && parts.length !== 2 * w.length - 1) return nameWritten(text, when);
    const use = !each && nameUse(name, momentOf(when), w), now = use && calledFrom(use.who, use.i);
    if (use) return use.until === Infinity ? name : (use.other && !KHUN.test(now) ? (name.match(KHUN) || [''])[0] : '') + now;
    if (parts.length < 2 || (w && !each)) return name;
    return parts.map((part, i) => {
      const by = (each && w[i / 2]) || {};
      return i % 2 ? part : nameWritten(part, by.at || when, by.who);
    }).join('');
  };
  return { nameOf, roleOf, nameAt, nameWritten };
}

async function readTeam(db) {
  try {
    const doc = await db.collection('dept_settings').doc('team').get();
    return teamFrom((doc.exists && doc.data()) || {});
  } catch (e) {
    console.error('[team] the names and positions could not be read', e);
    return teamFrom({});
  }
}

/* The letter of a name in its mark. A Thai name may begin with a vowel that is written first: then it is its first
   consonant. */
function initialOf(name) {
  return (Array.from(String(name || '').replace(/^[\s\u0E40-\u0E44]+/, ''))[0] || '').toLocaleUpperCase();
}

module.exports = { ORDER, teamFrom, readTeam, initialOf };
