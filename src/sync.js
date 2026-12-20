'use strict';
// Sincronização:
//  1) importa arquivos que já estão no Telegram (Mensagens Salvas, grupos, canais) para a unidade,
//     organizados em \Telegram\<conversa>\<Fotos|Vídeos|...>. Nada é reenviado: a unidade só aponta
//     para a mensagem original. Apagar na unidade NÃO apaga a mensagem original.
//  2) mescla o índice entre computadores (merge de 3 vias: base, local, remoto).
const path = require('path');
const { keyOf } = require('./index-store');

const PASTA_RAIZ = '/Telegram';

const CATEGORIAS = [
  ['照片', /^(jpe?g|png|gif|webp|bmp|heic|heif|tiff?|svg|ico|raw|cr2|nef|dng|psd)$/],
  ['视频', /^(mp4|mkv|avi|mov|wmv|flv|webm|m4v|3gp|ts|mts|m2ts|mpe?g|vob)$/],
  ['音乐', /^(mp3|wav|flac|aac|ogg|oga|opus|m4a|wma|aiff?|mid|midi)$/],
  ['文档', /^(pdf|docx?|xlsx?|xlsm|pptx?|txt|rtf|odt|ods|odp|csv|epub|mobi|azw3?|md|json|xml|html?|srt|ass)$/],
  ['程序', /^(exe|msi|msix|appx|apk|apks|xapk|apkm|aab|dmg|pkg|deb|rpm|appimage|bat|cmd|ps1|jar|sh|reg)$/],
  ['压缩包', /^(zip|rar|7z|tar|gz|tgz|bz2|xz|zst|iso|img|cab)$/],
];

// Folder names from Portuguese and English builds -> Chinese.
// Only the index is renamed: no message is re-uploaded, moved or deleted on Telegram.
const CATEGORIAS_ANTIGAS = {
  Fotos: '照片', 'Vídeos': '视频', 'Músicas': '音乐', Documentos: '文档', Programas: '程序', Compactados: '压缩包', Outros: '其他',
  Photos: '照片', Videos: '视频', Music: '音乐', Documents: '文档', Programs: '程序', Archives: '压缩包', Other: '其他',
};
const RE_CATEGORIA_ANTIGA = new RegExp('^' + PASTA_RAIZ + '/([^/]+)/(' + Object.keys(CATEGORIAS_ANTIGAS).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')$');

function categoria(nome, mime) {
  const ext = path.extname(nome || '').slice(1).toLowerCase();
  for (const [cat, re] of CATEGORIAS) if (re.test(ext)) return cat;
  const m = String(mime || '');
  if (m.startsWith('image/')) return '照片';
  if (m.startsWith('video/')) return '视频';
  if (m.startsWith('audio/')) return '音乐';
  if (/pdf|msword|officedocument|text\//.test(m)) return '文档';
  if (/android\.package|msdownload|x-msi/.test(m)) return '程序';
  if (/zip|rar|7z|compressed|tar/.test(m)) return '压缩包';
  return '其他';
}

/** Nome válido no Windows. */
function nomeSeguro(s, padrao) {
  let n = String(s || '').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '');
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(n)) n = '_' + n;
  if (!n) n = padrao || '未命名';
  if (n.length > 150) { const ext = path.extname(n).slice(0, 12); n = n.slice(0, 150 - ext.length) + ext; }
  return n;
}

const chaveDoRef = (ref) => (ref.type === 'self' ? 'self' : (ref.type === 'channel' ? 'c' : ref.type === 'chat' ? 'g' : 'u') + ref.id);
const chaveDaParte = (pt) => (pt.chat ? chaveDoRef(pt.chat) + ':' + pt.msgId : null);

/** Caminho livre: "foto.jpg", "foto (2).jpg", ... */
function caminhoLivre(index, p) {
  if (!index.get(p)) return p;
  const ext = path.posix.extname(p);
  const base = p.slice(0, p.length - ext.length);
  for (let i = 2; ; i++) { const c = `${base} (${i})${ext}`; if (!index.get(c)) return c; }
}

/**
 * Importa os arquivos novos das conversas marcadas.
 * @param tg TelegramStorage   @param index IndexStore   @param conversas lista de meta.sync.chats marcadas
 */
