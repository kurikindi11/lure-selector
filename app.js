let field = null, struct = null, cast = 0, advOpen = false, tideOpen = false;
const sel = {};
const formEl = document.getElementById('form');

function chipRow(label, opts, get, set){
  const row = document.createElement('div'); row.className = 'row';
  row.innerHTML = '<div class="row-h">' + label + '</div>';
  const chips = document.createElement('div'); chips.className = 'chips';
  opts.forEach((o, i) => {
    const b = document.createElement('button');
    b.className = 'chip'; b.type = 'button'; b.textContent = o;
    b.setAttribute('aria-pressed', String(get() === i));
    b.onclick = () => { set(get() === i ? null : i); build(); render(); };
    chips.appendChild(b);
  });
  row.appendChild(chips); return row;
}
function build(){
  formEl.innerHTML = '';
  const p1 = document.createElement('div'); p1.className = 'panel';
  p1.innerHTML = '<p class="ph">① FIELD</p>';
  p1.appendChild(chipRow('フィールド', FIELDS, () => field, v => { if (field !== v) struct = null; field = v; }));
  if (field !== null) {
    p1.appendChild(chipRow('地形', STRUCT[FIELDS[field]].map(s => s.n), () => struct, v => struct = v));
  }
  formEl.appendChild(p1);

  const p2 = document.createElement('div'); p2.className = 'panel';
  p2.innerHTML = '<p class="ph">② CONDITIONS</p>';
  const dimRow = d => chipRow(d.label, d.opts,
    () => sel[d.k] === undefined ? null : sel[d.k], v => { if (v === null) delete sel[d.k]; else sel[d.k] = v; });
  DIMS.slice(0, 3).forEach(d => p2.appendChild(dimRow(d)));
  // 水深・風・ベイト・目的・投げる方向は、たたんでおく（開いた状態は作り直しても保つ）
  const adv = document.createElement('details'); adv.className = 'adv'; adv.open = advOpen;
  const nAdv = ['dp','w','b','g'].filter(k => sel[k] !== undefined).length + (cast ? 1 : 0);
  adv.innerHTML = '<summary>詳しい条件（水深・風・ベイト・目的・投げる方向）' + (nAdv ? '　' + nAdv + '件選択中' : '') + '</summary>';
  adv.addEventListener('toggle', () => { advOpen = adv.open; });
  [3, 4, 5, 6].forEach(i => adv.appendChild(dimRow(DIMS[i])));
  adv.appendChild(chipRow('投げる方向（任意）', CAST, () => cast, v => cast = v === null ? 0 : v));
  p2.appendChild(adv);
  formEl.appendChild(p2);
}
document.getElementById('reset').onclick = () => {
  field = null; struct = null; cast = 0;
  Object.keys(sel).forEach(k => delete sel[k]);
  build(); render();
};

function esc(t){return String(t).replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));}
function curStruct(){ return (field !== null && struct !== null) ? STRUCT[FIELDS[field]][struct] : null; }
function castScore(L){
  if (!cast) return 0;
  if (cast === 1) return L.g[2] + (L.wv <= 1 ? 2 : -1) + (L.main <= 1 ? 1 : 0);
  if (cast === 2) return 1 + Math.round(L.g[0] / 2);
  return L.f[2] + (L.wv >= 1 ? 1 : 0) + (L.main >= 2 ? 1 : 0);
}
function score(L){
  let total = 0, n = 0; const parts = [];
  DIMS.forEach(d => { if (sel[d.k] === undefined) return;
    const v = L[d.k][sel[d.k]]; total += v; n++; parts.push({label: d.opts[sel[d.k]], v}); });
  if (field !== null){ total += L.fl[field]; n++; }
  const st = curStruct();
  if (st){ st.need.forEach(([k, i, w]) => { total += L[k][i] * w; n += w; }); }
  total += castScore(L);
  return {total, n: Math.max(n, 1)};
}
function stars(s){ const k = Math.max(1, Math.min(5, Math.round(s.total / (3 * s.n) * 5)));
  return '★'.repeat(k) + '☆'.repeat(5 - k); }
