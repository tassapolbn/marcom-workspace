/* The app's own functions for the names on what was written earlier (step 166), for the small pages of the other tests.
   Nobody has had another name before, unless the page of a test says so with memberBefore. */
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const from = html.indexOf('/* ---- What was written earlier (step 166) ----'), to = html.indexOf('function applyMemberNames(){');
if (from < 0 || to < from) throw new Error('the functions of step 166 are not where they were');
export const earlierNames = 'globalThis.memberBefore=globalThis.memberBefore||{};\n' + html.slice(from, to);
