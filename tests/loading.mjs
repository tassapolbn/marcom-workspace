/* What a place says while its list is on its way, empty or refused (step 128), out of index.html, for a test
   that runs another piece of the page on its own: put `loading` before that piece. Every list has answered,
   unless the test gives its page answers of its own. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const between = (from, to) => {
  const a = html.indexOf(from), b = html.indexOf(to, a + 1);
  assert.ok(a >= 0 && b > a, 'missing between ' + from + ' and ' + to);
  return html.slice(a, b);
};
export const loading = 'globalThis.answers=globalThis.answers||new Proxy({},{has:()=>true,get:()=>true});globalThis.MEMBER_ORDER=globalThis.MEMBER_ORDER||["boss","dew","o","junior"];\n' + between('function docsOf(', '\n') + '\n' + between('function known(', '\n') + '\n'
  + between('function tasksAnswered(', 'function linksOf(') + between('/* ===== WHAT IS TO COME', 'function skeletonHTML(') + between('function eventGhosts(', '\n') + '\n';
