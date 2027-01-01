/* Who is who in the team: the names and positions as Boss has set them in the app (dept_settings/team, plan 28), for the
   Director's page and for the chat. Where nothing is set, or it cannot be read, the standard ones.
   nameAt and nameWritten give what was written earlier the right name for its day, exactly as the functions of the same
   name in index.html, where it is explained; tests/ui-step166.test.mjs asks both the same. */
const ORDER = ['boss', 'dew', 'o', 'junior'];
const STANDARD = {
  boss: { name: 'Boss', role: 'Marcom Manager' },
  dew: { name: 'Dew', role: 'Graphic Designer' },
  o: { name: 'O', role: 'Photographer & Video Editor' },
  junior: { name: 'Eye', role: 'Junior Events Coordinator' }
};

const KHUN = /^(?:khun\s+|k\.\s*|\u0e04\u0e38\u0e13(?![\u0e30-\u0e3a\u0e47-\u0e4e])\s*)/i;

function teamFrom(saved) {
  const names = saved.names || {}, positions = saved.positions || {}, before = saved.before || {};
  const nameOf = w => String(names[w] || '').trim().replace(/\s+/g, ' ') || (STANDARD[w] ? STANDARD[w].name : String(w || ''));
  const roleOf = w => String(positions[w] || '').trim() || (STANDARD[w] ? STANDARD[w].role : '');
  const namesBefore = w => (Array.isArray(before[w]) ? before[w] : []);
  const calledFrom = (w, i) => {
    const was = namesBefore(w);
    while (was[i] && was[i].same) i++;
    return was[i] ? was[i].name : nameOf(w);
  };
  /* A moment, or a day: it ends in Bangkok; Netlify itself runs in UTC. */
  const momentOf = when => {
    const at = typeof when === 'string' ? Date.parse(when.length === 10 ? when + 'T23:59:59+07:00' : when) : Number(when || NaN);
    return Number.isNaN(at) ? Infinity : at;
  };
  const nameAt = (w, when) => {
    const at = momentOf(when);
    return calledFrom(w, namesBefore(w).findIndex(b => at <= b.until));
  };
  const plain = s => s.trim().replace(/\s+/g, ' ').toLowerCase();
  const nameUse = (name, at) => {
    const all = [];
    ORDER.forEach(who => namesBefore(who).concat({ name: nameOf(who), until: Infinity }).forEach((b, i, was) => {
      const since = i ? was[i - 1].until : 0;
      if (plain(b.name) === plain(name) && at > since - 864e5) all.push({ who, i, since, until: b.until });
    }));
    const far = u => (at > u.until ? Math.min(at, 8e15) - u.until : at > u.since ? 0 : u.since - at + 1);
    return all.reduce((a, b) => (a && far(a) <= far(b) ? a : b), undefined);
  };
  const nameWritten = (text, when) => {
    const name = String(text || '').trim(), khun = (name.match(KHUN) || [''])[0], at = momentOf(when);
    const whole = nameUse(name, at), use = whole || (khun && nameUse(name.slice(khun.length), at));
    if (!use || use.until === Infinity) return name;
    const now = calledFrom(use.who, use.i);
    return (whole || KHUN.test(now) ? '' : khun) + now;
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
