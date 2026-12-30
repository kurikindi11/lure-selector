// ===== 釣行記録（スマホの中に保存。ルアー選定の点数には使わない） =====
// ルアーは「名前　カラー」の文字で保存する（手持ち一覧が変わっても記録がずれないように）
(function(){
  const KEY = 'lureLog.v1', BKEY = 'lureLog.lastBackup';
  const $ = id => document.getElementById(id);
  const root = $('logapp'); if (!root) return;

  // ---- タブ切り替え ----
  const tSel = $('t-sel'), tLog = $('t-log'), pSel = $('tab-sel'), pLog = $('tab-log');
  function showTab(log){
    tSel.setAttribute('aria-selected', String(!log)); tLog.setAttribute('aria-selected', String(log));
    pSel.hidden = log; pLog.hidden = !log;
    if (log) draw();
    window.scrollTo(0, 0);
  }
  tSel.onclick = () => showTab(false); tLog.onclick = () => showTab(true);

  // ---- 保存 ----
  function load(){ try { const d = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(d) ? d : []; } catch(e){ return []; } }
  function save(){ try { localStorage.setItem(KEY, JSON.stringify(trips)); } catch(e){ alertMsg('保存できませんでした。ブラウザの設定を確認してください。'); } }
  let trips = load();

  // ---- 選択肢 ----
  const TIDE = ['上げ', '下げ', '潮止まり'];
  const YN = ['あり', 'なし'];
  const BAIT = DIMS[5].opts.slice(0, 5).concat(['なし・不明']);
  const CASTS = ['アップ', 'クロス', 'ダウン'];
  const SPEED = ['デッドスロー', 'スロー', '普通', '速い'];
  const MINS = ['5分', '10分', '20分', '30分以上'];
  const RES = ['ヒット', 'バラし', 'バイト', 'チェイス', '無反応'];
  const LURE_OPTS = LURES.map(L => L.n + '　' + L.c);

  // ---- 入力中の状態 ----
  const pad = n => String(n).padStart(2, '0');
  const nowLocal = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  function autoTide(dt){
    try { if (typeof tideInfo !== 'function') return null; const t = tideInfo(new Date(dt)); return t && !t.out && t.state !== null ? t.state : null; } catch(e){ return null; }
  }
  function newTrip(){
    const last = trips[0];
    const dt = nowLocal();
    return {id: Date.now(), dt, place: last ? last.place : '阿賀野川河口', field: last ? last.field : 0, struct: null,
      t: null, l: null, f: null, w: null, tide: autoTide(dt), rain: null, bait: null, boil: null, memo: '', uses: []};
  }
  const blankUse = () => ({lure: null, cast: null, speed: null, min: null, res: null, size: '', memo: ''});
  let cur = null;          // 入力中・編集中の釣行（保存済みならidが一致）
  let use = blankUse();    // 入力中のルアー記録
  let useEdit = -1;        // 編集中のルアー記録の番号
  let msg = '';

  function alertMsg(t){ msg = t; draw(); }

  function chips(label, opts, val, onSet, key){
    return '<div class="row"><div class="row-h">' + label + '</div><div class="chips">' +
      opts.map((o, i) => '<button type="button" class="chip" data-k="' + key + '" data-i="' + i + '" aria-pressed="' + (val === i) + '">' + esc(o) + '</button>').join('') +
      '</div></div>';
  }
  const SETTERS = {};
  function reg(key, fn){ SETTERS[key] = fn; return key; }

  function useLine(u){
    const L = typeof u.lure === 'number' ? (LURE_OPTS[u.lure] || '（不明）') : (u.lure || '（不明）');
    const r = RES[u.res] || '';
    return esc(L) + '｜' + [CASTS[u.cast], SPEED[u.speed], MINS[u.min]].filter(Boolean).map(esc).join('・') +
      '｜<b>' + esc(r) + (u.size ? ' ' + esc(u.size) + 'cm' : '') + '</b>' + (u.memo ? '｜' + esc(u.memo) : '');
  }
  function tripHead(tr){
    const st = tr.field !== null && tr.struct !== null ? STRUCT[FIELDS[tr.field]][tr.struct].n : '';
    const c = [FIELDS[tr.field], st, DIMS[0].opts[tr.t], DIMS[1].opts[tr.l], '流れ' + (DIMS[2].opts[tr.f] || '—'), '風' + (DIMS[4].opts[tr.w] || '—'),
      TIDE[tr.tide], tr.rain === 0 ? '前日雨あり' : '', 'ベイト' + (BAIT[tr.bait] || '—'), tr.boil === 0 ? 'ボイルあり' : ''].filter(Boolean);
    return esc(tr.dt.replace('T', ' ')) + '　' + esc(tr.place) + '<div class="meta">' + c.map(esc).join('・') + (tr.memo ? '｜' + esc(tr.memo) : '') + '</div>';
  }

  // ---- バックアップ（メモアプリに貼れるテキスト） ----
  const MARK = '---LURE-LOG-DATA---';
  function exportText(){
    const lines = ['【釣行記録】' + new Date().toLocaleDateString('ja-JP') + ' 書き出し（' + trips.length + '釣行）', ''];
    trips.slice().reverse().forEach(tr => {
      lines.push(tripHead(tr).replace(/<div class="meta">/, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
      tr.uses.forEach(u => lines.push('・' + useLine(u).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')));
      lines.push('');
    });
    lines.push(MARK, JSON.stringify(trips));
    return lines.join('\n');
  }
  function lastBackupDays(){ const b = Number(localStorage.getItem(BKEY) || 0); return b ? Math.floor((Date.now() - b) / 86400000) : null; }

  // ---- 画面 ----
  function draw(){
    let h = '';
    const days = lastBackupDays();
    if (trips.length && (days === null || days >= 14)) h += '<div class="warnbar">' + (days === null ? 'まだ一度もバックアップしていません。' : '最後のバックアップから' + days + '日たちました。') + '下の「メモ用にコピー」でメモアプリに保存してください。</div>';

    if (!cur){
      h += '<button class="btn" id="lg-new" type="button" style="width:100%;margin-bottom:12px">＋ 新しい釣行を始める</button>';
    } else {
      const editing = trips.some(x => x.id === cur.id);
      h += '<div class="panel"><p class="ph">① 釣行の条件' + (editing ? '（編集中）' : '') + '</p>' +
        '<div class="row"><label class="row-h" for="lg-dt">日時</label><input class="inp" type="datetime-local" id="lg-dt" value="' + esc(cur.dt) + '"></div>' +
        '<div class="row"><label class="row-h" for="lg-place">場所</label><input class="inp" id="lg-place" value="' + esc(cur.place) + '"></div>' +
        chips('フィールド', FIELDS, cur.field, null, reg('field', v => { if (cur.field !== v) cur.struct = null; cur.field = v; })) +
        (cur.field !== null ? chips('地形', STRUCT[FIELDS[cur.field]].map(s => s.n), cur.struct, null, reg('struct', v => cur.struct = v)) : '') +
        chips('水色', DIMS[0].opts, cur.t, null, reg('t', v => cur.t = v)) +
        chips('光量', DIMS[1].opts, cur.l, null, reg('l', v => cur.l = v)) +
        chips('流れ', DIMS[2].opts, cur.f, null, reg('f', v => cur.f = v)) +
        chips('風', DIMS[4].opts, cur.w, null, reg('w', v => cur.w = v)) +
        chips('潮（日時から自動。違えば選び直す）', TIDE, cur.tide, null, reg('tide', v => cur.tide = v)) +
        chips('前日の雨', YN, cur.rain, null, reg('rain', v => cur.rain = v)) +
        chips('ベイト', BAIT, cur.bait, null, reg('bait', v => cur.bait = v)) +
        chips('ボイル', YN, cur.boil, null, reg('boil', v => cur.boil = v)) +
        '<div class="row"><label class="row-h" for="lg-tmemo">メモ（任意）</label><input class="inp" id="lg-tmemo" value="' + esc(cur.memo) + '"></div></div>';

      h += '<div class="panel"><p class="ph">② 投げたルアー（替えるたびに追加）</p>' +
        '<div class="row"><label class="row-h" for="lg-lure">ルアー</label><select class="inp" id="lg-lure"><option value="">選んでください</option>' +
          (use.lure && LURE_OPTS.indexOf(use.lure) < 0 ? '<option value="' + esc(use.lure) + '" selected>' + esc(use.lure) + '（手持ちから外れたルアー）</option>' : '') +
          LURE_OPTS.map(o => '<option value="' + esc(o) + '"' + (use.lure === o ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select></div>' +
        chips('投げる方向', CASTS, use.cast, null, reg('cast', v => use.cast = v)) +
        chips('巻く速さ', SPEED, use.speed, null, reg('speed', v => use.speed = v)) +
        chips('使った時間', MINS, use.min, null, reg('min', v => use.min = v)) +
        chips('結果', RES, use.res, null, reg('res', v => use.res = v)) +
        (use.res === 0 || use.res === 1 ? '<div class="row"><label class="row-h" for="lg-size">サイズ（cm）</label><input class="inp" id="lg-size" inputmode="numeric" value="' + esc(use.size) + '"></div>' : '') +
        '<div class="row"><label class="row-h" for="lg-umemo">メモ（任意）</label><input class="inp" id="lg-umemo" value="' + esc(use.memo) + '"></div>' +
        '<p class="err" id="lg-err" aria-live="polite">' + esc(msg) + '</p>' +
        '<button class="btn" id="lg-adduse" type="button" style="width:100%">' + (useEdit >= 0 ? 'このルアー記録を更新' : 'このルアーを記録に追加') + '</button>' +
        (useEdit >= 0 ? '<button class="btn sub2" id="lg-canceluse" type="button" style="margin-top:8px">編集をやめる</button>' : '') +
        (cur.uses.length ? '<div class="sub">この釣行の記録（' + cur.uses.length + '件）</div>' + cur.uses.map((u, i) =>
          '<div class="use"><span>' + useLine(u) + '</span><span style="white-space:nowrap"><button class="btn sub2" data-ue="' + i + '" type="button">編集</button> <button class="btn sub2" data-ud="' + i + '" type="button">削除</button></span></div>').join('') : '') +
        '</div>';

      h += '<div style="display:flex;gap:8px;margin-bottom:16px"><button class="btn" id="lg-savetrip" type="button" style="flex:1">釣行を保存して閉じる</button>' +
        '<button class="btn sub2" id="lg-canceltrip" type="button">' + (editing ? '閉じる' : '取り消す') + '</button></div>';
    }

    h += '<h2 style="margin-top:8px">📚 これまでの釣行（' + trips.length + '）</h2>';
    if (!trips.length) h += '<p class="empty">まだ記録がありません。</p>';
    else h += '<div class="card">' + trips.map((tr, ti) =>
      '<div class="trip"><div style="display:flex;justify-content:space-between;gap:8px"><div>' + tripHead(tr) + '</div>' +
      '<span style="white-space:nowrap"><button class="btn sub2" data-te="' + ti + '" type="button">編集</button> <button class="btn sub2" data-td="' + ti + '" type="button">削除</button></span></div>' +
      (tr.uses.length ? tr.uses.map(u => '<div class="use"><span>・' + useLine(u) + '</span></div>').join('') : '<div class="meta">ルアーの記録なし</div>') + '</div>').join('') + '</div>';

    h += '<details class="panel fold"><summary>💾 バックアップ・読み込み</summary>' +
      '<p class="meta">記録はこのスマホの中だけに保存されています。アプリのアイコンを削除すると消えるので、ときどき「メモ用にコピー」してメモアプリに貼っておいてください。ここに貼れば点数の見直しにも使えます。</p>' +
      '<button class="btn" id="lg-copy" type="button">メモ用にコピー</button> <span class="meta" id="lg-copied" aria-live="polite"></span>' +
      '<div class="row" style="margin-top:14px"><label class="row-h" for="lg-import">メモから戻す（コピーした全文を貼り付け）</label><textarea class="inp" id="lg-import" rows="4"></textarea></div>' +
      '<p class="err" id="lg-imperr" aria-live="polite"></p>' +
      '<button class="btn sub2" id="lg-doimport" type="button">読み込む（今の記録と置き換え）</button></details>';

    root.innerHTML = h;
    bind();
  }

  function readInputs(){
    if (!cur) return;
    const g = id => $(id);
    if (g('lg-dt')) { const nd = g('lg-dt').value || cur.dt; if (nd !== cur.dt){ cur.dt = nd; const a = autoTide(nd); if (a !== null) cur.tide = a; } }
    if (g('lg-place')) cur.place = g('lg-place').value.trim();
    if (g('lg-tmemo')) cur.memo = g('lg-tmemo').value.trim();
    if (g('lg-lure')) use.lure = g('lg-lure').value === '' ? null : g('lg-lure').value;
    if (g('lg-size')) use.size = g('lg-size').value.replace(/[^0-9.]/g, '');
    if (g('lg-umemo')) use.memo = g('lg-umemo').value.trim();
  }

  function bind(){
    root.querySelectorAll('button.chip').forEach(b => b.onclick = () => {
      readInputs(); const k = b.dataset.k, i = Number(b.dataset.i);
      const curVal = {field: cur.field, struct: cur.struct, t: cur.t, l: cur.l, f: cur.f, w: cur.w, tide: cur.tide, rain: cur.rain, bait: cur.bait, boil: cur.boil,
        cast: use.cast, speed: use.speed, min: use.min, res: use.res}[k];
      SETTERS[k](curVal === i ? null : i); msg = ''; draw();
    });
    const on = (id, fn) => { const e = $(id); if (e) e.onclick = fn; };
    on('lg-new', () => { cur = newTrip(); use = blankUse(); useEdit = -1; msg = ''; draw(); });
    on('lg-adduse', () => {
      readInputs();
      if (use.lure === null){ msg = 'ルアーを選んでください'; draw(); return; }
      if (use.res === null){ msg = '結果を選んでください'; draw(); return; }
      if (use.min === null){ msg = '使った時間を選んでください（無反応の記録に必要です）'; draw(); return; }
      const u = Object.assign({}, use);
      if (useEdit >= 0) cur.uses[useEdit] = u; else cur.uses.push(u);
      const keep = {lure: use.lure, cast: use.cast, speed: use.speed};
      use = Object.assign(blankUse(), useEdit >= 0 ? {} : {cast: keep.cast, speed: keep.speed});
      useEdit = -1; msg = ''; persistIfSaved(); draw();
    });
    on('lg-canceluse', () => { use = blankUse(); useEdit = -1; msg = ''; draw(); });
    root.querySelectorAll('[data-ue]').forEach(b => b.onclick = () => { readInputs(); useEdit = Number(b.dataset.ue); use = Object.assign(blankUse(), cur.uses[useEdit]); msg = ''; draw(); });
    root.querySelectorAll('[data-ud]').forEach(b => b.onclick = () => { readInputs(); if (!confirm('このルアー記録を削除しますか？')) return; cur.uses.splice(Number(b.dataset.ud), 1); useEdit = -1; use = blankUse(); persistIfSaved(); draw(); });
    on('lg-savetrip', () => {
      readInputs();
      if (!cur.place){ msg = '場所を入れてください'; draw(); return; }
      const i = trips.findIndex(x => x.id === cur.id);
      if (i >= 0) trips[i] = cur; else trips.unshift(cur);
      trips.sort((a, b) => b.dt < a.dt ? -1 : b.dt > a.dt ? 1 : 0);
      save(); cur = null; use = blankUse(); useEdit = -1; msg = ''; draw();
    });
    on('lg-canceltrip', () => { if (!trips.some(x => x.id === cur.id) && cur.uses.length && !confirm('この釣行は保存されていません。取り消しますか？')) return; cur = null; use = blankUse(); useEdit = -1; msg = ''; draw(); });
    root.querySelectorAll('[data-te]').forEach(b => b.onclick = () => { cur = JSON.parse(JSON.stringify(trips[Number(b.dataset.te)])); use = blankUse(); useEdit = -1; msg = ''; draw(); window.scrollTo(0, 0); });
    root.querySelectorAll('[data-td]').forEach(b => b.onclick = () => { if (!confirm('この釣行を記録ごと削除しますか？')) return; trips.splice(Number(b.dataset.td), 1); save(); draw(); });
    on('lg-copy', () => {
      const txt = exportText(), done = () => { localStorage.setItem(BKEY, String(Date.now())); const c = $('lg-copied'); if (c) c.textContent = 'コピーしました。メモアプリに貼り付けてください。'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, () => fallbackCopy(txt, done));
      else fallbackCopy(txt, done);
    });
    on('lg-doimport', () => {
      const ta = $('lg-import'), er = $('lg-imperr'); const raw = ta ? ta.value : '';
      const k = raw.indexOf(MARK);
      try {
        const data = JSON.parse(k >= 0 ? raw.slice(k + MARK.length) : raw);
        if (!Array.isArray(data)) throw 0;
        if (!confirm(data.length + '釣行を読み込みます。今の記録（' + trips.length + '釣行）は置き換わります。よろしいですか？')) return;
        trips = data; save(); draw();
      } catch(e){ if (er) er.textContent = '読み込めませんでした。「メモ用にコピー」した全文をそのまま貼り付けてください。'; }
    });
    const imp = $('lg-import'); if (imp) imp.oninput = () => { const er = $('lg-imperr'); if (er) er.textContent = ''; };
  }
  function persistIfSaved(){ const i = trips.findIndex(x => x.id === cur.id); if (i >= 0){ trips[i] = cur; save(); } }
  function fallbackCopy(txt, done){
    const ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.position = 'absolute'; ta.style.left = '-9999px';
    document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, txt.length);
    let ok = false; try { ok = document.execCommand('copy'); } catch(e){}
    document.body.removeChild(ta);
    if (ok) done(); else { const c = $('lg-copied'); if (c) c.textContent = 'コピーできませんでした。'; }
  }
  draw();
})();