async function importarConversas(tg, index, conversas, { log, progresso, cancelado } = {}) {
  const conhecidas = new Set();
  for (const n of index.nodes.values()) if (n.type === 'file') for (const pt of n.parts || []) { const k = chaveDaParte(pt); if (k) conhecidas.add(k); }
  let total = 0;
  for (const c of conversas) {
    if (cancelado && cancelado()) break;
    const pasta = `${PASTA_RAIZ}/${nomeSeguro(c.title, 'Chat')}`;
    const ck = chaveDoRef(c.ref);
    let maior = c.lastId || 0, novos = 0, vistos = 0;
    if (progresso) progresso({ conversa: c.title, novos: 0, vistos: 0 });
    for await (const { msg, info } of tg.varrerMidia(c.ref, c.lastId || 0)) {
      if (cancelado && cancelado()) break;
      vistos++;
      maior = Math.max(maior, msg.id);
      if (!info || conhecidas.has(ck + ':' + msg.id)) continue;
      const dir = `${pasta}/${categoria(info.name, info.mime)}`;
      index.mkdirp(dir, true);
      const p = caminhoLivre(index, `${dir}/${nomeSeguro(info.name, 'file_' + msg.id)}`);
      const mtime = (msg.date || 0) * 1000 || Date.now();
      const tombAt = index.meta.tombstones?.[keyOf(p)] || 0;
      if (tombAt >= mtime) { conhecidas.add(ck + ':' + msg.id); continue; }
      const parte = { msgId: msg.id, size: info.size, chat: c.ref };
      if (info.thumb) parte.thumb = info.thumb;
      index.putFile(p, { size: info.size, parts: [parte], mtime });
      conhecidas.add(ck + ':' + msg.id);
      novos++; total++;
      if (progresso && novos % 10 === 0) progresso({ conversa: c.title, novos, vistos });
    }
    c.lastId = maior;
    c.sinc = Date.now();
    index.changed();
    if (log) log(`同步：${c.title} -> 新增 ${novos} 个文件。`);
  }
  return total;
}

/**
 * Renames legacy Portuguese category folders (\Telegram\<chat>\Fotos) to the English
 * ones. Idempotent: a second run finds nothing to do. Only index paths change, so no
 * file is re-uploaded and the Telegram messages stay where they are.
 */
function migrarCategorias(index, log) {
  const alvos = [];
  for (const n of index.nodes.values()) {
    if (n.type === 'dir' && RE_CATEGORIA_ANTIGA.test(n.path)) alvos.push(n.path);
  }
  let movidos = 0;
  for (const p of alvos) {
    const m = p.match(RE_CATEGORIA_ANTIGA);
    const novo = `${PASTA_RAIZ}/${m[1]}/${CATEGORIAS_ANTIGAS[m[2]]}`;
    if (index.get(novo)) { if (log) log(`分类迁移：保留 ${p}（${novo} 已存在）。`); continue; }
    try { index.move(p, novo); movidos++; }
    catch (e) { if (log) log(`分类迁移失败 ${p}：`, e.message); }
  }
  if (movidos && log) log(`分类迁移：已将 ${movidos} 个文件夹重命名为中文。`);
  return movidos;
}

// ---------- mesclagem entre computadores ----------
const assinatura = (n) => (!n ? null : n.type === 'dir' ? 'd' : JSON.stringify([n.size, n.parts, n.mtime]));

function mesclarMeta(base, local, remoto) {
  const out = { ...(remoto || {}), ...(local || {}) };
  const cb = base?.sync?.chats || {}, cl = local?.sync?.chats || {}, cr = remoto?.sync?.chats || {};
  const chats = {};
  for (const k of new Set([...Object.keys(cl), ...Object.keys(cr)])) {
    const l = cl[k], r = cr[k];
    let esc = !l ? r : !r ? l : (l.at || 0) >= (r.at || 0) ? l : r;
    esc = { ...esc, lastId: Math.max(l?.lastId || 0, r?.lastId || 0, cb[k]?.lastId || 0) };
    chats[k] = esc;
  }
  out.sync = { ...(remoto?.sync || {}), ...(local?.sync || {}), chats };
  // chave de criptografia: vale a mais nova (troca de senha feita em outro PC)
  if (local?.cifra || remoto?.cifra) out.cifra = (local?.cifra?.at || 0) >= (remoto?.cifra?.at || 0) ? (local?.cifra || remoto.cifra) : remoto.cifra;
  // pastas = canais: junta por canal (a mais recente vence; lastId = maior)
  const porCanal = new Map();
  for (const lado of [base?.pastas, remoto?.pastas, local?.pastas]) {
    for (const e of Object.values(lado || {})) {
      if (!e || !e.ref) continue;
      const id = String(e.ref.id);
      const atual = porCanal.get(id);
      const lastId = Math.max(atual?.lastId || 0, e.lastId || 0);
      porCanal.set(id, !atual || (e.at || 0) >= (atual.at || 0) ? { ...e, lastId } : { ...atual, lastId });
    }
  }
  const ids = new Set([...Object.values(local?.pastas || {}), ...Object.values(remoto?.pastas || {})].filter((e) => e && e.ref).map((e) => String(e.ref.id)));
  out.pastas = {};
  for (const id of ids) { const e = porCanal.get(id); out.pastas[keyOf(e.path)] = e; }
  return out;
}

