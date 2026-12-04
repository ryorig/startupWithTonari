// =====================================================================
//  発表タブ: 1画面で 3台同時 / 1号機 / 2号機 / 3号機 を動かし、連結器のサーボも操作できる。
//  動きを「記録」して名前を付けて保存し、いつでも「再生」で同じ動きをくり返せる。
//
//  記録するもの: 各機体の左右モーター指令 (20Hz で変化があったときだけ) と、サーボのロック/解除。
//  ※ 位置を測っているわけではないので、再生前に記録したときと同じ位置・向きに置くこと。
//
//  index.html のグローバル (robots, N, COLORS, pads, makePad, keyVec, KEYSETS, couplerHook, gp, toast, sfx) を使用
// =====================================================================
(() => {
  const KEY = 'swarmbot-shows-v1';
  const ALL = N;                                   // pads[N] = 3台同時用のスティック
  pads.push({ sx: 0, sy: 0, dx: 0, dy: 0 });
  const KEYMAP = [KEYSETS[1], KEYSETS[2], KEYSETS[3]];   // 1号機 WASD / 2号機 IJKL / 3号機 TFGH、3台同時は矢印
  const $ = id => document.getElementById(id);

  let shows = [];
  try { shows = JSON.parse(localStorage.getItem(KEY)) || []; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(shows)); } catch (e) { alert('保存できませんでした: ' + e.message); } };

  let rec = null;        // { t0, frames: [{t, c}], events: [{t, i, k}], last }
  let play = null;       // { show, t0, fi, ei, countdownUntil }
  const servoState = robots.map(() => null);

  // ---------- スティックの値 → 左右の指令 ----------
  function vecOf(i, keyset) {
    const p = pads[i];
    let x = p.sx, y = p.sy;
    if (p.dx || p.dy) { x = p.dx; y = p.dy; }
    if (keyset) { const [kx, ky] = keyVec(keyset); if (kx || ky) { x = kx; y = ky; } }
    if (Math.abs(x) === 1 && Math.abs(y) === 1) x *= 0.5;
    return [x, y];
  }
  function mixS(x, y) {
    if (Math.hypot(x, y) < 0.12) return [0, 0];
    let l = y + x, r = y - x;
    const m = Math.max(1, Math.abs(l), Math.abs(r)); l /= m; r /= m;
    const k = 255 * Math.min(1, (+$('shSpeed').value || 70) / 100 * (window.gp?.mul || 1));
    return [Math.round(l * k), Math.round(r * k)];
  }

  // ---------- 20Hz の送信ループから呼ばれる ----------
  let lastCmds = robots.map(() => [0, 0]);
  function tick() { const c = tick0(); lastCmds = c; return c; }
  function tick0() {
    const now = performance.now();
    if (play) return playTick(now);
    let all = vecOf(ALL, KEYSETS[0]);
    if (window.gp?.active) all = [gp.x, gp.y];
    const cmds = robots.map((_, i) => {
      const v = vecOf(i, KEYMAP[i]);
      return mixS(...(Math.hypot(...v) > 0.12 ? v : all));
    });
    if (rec) recordFrame(now, cmds);
    return cmds;
  }

  // ---------- 記録 ----------
  function recordFrame(now, cmds) {
    const key = JSON.stringify(cmds);
    if (key !== rec.last) { rec.frames.push({ t: Math.round(now - rec.t0), c: cmds.map(c => c.slice()) }); rec.last = key; }
    $('shRecTime').textContent = fmt(now - rec.t0);
  }
  function startRec() {
    if (play) return;
    rec = { t0: performance.now(), frames: [], events: [], last: '' };
    document.body.classList.add('shRecording'); sfx('ok'); render();
  }
  function stopRec() {
    if (!rec) return;
    const dur = performance.now() - rec.t0;
    rec.frames.push({ t: Math.round(dur), c: robots.map(() => [0, 0]) });
    document.body.classList.remove('shRecording');
    if (dur < 300) { rec = null; render(); return; }
    const d = new Date(), n = shows.length + 1;
    const name = prompt('この動きの名前', `動き${n}  ${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
    if (name !== null) {
      shows.unshift({ id: Date.now(), name: name || `動き${n}`, dur: Math.round(dur), frames: rec.frames, events: rec.events });
      save(); toast('保存しました');
    }
    rec = null; render();
  }

  // ---------- 再生 ----------
  function startPlay(id) {
    const show = shows.find(s => s.id === id); if (!show || rec) return;
    if (!robots.some(r => r.ok)) { alert('ロボットが接続されていません'); return; }
    play = { show, t0: 0, fi: 0, ei: 0, countdownUntil: performance.now() + 3000 };
    render();
  }
  function playTick(now) {
    const zero = robots.map(() => [0, 0]);
    if (now < play.countdownUntil) {                     // 3, 2, 1 のカウントダウン
      $('shPlayInfo').textContent = `${Math.ceil((play.countdownUntil - now) / 1000)} 秒後にスタート`;
      return zero;
    }
    if (!play.t0) { play.t0 = now; sfx('ok'); }
    const t = now - play.t0, s = play.show;
    while (play.fi + 1 < s.frames.length && s.frames[play.fi + 1].t <= t) play.fi++;
    while (play.ei < s.events.length && s.events[play.ei].t <= t) {
      const e = s.events[play.ei++]; setServo(e.i, e.k === 'K1', false);
    }
    $('shPlayInfo').textContent = `再生中 ${fmt(t)} / ${fmt(s.dur)}`;
    $('shBar').style.width = Math.min(100, t / s.dur * 100) + '%';
    if (t >= s.dur) { stopPlay(true); return zero; }
    return s.frames[play.fi].c.map(c => c.slice());
  }
  function stopPlay(done) {
    if (!play) return;
    play = null; robots.forEach(r => r.send(0, 0, true));
    if (done) { toast('再生が終わりました'); sfx('ok'); }
    render();
  }

  // ---------- サーボ (連結器) ----------
  function setServo(i, on, user = true) {
    if (!robots[i].ok) { if (user) toast(`${i + 1}号機が未接続です`); return; }
    window.couplerHook?.lock(i, on);
    servoState[i] = on;
    if (rec && user) rec.events.push({ t: Math.round(performance.now() - rec.t0), i, k: on ? 'K1' : 'K0' });
    renderServo();
  }
  // 機体からの通知 (K1/K0) で表示を合わせる
  const orig = window.couplerInput?.status;
  if (window.couplerInput) window.couplerInput.status = (id, t) => { orig?.(id, t); servoState[id - 1] = t === 'K1'; renderServo(); };

  // ---------- 画面 ----------
  const fmt = ms => { const s = Math.max(0, ms) / 1000; return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`; };
  function renderServo() {
    robots.forEach((_, i) => {
      const el = $('shServo' + i); if (!el) return;
      const st = servoState[i];
      el.querySelector('[data-on="1"]').classList.toggle('on', st === true);
      el.querySelector('[data-on="0"]').classList.toggle('on', st === false);
    });
  }
  // 0.2 秒ごとに各機体の状態を更新 (接続・モーター・補正・センサー)
  function live() {
    if (view !== 'show') return;
    const now = performance.now();
    robots.forEach((r, i) => {
      const lk = $('shLink' + i); if (!lk) return;
      const age = r.ok ? (now - (r.lastRx || now)) / 1000 : null;
      lk.textContent = !r.ok ? '未接続' : age > 1.5 ? `途絶 ${age.toFixed(1)}s` : '接続中';
      lk.className = 'link ' + (!r.ok ? 'off' : age > 1.5 ? 'bad' : 'ok');
      const [l, rr] = lastCmds[i] || [0, 0];
      for (const [id, v] of [['L', l], ['R', rr]]) {
        const bar = $(`shM${id}${i}`); bar.style.width = Math.abs(v) / 255 * 50 + '%';
        bar.style.left = v >= 0 ? '50%' : (50 - Math.abs(v) / 255 * 50) + '%'; bar.classList.toggle('rev', v < 0);
        $(`shV${id}${i}`).textContent = Math.round(v / 2.55);
      }
      $('shTrim' + i).textContent = r.trim == null ? '—' : r.trim > 0 ? `右−${r.trim}%` : r.trim < 0 ? `左−${-r.trim}%` : '0';
      const sen = $('shSen' + i);
      if (i === 2) { const d = r.dist; sen.innerHTML = `<span>前方</span><b class="${d >= 0 && d < 200 ? 'near' : ''}">${d == null || d < 0 ? '---' : Math.round(d / 10)}</b><small>cm</small>`; }
      else if (i === 0) sen.innerHTML = `<span>カメラ</span><b class="${r.cam === false ? 'near' : ''}">${!r.ok || r.cam == null ? '---' : r.cam ? 'OK' : 'NG'}</b>`;
      else { const h = r.hot; sen.innerHTML = `<span>熱源</span><b class="${h ? 'near' : ''}">${!r.ok || h == null ? '---' : h ? h.temp.toFixed(1) : 'なし'}</b>${h ? '<small>℃</small>' : ''}`; }
    });
  }
  setInterval(live, 200);
  // センサーの通知を受け取る (カメラ状態 / 熱源)
  const camOrig = window.onCameraState;
  if (camOrig) window.onCameraState = onCameraState = function (ok) { robots[0].cam = ok; return camOrig.apply(this, arguments); };
  if (!window.missionInput) window.missionInput = { chunk() {}, hot(id, t) {
    const m = t.match(/^H(-?\d+),(\d+)/); robots[id - 1].hot = m ? { bearing: +m[1], temp: +m[2] / 10 } : false; } };
  function build() {
    const allBox = $('shAll'); allBox.innerHTML = '';
    const pa = makePad(ALL, '3台同時', 'var(--all)', false);
    pa.querySelector('.hint').textContent = 'キー: 矢印 ・ コントローラー';
    allBox.appendChild(pa);
    const bots = $('shBots'); bots.innerHTML = '';
    const ROLE = ['確認・カメラ', '熱探知', '距離センサー'];
    robots.forEach((r, i) => {
      const card = document.createElement('div'); card.className = 'shBot'; card.style.setProperty('--c', COLORS[i]);
      card.innerHTML = `
        <div class="hd"><b>${r.id}号機</b><span class="rl">${ROLE[i] || ''}</span><span class="link" id="shLink${i}">未接続</span></div>
        <div class="padSlot"></div>
        <div class="seg" id="shServo${i}"><span class="lab">連結器</span>
          <button data-on="1">ロック</button><button data-on="0">解除</button></div>
        <div class="meters">
          <div class="mtr"><span>左</span><div class="bar"><i id="shML${i}"></i></div><em id="shVL${i}">0</em></div>
          <div class="mtr"><span>右</span><div class="bar"><i id="shMR${i}"></i></div><em id="shVR${i}">0</em></div>
        </div>
        <div class="foot">
          <div class="sensor" id="shSen${i}"></div>
          <div class="trim"><span>まっすぐ</span><button data-d="2" title="左に曲がるとき">◀</button><em id="shTrim${i}">—</em><button data-d="-2" title="右に曲がるとき">▶</button></div>
        </div>`;
      const p = makePad(i, '', COLORS[i], true);
      p.querySelector('.label').remove();
      p.querySelector('.hint').textContent = 'キー ' + KEYMAP[i].name;
      card.querySelector('.padSlot').appendChild(p);
      card.querySelectorAll('.seg button').forEach(b => b.onclick = () => setServo(i, b.dataset.on === '1'));
      card.querySelectorAll('.trim button').forEach(b => b.onclick = () => {
        if (!r.ok) return toast(`${r.id}号機が未接続です`);
        const v = Math.max(-40, Math.min(40, (r.trim || 0) + +b.dataset.d)); r.trim = v; window.sendLine?.(r, 'TR' + v); live();
      });
      bots.appendChild(card);
    });
    $('shServoAll').querySelectorAll('button').forEach(b => b.onclick = () => robots.forEach((r, i) => r.ok && setServo(i, b.dataset.on === '1')));
    renderServo();
  }
  function render() {
    $('shRecBtn').textContent = rec ? '■ 記録を止めて保存' : '● 記録';
    $('shRecBtn').classList.toggle('rec', !!rec);
    $('shRecBtn').disabled = !!play;
    $('shRecTime').textContent = rec ? '0:00.0' : '';
    $('shPlayBox').style.display = play ? '' : 'none';
    if (play) $('shPlayName').textContent = play.show.name;
    $('shBar').style.width = '0%';
    const list = $('shList');
    list.innerHTML = shows.length ? '' : '<div class="muted">まだ記録がありません。「● 記録」を押して動かし、もう一度押すと保存されます。</div>';
    shows.forEach(s => {
      const row = document.createElement('div'); row.className = 'shItem' + (play?.show.id === s.id ? ' playing' : '');
      const servoN = s.events.length;
      row.innerHTML = `<button class="play" title="再生">▶</button>
        <div class="meta"><b></b><span>${fmt(s.dur)}${servoN ? ` ・ サーボ ${servoN}回` : ''}</span></div>
        <button class="small ren">名前</button><button class="small del">削除</button>`;
      row.querySelector('b').textContent = s.name;
      row.querySelector('.play').onclick = () => startPlay(s.id);
      row.querySelector('.play').disabled = !!rec || !!play;
      row.querySelector('.ren').onclick = () => { const n = prompt('名前', s.name); if (n) { s.name = n; save(); render(); } };
      row.querySelector('.del').onclick = () => { if (confirm(`「${s.name}」を削除しますか？`)) { shows = shows.filter(x => x !== s); save(); render(); } };
      list.appendChild(row);
    });
  }
  $('shRecBtn').onclick = () => rec ? stopRec() : startRec();
  $('shStopPlay').onclick = () => stopPlay(false);
  $('shExport').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(shows, null, 1)], { type: 'application/json' }));
    a.download = 'swarmbot_動き_' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
  };
  $('shImport').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const add = JSON.parse(await f.text());
      if (!Array.isArray(add)) throw new Error('形式が違います');
      add.forEach(s => { if (s.frames && !shows.some(x => x.id === s.id)) shows.push(s); });
      save(); render(); toast(`${add.length} 件を読み込みました`);
    } catch (err) { alert('読み込めませんでした: ' + err.message); }
    e.target.value = '';
  };
  $('shSpeed').oninput = () => $('shSpeedV').textContent = $('shSpeed').value + '%';

  // STOP / タブ切り替えで記録・再生を止める
  const es = window.emergencyStop;
  window.emergencyStop = emergencyStop = function () { stopPlay(false); if (rec) stopRec(); return es.apply(this, arguments); };

  build(); render();
  window.presenterHook = { tick, stop: () => { stopPlay(false); if (rec) stopRec(); }, active: () => view === 'show' };
})();