function famScore(f){ const F = COLOR_FAM[f]; if (!F) return 0; let s = 0;
  ['t','l','b'].forEach(k => { if (sel[k] !== undefined) s += F[k][sel[k]]; }); return s; }
function condLine(){
  const xs = [];
  if (field !== null) xs.push(FIELDS[field]);
  const st = curStruct(); if (st) xs.push(st.n);
  DIMS.forEach(d => { if (sel[d.k] !== undefined) xs.push(d.opts[sel[d.k]]); });
  if (cast) xs.push(CAST[cast]);
  return xs.join(' × ');
}
function needLine(L){
  const ns = [];
  if (field !== null && L.fl[field] >= 2) ns.push(FIELD_NEED[field]);
  DIMS.forEach(d => { if (sel[d.k] !== undefined && L[d.k][sel[d.k]] >= 2) ns.push(NEED[d.k][sel[d.k]]); });
  const st = curStruct();
  if (st) st.need.forEach(([k, i]) => { if (L[k][i] >= 2 && NEED[k]) { const t = NEED[k][i]; if (ns.indexOf(t) < 0) ns.push(t); } });
  if (!ns.length) return '突出した強みはないが、選んだ条件全体で大きな弱点がない';
  return ns.slice(0, 3).join('、') + 'を満たせる';
}
function colorBlock(L){
  const own = L.fam.map(f => ({f, s: famScore(f)})).sort((a, b) => b.s - a.s);
  const all = Object.keys(COLOR_FAM).map(f => ({f, s: famScore(f)})).sort((a, b) => b.s - a.s);
  const max = Math.max(1, Math.abs(all[0].s));
  const st = v => { const k = Math.max(1, Math.min(5, Math.round(v / max * 5))); return '★'.repeat(k) + '☆'.repeat(5 - k); };
  const ownHtml = own.map(o => '<div class="ownc">' + esc(L.c) + '（' + esc(o.f) + '）　<span class="stars">' + st(o.s) + '</span></div>' +
    '<div class="meta">' + esc(COLOR_FAM[o.f].why) + '</div>').join('');
  const top = all.slice(0, 3).map(a => '<span class="famtag">' + esc(a.f) + ' ' + st(a.s) + '</span>').join('');
  return '<div class="col"><b class="meta">カラー</b>' + ownHtml +
    '<div class="meta" style="margin-top:6px">今の条件で強い系統</div><div class="fam">' + top + '</div></div>';
}
function castDir(L){
  if (cast) return CAST[cast];
  const st = curStruct();
  if (st) return st.dir;
  if (sel.f === 2) return L.main >= 2 ? 'クロス〜ダウンクロス' : 'アップクロス';
  return 'クロス';
}
// 速度：ルアーの種類を基準に、光量・水色・流れ・ベイト・目的・フィールドで前後させる（経験則）
const SPEED_SCALE = ['デッドスロー','スロー','スロー〜ミディアム','ミディアム','ミディアム〜速め'];
const SPEED_BASE = {top:3, minnow:2, deep:3, pencil:1, rb:2, vibe:3, metal:4, heavy:3, worm:2, wake:0};
function speedCalc(L){
  let v = SPEED_BASE[L.ty], why = [];
  if (sel.l === 2){ v -= 1; why.push('夜は見せる時間を長く'); }
  if (sel.l === 0 && sel.t === 0){ v += 1; why.push('昼のクリアは見切られる前に'); }
  if (sel.t === 2){ v -= 1; why.push('濁りは気づかせる間が要る'); }
  if (sel.f === 2){ v -= 1; why.push('流れが強い分、巻きは抑える'); }
  if (sel.f === 0){ v += 1; why.push('流れが弱いので自分から動かす'); }
  if (sel.b === 3 || sel.b === 0){ v -= 1; why.push('小さい・弱いベイトに合わせる'); }
  if (sel.b === 1){ v += 1; why.push('イワシは速い動きにも反応する'); }
  if (sel.b === 4){ v -= 1; why.push('落ち鮎はゆっくり流れる'); }
  if (sel.g === 0){ v += 1; why.push('広く探すので手返し重視'); }
  if (sel.g === 1 || sel.g === 2){ v -= 1; why.push('一点で見せる・流れに乗せる'); }
  if (field === 2){ v += 1; why.push('サーフは広く探る'); }
  if (field === 3 || field === 4){ v -= 1; why.push('狭い場所は丁寧に'); }
  const st = curStruct();
  if (st && /明暗|ヨレ|反転流|際/.test(st.n)){ v -= 1; why.push(st.n + 'は、ゆっくり通す'); }
  v = Math.max(0, Math.min(4, v));
  return {text: SPEED_SCALE[v], why: why.slice(0,3).join('、') || L.a[1] + 'が出る速度を基準に'};
}
function howto(L){
  const st = curStruct();
  const g1 = [
    ['キャスト方向', castDir(L)],
    ['通すコース', st ? st.course : (field !== null ? FIELDS[field] + 'の、流れや地形の変化を横切らせる' : '流れや地形の変化を横切らせる')],
    ['レンジ', L.a[0]],
  ];
  const g2 = [
    ['流し方', st ? st.drift : (L.ty === 'minnow' || L.ty === 'pencil' || L.ty === 'wake' ? '流れに乗せ、ラインを張りすぎない' : 'レンジをキープして横に引く')],
    ['ラインの操作', DRIFT[L.ty]],
  ];
  const sp = speedCalc(L);
  const g3 = [
    ['速度', sp.text + '（' + sp.why + '）。反応がなければ、速い・遅いの両方を試す'],
    ['アクション', ACT[L.ty]],
  ];
  const blk = (title, rows) => '<div class="sub">' + title + '</div><ul class="flow">' +
    rows.map(r => '<li><span class="fk">' + r[0] + '</span><span>' + esc(r[1]) + '</span></li>').join('') + '</ul>';
  return '<div class="card"><div class="meta">' + esc(L.n) + '　' + esc(L.c) + '</div>' +
    blk('どこへ、どう通すか【経験則】', g1) + blk('どう流すか【経験則】', g2) + blk('速度・アクション【経験則】', g3) +
    '<div class="meta" style="margin-top:8px">レンジはメーカーなどの仕様・表示を基準とした目安で、実釣時の実レンジを保証するものではありません。キャスト方向・コース・流し方・速度・アクションは、経験則に基づく選定の目安です。</div></div>';
}
function firstCard(x, needDeep){
  const L = x.L;
  const v = [L.a[0], L.a[1] + '（' + WAVE[L.wv] + '）', L.a[2], L.a[3]];
  return '<div class="card first">' +
    '<div class="card-top"><div class="name">' + esc(L.n) + '</div><div class="stars">' + stars(x.s) + '</div></div>' +
    '<div class="meta">' + esc(L.c) + '　' + (L.wt ? esc(L.wt) + '　' : '') + RANGE[L.main] + '</div>' +
    '<div class="reason"><b>選定理由</b>' +
      '<div class="step s1">' + esc(condLine()) + '</div><div class="arrow">↓</div>' +
      '<div class="step">' + esc(needLine(L)) + '</div><div class="arrow">↓</div>' +
      '<div class="step s3">' + esc(L.n) + ' を選定</div>' +
      '<div class="meta" style="margin-top:6px">' + (needDeep ? 'レンジを下げる条件（目的または深場）があるため、全体から選んでいます。' : '基本は表層〜シャローのミノー系から入ります。反応がなければ、下の「反応がなかったら」でレンジを下げます。') + '</div></div>' +
    '<div class="sub">この1本を選んだ理由</div>' +
    '<div class="kv">' + ATTR_LABEL.map((k, i) => '<div><span class="k">' + k + '</span><span>' + esc(v[i]) + '</span></div>').join('') + '</div>' +
    '<div class="kv"><div><span class="k">得意</span><span>' + esc(L.good) + '</span></div>' +
    '<div><span class="k bad">弱点</span><span class="bad">' + esc(L.weak) + '</span></div></div>' +
    colorBlock(L) + '</div>';
}

