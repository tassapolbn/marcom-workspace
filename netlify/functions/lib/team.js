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

function teamFrom(saved) {
  const names = saved.names || {}, positions = saved.positions || {}, before = saved.before || {};
  const nameOf = w => String(names[w] || '').trim() || (STANDARD[w] ? STANDARD[w].name : String(w || ''));
  const roleOf = w => String(positions[w] || '').trim() || (STANDARD[w] ? STANDARD[w].role : '');
  const namesBefore = w => (Array.isArray(before[w]) ? before[w] : []);
  const calledFrom = (w, i) => {
    const was = namesBefore(w);
    while (was[i] && was[i].same) i++;
    return was[i] ? was[i].name : nameOf(w);
  };
  /* The day ends in Bangkok; Netlify itself runs in UTC. */
  const momentOf = day => (day ? Date.parse(day + 'T23:59:59+07:00') : Infinity);
  const nameAt = (w, day) => {
    const at = momentOf(day);
    return calledFrom(w, namesBefore(w).findIndex(b => at <= b.until));
  };
  const nameWritten = (text, day) => {
    const name = String(text || '').trim(), at = momentOf(day), uses = [];
    ORDER.forEach(who => namesBefore(who).concat({ name: nameOf(who), until: Infinity }).forEach((b, i, all) => {
      if (b.name.toLowerCase() === name.toLowerCase()) uses.push({ who, i, since: i ? all[i - 1].until : 0, until: b.until });
    }));
    const use = uses.find(u => at > u.since && at <= u.until) || uses[uses.length - 1];
    return use && use.until < Infinity ? calledFrom(use.who, use.i) : name;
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
