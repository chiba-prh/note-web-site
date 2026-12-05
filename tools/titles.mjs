// タイトルを空のまま追加したサイトの、ページタイトルを取ってくる。
//
//   ページ（ローカルHTML）はブラウザの制限で他サイトのタイトルを読めないので、
//   毎日の thumbs.mjs の中でこのPCから直接サイトを見て <title> を取り、thumbs/titles.js に書く。
//   ページは次に開いたとき、タイトルが空のサイトにそれを入れて保存する（以後は普通に編集できる）。
//   thumbs/ は公開しない。
//
//   node tools/titles.mjs <URL>    そのURLのタイトルを表示（確認用）

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { stripTracking } from './url.mjs';

const MAX = 80;   // 長いタイトルはここで切る

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const unescapeHtml = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] !== '#') return ENTITIES[e.toLowerCase()] ?? m;
  const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  try { return String.fromCodePoint(code); } catch { return m; }
});

export function titleFromHtml(html) {
  const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (!m) return '';
  const t = unescapeHtml(m[1]).replace(/\s+/g, ' ').trim();
  return t.length > MAX ? t.slice(0, MAX - 1) + '…' : t;
}

// サイトを直接読んでタイトルを返す。取れなければ ''
export async function fetchTitle(url) {
  const res = await fetch(stripTracking(url), {
    redirect: 'follow', signal: AbortSignal.timeout(20000),
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36', 'Accept': 'text/html,*/*;q=0.8', 'Accept-Language': 'ja,en;q=0.8' },
  });
  if (!res.ok) return '';
  if (!/html|^$/i.test(res.headers.get('content-type') || '')) return '';
  const bytes = Buffer.from(await res.arrayBuffer()).subarray(0, 512 * 1024);
  // 文字コード：ヘッダー → HTML内の指定 → UTF-8 の順で決める
  const head = bytes.subarray(0, 4096).toString('latin1');
  const charset = (/charset=([\w-]+)/i.exec(res.headers.get('content-type') || '') || /<meta[^>]+charset=["']?([\w-]+)/i.exec(head) || [])[1] || 'utf-8';
  let html;
  try { html = new TextDecoder(charset).decode(bytes); } catch { html = new TextDecoder('utf-8').decode(bytes); }
  return titleFromHtml(html);
}

// タイトルが空のサイトの分を取り、file（thumbs/titles.js）に書く。新しく取れた件数と名前を返す。
export async function fillTitles(items, file) {
  let known = {};
  try { known = JSON.parse(/=\s*(\{[\s\S]*\})\s*;?\s*$/.exec(readFileSync(file, 'utf8'))[1]); } catch {}
  const next = {}, got = [];
  for (const i of items) {
    if (i.title || !/^[a-z0-9]+$/i.test(i.id) || !/^https?:/i.test(i.url)) continue;   // 自分で付けたタイトルには触らない
    const k = known[i.id];
    if (k && k.url === i.url && k.title) { next[i.id] = k; continue; }
    let title = '';
    try { title = await fetchTitle(i.url); } catch {}
    if (title) { next[i.id] = { url: i.url, title }; got.push(title); }
  }
  const text = '// tools/titles.mjs が自動で作るファイル。手で直さない。\nwindow.AUTO_TITLES = ' + JSON.stringify(next, null, 2) + ';\n';
  if (!existsSync(file) || readFileSync(file, 'utf8') !== text) writeFileSync(file, text);
  return got;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = process.argv[2];
  if (!url) { console.log('使い方: node tools/titles.mjs <URL>'); process.exitCode = 1; }
  else console.log((await fetchTitle(url)) || '（取れませんでした）');
}