function render(){
  const resEl = document.getElementById('results'), howEl = document.getElementById('howto'), rotEl = document.getElementById('rotation');
  if (field === null && !Object.keys(sel).length){
    resEl.innerHTML = '<div class="empty">フィールドか条件を1つ以上選んでください。</div>';
    howEl.innerHTML = ''; rotEl.innerHTML = '<li class="empty">条件を選ぶと表示されます。</li>';
    document.getElementById('toppick').innerHTML = ''; return;
  }
  const ranked = LURES.map(L => ({L, s: score(L)})).sort((a, b) => b.s.total - a.s.total || a.L.main - b.L.main);
  // 基本はミノー系（表層〜シャロー）から入る。レンジを下げる必要がある時だけ、全体から選ぶ
  const needDeep = sel.g === 3 || sel.dp === 2;
  const pool = needDeep ? ranked : ranked.filter(y => y.L.main <= 1);
  const first = pool[0] || ranked[0];
  resEl.innerHTML = firstCard(first, needDeep);
  document.getElementById('toppick').innerHTML = '<span>🎯 ' + esc(first.L.n) + '<span class="meta" style="color:inherit;opacity:.85">　' + esc(first.L.c) + '</span></span><span class="tp-s">' + stars(first.s) + ' ↓</span>';
  howEl.innerHTML = howto(first.L);

  const used = new Set([first.L.n]);
  const take = fn => { const x = ranked.find(y => !used.has(y.L.n) && fn(y)); if (x) used.add(x.L.n); return x; };
  const F = first.L, deeper = F.main <= 1, bigger = F.sz <= 1;
  const steps = [];
  const r1 = take(y => deeper ? y.L.main >= Math.max(2, F.main + 1) : y.L.main <= F.main - 1);
  if (r1) steps.push({c: deeper ? 'レンジを下げる' : 'レンジを上げる',
    d: '同じコースを10〜15分通して反応がない時。魚が浮いていない可能性がある', why: r1.L.a[0] + 'を通せる', x: r1});
  const r2 = take(y => bigger ? y.L.sz > F.sz : y.L.sz < F.sz);
  if (r2) steps.push({c: bigger ? 'シルエットを大きくする' : 'シルエットを小さくする',
    d: '出るが乗らない、追うだけで食わない時。ベイトのサイズが合っていない可能性がある', why: r2.L.a[2] + 'に変える', x: r2});
  const r3 = take(y => Math.abs(y.L.wv - F.wv) >= 1 && y.L.main === F.main) || take(y => Math.abs(y.L.wv - F.wv) >= 2);
  if (r3) steps.push({c: F.wv >= 1 ? '波動を弱くする' : '波動を強くする',
    d: 'スレている、または気づかれていないと感じた時', why: r3.L.a[1] + '（' + WAVE[r3.L.wv] + '）に変える', x: r3});
  const r4 = take(y => !y.L.fam.some(f => F.fam.includes(f)));
  if (r4) steps.push({c: 'カラーの系統を変える',
    d: 'レンジもシルエットも合っているはずなのに出ない時', why: F.fam[0] + ' から ' + r4.L.fam[0] + ' へ', x: r4});

  rotEl.innerHTML = steps.map((s, i) =>
    '<li><div class="chg">' + ['①','②','③','④'][i] + ' ' + esc(s.c) + '</div>' +
    '<div class="meta">' + esc(s.d) + '</div>' +
    '<div class="nextlure">→ <b>' + esc(s.x.L.n) + '</b><span class="meta">　' + esc(s.x.L.c) + '　' + RANGE[s.x.L.main] + '</span></div>' +
    '<div class="meta">' + esc(s.why) + '</div></li>').join('') +
    '<li class="meta">ルアーを替える前に、引く速さとコース（流れの上・横切り・下）を変えるのも一手です。魚の鼻先にルアーを置くつもりで、キャスト地点をアップ → クロス → ダウンと少しずつ刻んでいきます。</li>';
}
build();
render();
(function(){
  const tp = document.getElementById('toppick'); if (!tp) return;
  const go = () => { const r = document.getElementById('results'); if (r && r.scrollIntoView) r.scrollIntoView({behavior: 'smooth', block: 'start'}); };
  tp.onclick = go; tp.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
})();