const TOMBSTONE_TTL_MS = 30 * 24 * 3600 * 1000;

/** Merge de 3 vias dos índices (JSON de IndexStore.toJSON). Retorna {json, igualAoRemoto}. */
function mesclarIndices(base, local, remoto) {
  const mapa = (j) => new Map((j?.nodes || []).filter((n) => n.path !== '/').map((n) => [keyOf(n.path), n]));
  const B = mapa(base), L = mapa(local), R = mapa(remoto);
  const now = Date.now();
  const tl = local?.meta?.tombstones || {}, tr = remoto?.meta?.tombstones || {};
  const tombstones = {};
  for (const k of new Set([...Object.keys(tl), ...Object.keys(tr)])) {
    const at = Math.max(Number(tl[k]) || 0, Number(tr[k]) || 0);
    if (at > 0 && !(at > 1e12 && now - at > TOMBSTONE_TTL_MS)) tombstones[k] = at;
  }
  const out = new Map();
  for (const k of new Set([...L.keys(), ...R.keys()])) {
    const b = B.get(k), l = L.get(k), r = R.get(k);
    const sb = assinatura(b), sl = assinatura(l), sr = assinatura(r);
    let pega = null;
    if (l && r) pega = sl === sr ? l : sl === sb ? r : sr === sb ? l : ((r.mtime || 0) > (l.mtime || 0) ? r : l);
    else if (l) pega = b && sl === sb ? null : l;       // apagado no outro computador
    else pega = b && sr === sb ? null : r;              // apagado neste computador
    const tombAt = tombstones[k] || 0;
    if (pega && tombAt) {
      const nodeTime = Math.max(Number(pega.mtime) || 0, Number(pega.ctime) || 0);
      if (tombAt >= nodeTime) pega = null;
      else delete tombstones[k];
    }
    if (pega) out.set(k, pega);
  }
  const meta = mesclarMeta(base?.meta, local?.meta, remoto?.meta);
  if (Object.keys(tombstones).length) meta.tombstones = tombstones;
  else delete meta.tombstones;
  const nodes = [...out.values()];
  let igual = nodes.length === R.size && nodes.every((n) => assinatura(R.get(keyOf(n.path))) === assinatura(n));
  if (igual) igual = JSON.stringify(meta.sync?.chats || {}) === JSON.stringify(remoto?.meta?.sync?.chats || {}) && JSON.stringify(meta.pastas || {}) === JSON.stringify(remoto?.meta?.pastas || {}) && JSON.stringify(meta.cifra || null) === JSON.stringify(remoto?.meta?.cifra || null) && JSON.stringify(meta.tombstones || {}) === JSON.stringify(remoto?.meta?.tombstones || {});
  return {
    json: { app: 'xerife-teledisco', version: 1, rev: Math.max(local?.rev || 0, remoto?.rev || 0) + (igual ? 0 : 1), nodes, meta },
    igualAoRemoto: igual,
  };
}

/** Verifica no canal principal do TeleDisco se algum arquivo teve sua mensagem apagada no Telegram. */
async function reconciliarMensagensPrincipal(tg, index, log, apagarOrfas) {
  const itens = [];
  for (const n of index.nodes.values()) {
    if (n.type !== 'file') continue;
    for (const pt of n.parts || []) {
      if (!pt.chat && Number.isInteger(pt.msgId)) itens.push({ path: n.path, id: pt.msgId });
    }
  }
  if (!itens.length) return 0;
  const sumiram = new Set();
  for (let a = 0; a < itens.length; a += 100) {
    const lote = itens.slice(a, a + 100);
    const existe = await tg.mensagensExistem(null, lote.map((x) => x.id));
    lote.forEach((x, j) => { if (!existe[j]) sumiram.add(x.path); });
  }
  let removidos = 0;
  for (const p of sumiram) {
    if (!index.get(p)) continue;
    const restos = index.remove(p);
    removidos++;
    if (apagarOrfas && restos.length > 1) await apagarOrfas(restos).catch(() => {});
  }
  if (removidos && log) log(`主频道：Telegram 上已删除的 ${removidos} 个文件已从磁盘移除。`);
  return removidos;
}

module.exports = { importarConversas, mesclarIndices, migrarCategorias, reconciliarMensagensPrincipal, categoria, nomeSeguro, chaveDoRef, chaveDaParte, PASTA_RAIZ };