// BOX一覧（手持ちの確認用）
(function(){
  const el = document.getElementById('boxlist'); if (!el) return;
  const names = ['表層','シャロー','中層','ボトム'];
  el.innerHTML = '<div class="card">' + names.map((nm, r) => {
    const xs = LURES.filter(L => L.main === r);
    if (!xs.length) return '';
    return '<div class="sub">' + nm + '（' + xs.length + '本）</div><ul class="flow">' +
      xs.map(L => '<li><span class="fk" style="min-width:12em;color:var(--ink)">' + esc(L.n) + '</span><span>' + esc(L.c) + (L.wt ? '　' + esc(L.wt) : '') + '</span></li>').join('') + '</ul>';
  }).join('') + '<div class="meta" style="margin-top:8px">合計 ' + LURES.length + ' 本。ここにあるルアーだけが、判定の候補です。</div></div>';
  const sm = document.getElementById('boxsum'); if (sm) sm.textContent = '📦 手持ちルアー（' + LURES.length + '本）・水深図';
})();

// ===== 潮汐（参考表示のみ。ルアー選定の点数には使わない）。tide.js が無くても本体は動く =====
function tideKey(d){ const p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
function tideEvents(now){
  // 前日・当日・翌日の満潮・干潮を、時刻順の1本の並びにする（日付またぎ対策）
  const evs = [];
  [-1, 0, 1].forEach(off => {
    const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + off);
    const day = TIDE_DATA.days[tideKey(d)]; if (!day) return;
    [['hi', '満潮'], ['lo', '干潮']].forEach(([k, label]) => day[k].forEach(s => {
      const [tm, cm] = s.split('/'); const [h, m] = tm.split(':').map(Number);
      evs.push({t: d.getTime() + (h * 60 + m) * 60000, type: k, label, tm, cm: Number(cm)});
    }));
  });
  return evs.sort((x, y) => x.t - y.t);
}
function tideInfo(now){
  if (typeof TIDE_DATA === 'undefined') return null;
  const today = TIDE_DATA.days[tideKey(now)];
  if (!today) return {out: true};
  const tmr = new Date(now); tmr.setDate(tmr.getDate() + 1);
  const next = TIDE_DATA.days[tideKey(tmr)];
  const hh = now.getHours(), mm = now.getMinutes();
  const a = today.h[hh], b = hh < 23 ? today.h[hh + 1] : (next ? next.h[0] : a);
  const level = Math.round(a + (b - a) * mm / 60);
  // 満潮・干潮の時刻で判定：前後30分は潮止まり付近、干潮→満潮は上げ潮、満潮→干潮は下げ潮
  const evs = tideEvents(now), t0 = now.getTime(), W = 30 * 60000;
  let prevEv = null, nextEv = null;
  evs.forEach(e => { if (e.t <= t0) prevEv = e; else if (!nextEv) nextEv = e; });
  let state = null, near = null;
  const close = [prevEv, nextEv].filter(e => e && Math.abs(e.t - t0) <= W);
  if (close.length){ state = 2; near = close.sort((x, y) => Math.abs(x.t - t0) - Math.abs(y.t - t0))[0]; }
  else if (prevEv) state = prevEv.type === 'lo' ? 0 : 1;
  else if (nextEv) state = nextEv.type === 'hi' ? 0 : 1;
  const range = Math.max(...today.h) - Math.min(...today.h);
  return {today, next, level, state, near, nextEv, range, hh, mm};
}
function tideSvg(h, hh, mm){
  const W = 300, H = 70, mn = Math.min(...h) - 2, mx = Math.max(...h) + 2;
  const x = i => i / 23 * W, y = v => H - (v - mn) / (mx - mn) * H;
  const pts = h.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ');
  const nx = x(hh + mm / 60).toFixed(1);
  return '<svg viewBox="0 0 ' + W + ' ' + (H + 14) + '" style="width:100%;max-width:420px;display:block;margin-top:6px" role="img" aria-label="今日の潮位グラフ">' +
    '<polyline points="' + pts + '" fill="none" stroke="var(--good)" stroke-width="2"/>' +
    '<line x1="' + nx + '" y1="0" x2="' + nx + '" y2="' + H + '" stroke="var(--accent)" stroke-width="2"/>' +
    [0, 6, 12, 18, 23].map(i => '<text x="' + Math.min(x(i), W - 12).toFixed(1) + '" y="' + (H + 12) + '" font-size="10" fill="var(--sub)">' + i + '時</text>').join('') +
    '</svg>';
}
function renderTide(){
  const el = document.getElementById('tidebox'); if (!el) return;
  const t = tideInfo(new Date());
  if (!t){ el.innerHTML = ''; return; }
  const src = '<p class="meta" style="margin:6px 0 12px">出典：気象庁「潮位表」（新潟西港・新潟東港の推算潮位）／データ期間：' +
    esc(TIDE_DATA.from) + '〜' + esc(TIDE_DATA.to) + '</p>';
  if (t.out){
    el.innerHTML = '<details class="panel fold"><summary>🌊 潮汐：データ期間外（tide.js の更新が必要）</summary><p class="meta">ルアー選定はそのまま使えます。</p>' + src + '</details>';
    return;
  }
  const fmt = arr => arr.length ? arr.map(s => { const [tm, cm] = s.split('/'); return tm + '（' + cm + 'cm）'; }).join('　') : 'なし';
  const STATE = ['上げ潮', '下げ潮', '潮止まり付近'];
  const stateTxt = t.state === null ? '—' : STATE[t.state];
  const sub = t.state === 2 && t.near ? t.near.label + ' ' + t.near.tm + ' の前後30分'
            : (t.nextEv ? '次は ' + t.nextEv.label + ' ' + t.nextEv.tm : '');
  el.innerHTML = '<details class="panel fold"' + (tideOpen ? ' open' : '') + '><summary>🌊 ' + stateTxt + '　' + t.level + 'cm　<span class="meta">' + esc(sub) + '（参考）</span></summary>' +
    '<div class="meta">阿賀野川河口付近：近隣2地点（新潟西港・東港）から算出した参考値</div>' +
    '<div style="display:flex;flex-wrap:wrap;gap:6px 18px;align-items:baseline;margin-top:6px">' +
      '<div><span class="meta">今の潮位</span> <b style="font-size:20px">' + t.level + 'cm</b></div>' +
      '<div><span class="meta">潮の動き</span> <b style="font-size:18px;color:var(--accent)">' + stateTxt + '</b> <span class="meta">' + esc(sub) + '</span></div>' +
      '<div class="meta">今日の潮位差 ' + t.range + 'cm</div>' +
    '</div>' +
    tideSvg(t.today.h, t.hh, t.mm) +
    '<div class="kv"><div><span class="k">満潮</span><span>' + fmt(t.today.hi) + '</span></div>' +
    '<div><span class="k">干潮</span><span>' + fmt(t.today.lo) + '</span></div>' +
    (t.next ? '<div><span class="k">明日の満潮</span><span>' + fmt(t.next.hi) + '</span></div><div><span class="k">明日の干潮</span><span>' + fmt(t.next.lo) + '</span></div>' : '') +
    '</div>' +
    '<p class="meta" style="margin:8px 0 0">潮はルアー選定の点数には使っていません。新潟は潮位差が数十cmと小さく、河口の流れは川の流量・雨・放流の影響が大きいので、流れは現場で見て選んでください。潮止まりの判定（満潮・干潮の前後30分）も目安で、流れが止まることを保証するものではありません。</p>' +
    src + '</details>';
  const d = el.querySelector('details'); if (d) d.addEventListener('toggle', () => { tideOpen = d.open; });
}
renderTide();
setInterval(renderTide, 10 * 60 * 1000);

// ===== 水深別ルアーローテーション（手持ちの目安。判定の点数には使わない） =====
(function(){
  const box = document.getElementById('boxlist'); if (!box || !box.insertAdjacentElement) return;
  const G = [
    ['0〜30cm','表層','#378ADD',[['GIANT DOG-X SW',0,10],['カゲロウ124F',0,30],['komomo SF-125',0,30],['iBORN 118F shallow',5,30]]],
    ['30〜50cm','シャロー','#1D9E75',[['スネコン90S',0,40,80],['ブローウィン125F-Slim',10,50],['YOICHI 99 LIGHT',10,50,80],['スネコン130S',10,50,100],['スカーナッシュ140F',20,60],['komomo 125 counter',30,60,100],['かっ飛び棒130BR',0,60,150]]],
    ['40〜80cm','ミドルシャロー','#BA7517',[['kosuke 85F',30,70],['サイレントアサシン99F キャンディ',30,70],['サイレントアサシン99F Nボラ',30,70],['kosuke 110F',40,80],['サスケ真烈波140',30,80],['sasuke 140 裂波',30,80]]],
    ['70〜120cm前後','中層','#D85A30',[['sasuke 120S 裂風',70,100],['sasuke 140S 裂風',70,120],['邪道スーサン',30,100,130],['ローリングベイト77',50,150],['レンジバイブ70ES',50,200]]],
    ['100cm〜ボトム','ボトム','#7F77DD',[['VJ-16',80,200],['鉄PAN 14g',80,200],['鉄PAN 20g',100,200],['鉄PAN 26g',100,200],['レビン ミニヘビー',100,200],['ナレージ65',100,200],['ジョルティ15g',100,200],['サリュー30g',100,200]]]
  ];
  const p = v => v / 200 * 100;
  if (!document.getElementById('dz-style')){
    const st = document.createElement('style'); st.id = 'dz-style';
    st.textContent = '.dz-row{display:grid;grid-template-columns:minmax(0,13em) minmax(0,1fr);gap:10px;align-items:center;min-height:24px}' +
      '.dz-nm{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.dz-tr{position:relative;height:10px;background:rgba(128,128,128,.15);border-radius:5px}' +
      '.dz-ax{position:relative;height:16px}' +
      '@media (max-width:560px){.dz-row{grid-template-columns:minmax(0,1fr);gap:3px;margin-bottom:7px}.dz-sp{display:none}.dz-nm{white-space:normal}}';
    document.head.appendChild(st);
  }
  let h = '<div class="sub">水深別ルアーローテーション</div>' +
    '<div class="meta">水面から深い方向へ探るイメージ（手持ち' + LURES.length + '本・目盛りはcm）</div>' +
    '<div class="meta" style="display:flex;flex-wrap:wrap;gap:4px 14px;margin:6px 0">' +
      '<span><span style="display:inline-block;width:16px;height:8px;border-radius:4px;background:#878787"></span> 主なレンジ</span>' +
      '<span><span style="display:inline-block;width:16px;height:8px;border-radius:4px;background:#878787;opacity:.3"></span> 沈めて届くレンジ（シンキング）</span></div>' +
    '<div class="dz-row"><span class="dz-sp"></span><div class="meta dz-ax">' +
      [0,50,100,150,200].map(v => '<span style="position:absolute;left:' + p(v) + '%;transform:translateX(-' + (v === 200 ? 100 : v ? 50 : 0) + '%)">' + (v === 200 ? '200〜' : v) + '</span>').join('') + '</div></div>';
  G.forEach(([rg, lb, c, items]) => {
    h += '<div style="display:flex;align-items:baseline;gap:10px;margin:14px 0 6px"><b>' + rg + '</b><span class="meta">' + lb + '</span></div>';
    items.forEach(([n, a, b, e]) => {
      h += '<div class="dz-row"><span class="dz-nm">' + esc(n) + '</span><div class="dz-tr">' +
        (e ? '<div style="position:absolute;top:0;height:10px;border-radius:0 5px 5px 0;opacity:.3;left:' + p(b) + '%;width:' + p(e - b) + '%;background:' + c + '"></div>' : '') +
        '<div style="position:absolute;top:0;height:10px;border-radius:5px;left:' + p(a) + '%;width:' + Math.max(p(b - a), 2) + '%;background:' + c + '"></div></div></div>';
    });
  });
  h += '<div class="meta" style="margin-top:10px">※実釣での使い分けを整理した目安です。メーカーの公表レンジと実際の水深は同じ意味ではありません。流れの強さ・巻き速度・ラインの角度で変わります。</div>';
  const card = document.createElement('div'); card.className = 'card'; card.style.marginTop = '4px'; card.innerHTML = h;
  box.insertAdjacentElement('afterend', card);
})();
