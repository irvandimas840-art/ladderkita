const $ = s => document.querySelector(s), app = $('#app');
const store = { get(k) { try { return localStorage.getItem(k) } catch (e) { return null } }, set(k, v) { try { localStorage.setItem(k, v) } catch (e) { } } };
let lang = store.get('lang') || '', user = null, page = 'home', view = 'landing', signup = false, note = '';
let done = [];
function loadDone() { try { done = JSON.parse(store.get('done:' + user.id)) || [] } catch (e) { done = [] } }
const t = (id, en) => lang === 'id' ? id : en;
let theme = store.get('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
document.documentElement.dataset.theme = theme;
const themeLabel = () => theme === 'dark' ? (lang === 'en' ? '☀ Light theme' : '☀ Tema terang') : (lang === 'en' ? '☾ Dark theme' : '☾ Tema gelap');
const C = (a, nc = false) => ({ a, nc });

/* ---------- ladder ---------- */
const SC = [
  {
    t: ['Saklar menyalakan motor', 'A switch runs the motor'], d: ['Motor (Q0) menyala saat I0 ON.', 'Motor (Q0) runs while I0 is ON.'],
    sol: [{ br: [[C('I0')]], tail: [], out: 'Q0' }], f: (i) => ({ Q0: i.I0 })
  },
  {
    t: ['Dua syarat (AND)', 'Two conditions (AND)'], d: ['Motor menyala hanya jika I0 dan I1 ON. Susun seri.', 'Motor runs only if I0 and I1 are ON. Put them in series.'],
    sol: [{ br: [[C('I0'), C('I1')]], tail: [], out: 'Q0' }], f: i => ({ Q0: i.I0 && i.I1 })
  },
  {
    t: ['Salah satu (OR)', 'Either one (OR)'], d: ['Motor menyala jika I0 atau I1 ON. Tambahkan cabang.', 'Motor runs if I0 or I1 is ON. Add a branch.'],
    sol: [{ br: [[C('I0')], [C('I1')]], tail: [], out: 'Q0' }], f: i => ({ Q0: i.I0 || i.I1 })
  },
  {
    t: ['Kebalikan (NOT)', 'Inverted (NOT)'], d: ['Lampu (Q1) menyala saat I0 OFF. Pakai kontak NC.', 'Lamp (Q1) is on while I0 is OFF. Use an NC contact.'],
    sol: [{ br: [[C('I0', true)]], tail: [], out: 'Q1' }], f: i => ({ Q1: !i.I0 })
  },
  {
    t: ['Start/Stop motor', 'Motor start/stop'], push: 1, d: ['I0 = tombol Start, I1 = tombol Stop (keduanya NO). Motor tetap jalan setelah Start dilepas.', 'I0 = Start button, I1 = Stop button (both NO). The motor keeps running after Start is released.'],
    sol: [{ br: [[C('I0')], [C('Q0')]], tail: [C('I1', true)], out: 'Q0' }], seq: [[0, 0, 0], [1, 0, 1], [0, 0, 1], [0, 1, 0], [0, 0, 0], [1, 1, 0]]
  },
  {
    t: ['Timer tunda 3 detik', '3-second delay timer'], d: ['Tahan I0 ON. Setelah 3 detik lampu (Q1) menyala. Pakai dua baris: T0 lalu Q1.', 'Keep I0 ON. After 3 seconds the lamp (Q1) turns on. Use two rungs: T0, then Q1.'],
    sol: [{ br: [[C('I0')]], tail: [], out: 'T0' }, { br: [[C('T0')]], tail: [], out: 'Q1' }], timer: 1
  }
];
let sc = 0, prog, st, inp = { I0: false, I1: false };
const blank = () => ({ br: [[]], tail: [], out: 'Q0' });
const fresh = () => ({ Q0: false, Q1: false, T0: false, acc: 0 });
function scan(p, i, s, dt) {
  const on = c => { const v = c.a[0] === 'I' ? i[c.a] : s[c.a]; return c.nc ? !v : !!v };
  const res = []; let timed = false;
  for (const r of p) {
    const br = r.br.filter(b => b.length);
    const v = (br.length ? br.some(b => b.every(on)) : r.tail.length > 0) && r.tail.every(on);
    res.push(v);
    if (r.out === 'T0') { timed = timed || v } else s[r.out] = v;
    if (r.out === 'T0') { s.acc = v ? Math.min(3, s.acc + dt) : 0; s.T0 = s.acc >= 3 }
  }
  if (!p.some(r => r.out === 'T0')) { s.acc = 0; s.T0 = false }
  return res;
}
/* outputs without a rung stay off because s starts fresh */
function grade(p, k) {
  const q = SC[k], s = fresh(), run = (a, b, sec) => { for (let n = 0; n < Math.max(2, sec * 10); n++)scan(p, { I0: !!a, I1: !!b }, s, .1) };
  if (q.seq) return q.seq.every(([a, b, m]) => { run(a, b, 0); return s.Q0 === !!m });
  if (q.timer) { run(1, 0, 2.5); if (s.Q1) return false; run(1, 0, 1); if (!s.Q1) return false; run(0, 0, 0); if (s.Q1) return false; run(1, 0, 1); return !s.Q1 }
  return [[0, 0], [1, 0], [0, 1], [1, 1], [0, 0]].every(([a, b]) => { run(a, b, 0); return Object.entries(q.f({ I0: !!a, I1: !!b })).every(([o, v]) => s[o] === !!v) });
}
/* alamat gaya Omron */
const OM = { I0: '0.00', I1: '0.01', Q0: '100.00', Q1: '100.01', T0: 'T0000' };
const PRE = { I0: 'I: ', I1: 'I: ', Q0: 'Q: ', Q1: 'Q: ', T0: '' };
function rungCode(r) {
  const br = r.br.filter(b => b.length), L = [], x = c => (c.nc ? 'NOT' : '') + ' ' + OM[c.a];
  br.forEach((b, i) => { const single = b.length === 1; b.forEach((c, j) => L.push((j ? 'AND' : i && single ? 'OR' : 'LD') + x(c))); if (i && !single) L.push('OR LD') });
  r.tail.forEach((c, j) => L.push((br.length || j ? 'AND' : 'LD') + x(c)));
  if (L.length) L.push(r.out === 'T0' ? 'TIM 0000 #30' : 'OUT ' + OM[r.out]);
  return L;
}
function mnemonic() { const L = prog.flatMap(rungCode); return L.length ? L.concat('END(001)').join('\n') : t('(belum ada program)', '(no program yet)') }
const ADDR = ['I0', 'I1', 'Q0', 'Q1', 'T0'];
let pick = { a: 'I0', nc: false };
const NAME = a => ({ I0: 'I0', I1: 'I1', Q0: t('Q0 motor', 'Q0 motor'), Q1: t('Q1 lampu', 'Q1 lamp'), T0: 'T0 3s' }[a]);
function openLab(k) { sc = k; prog = [blank()]; if (SC[k].timer) prog = [blank(), blank()]; st = fresh(); inp = { I0: false, I1: false }; page = 'lab'; render() }
const sym = a => SC[sc].push && a[0] === 'I' ? (a === 'I0' ? 'Start' : 'Stop') : a === 'Q0' ? 'Motor' : a === 'Q1' ? t('Lampu', 'Lamp') : a;
const ct = (c, r, b, j) => `<button class="el ct${c.nc ? ' nc' : ''}" data-del="${r},${b},${j}" data-c="${c.a},${+c.nc}" title="${t('Klik untuk hapus', 'Click to remove')}"><span>${PRE[c.a]}${OM[c.a]}</span><i></i><small>${sym(c.a)}</small></button>`;
const slot = (r, b) => `<button class="slot" data-add="${r},${b}" title="${t('Pasang kontak di sini', 'Place contact here')}" aria-label="${t('Pasang kontak', 'Place contact')}">+</button>`;
const outSel = (r, i) => `<select data-out="${i}" aria-label="Output">${['Q0', 'Q1', 'T0'].map(o => `<option value="${o}" ${o === r.out ? 'selected' : ''}>${o === 'T0' ? 'TIM 0000' : OM[o] + ' ' + sym(o)}</option>`).join('')}</select>`;
function ladderHTML() {
  let step = 0;
  const rungs = prog.map((r, i) => {
    const at = step; step += rungCode(r).length;
    return `<div class="rg"><div class="gut">${i}<small>${at}</small></div><div class="body"><div class="line">
  <div class="or${r.br.length > 1 ? ' many' : ''}">${r.br.map((b, j) => `<div class="ln">${b.map((c, k) => ct(c, i, j, k)).join('')}${slot(i, j)}${!b.length && r.br.length > 1 ? `<button class="x" data-delbr="${i},${j}" title="${t('Hapus cabang', 'Remove branch')}">×</button>` : ''}</div>`).join('')}</div>
  <div class="ln tail">${r.tail.map((c, k) => ct(c, i, 't', k)).join('')}${slot(i, 't')}<span class="fill"></span>
  <div class="out ${r.out === 'T0' ? 'tim' : 'coil'}">${r.out === 'T0' ? '<b>TIM</b><b>0000</b><b>#30</b>' : '<i></i>'}${outSel(r, i)}</div></div></div>
  <div class="tools"><button data-branch="${i}">+ ${t('cabang OR (W)', 'OR branch (W)')}</button>${prog.length > 1 ? `<button data-delr="${i}">${t('Hapus rung', 'Delete rung')}</button>` : ''}</div></div></div>`
  }).join('');
  return `<div class="cx"><div class="head">[Program Name : LadderKita]<br>[Section Name : ${t(...SC[sc].t)}]</div>${rungs}
 <div class="rg"><div class="gut">${prog.length}<small>${step}</small></div><div class="body"><div class="line"><div class="ln tail"><span class="fill"></span><div class="out tim"><b>END(001)</b></div></div></div></div></div></div>`;
}
function labHTML() {
  const q = SC[sc];
  return `<h2>${sc + 1}. ${t(...q.t)}</h2><p>${t(...q.d)}</p>
 <div class="lab"><div class="card"><div class="row"><b>${t('1. Pilih kontak', '1. Pick a contact')}</b>${ADDR.map(a => `<button data-pick="${a}" aria-pressed="${pick.a === a}">${a}</button>`).join('')}
 <button data-nc="0" aria-pressed="${!pick.nc}">NO</button><button data-nc="1" aria-pressed="${pick.nc}">NC</button></div>
 <p>${t('2. Tekan + pada garis untuk memasang, tekan kontak untuk menghapus. Keyboard: C = NO, / = NC, W = cabang.', '2. Press + on a wire to place it, press a contact to remove it. Keys: C = NO, / = NC, W = branch.')}</p>
 <div class="scroll">${ladderHTML()}</div>
 <div class="row" style="margin-top:10px"><button data-act="rung">+ ${t('Baris', 'Rung')}</button><button data-act="clear">${t('Ulangi', 'Reset')}</button><button data-act="sol">${t('Lihat jawaban', 'Show answer')}</button><button class="p" data-act="check">${t('Cek jawaban', 'Check answer')}</button></div>
 <div id="msg" class="msg" role="status"></div></div>
 <div><div class="card stage">
 <div class="row">${['I0', 'I1'].map(a => `<button class="push" data-in="${a}">${a}<br>${q.push ? (a === 'I0' ? 'Start' : 'Stop') : t('saklar', 'switch')}</button>`).join('')}</div>
 <div><svg id="fan" class="fan" viewBox="0 0 90 90" aria-label="Motor"><circle cx="45" cy="45" r="42" fill="none" stroke="currentColor" stroke-width="3"/><g fill="currentColor"><path d="M45 45C30 30 35 8 45 8s12 22 0 37"/><path d="M45 45C65 40 82 54 77 64S55 65 45 45"/><path d="M45 45C40 65 18 73 13 64s13-24 32-19"/></g></svg><div>Motor Q0</div></div>
 <div><div id="lamp" class="lamp"></div><div>${t('Lampu', 'Lamp')} Q1</div></div>
 <div style="font-family:var(--m)">T0<br><span id="tm">0.0</span> / 3.0 s</div></div>
 <div class="card"><h3>Mnemonic</h3><div class="scroll"><pre>${mnemonic()}</pre></div></div></div></div>`;
}
setInterval(() => {
  if (page !== 'lab' || !$('#fan')) return;
  const s = st;['Q0', 'Q1'].forEach(o => { if (!prog.some(r => r.out === o)) s[o] = false });
  scan(prog, inp, s, .1);
  $('#fan').classList.toggle('live', s.Q0); $('#fan').style.color = s.Q0 ? 'var(--on)' : 'var(--mut)';
  $('#lamp').classList.toggle('live', s.Q1); $('#tm').textContent = s.acc.toFixed(1);
  document.querySelectorAll('[data-c]').forEach(e => { const [a, nc] = e.dataset.c.split(','); const v = !!(a[0] === 'I' ? inp[a] : s[a]); e.classList.toggle('live', nc === '1' ? !v : v) });
  document.querySelectorAll('[data-out]').forEach(e => e.classList.toggle('live', !!s[e.value]));
  document.querySelectorAll('[data-in]').forEach(e => e.classList.toggle('live', inp[e.dataset.in]));
}, 100);

/* ---------- modbus ---------- */
let mb = { id: 1, fc: 3, ad: 0, val: 2, regs: [220, 15, 1480, 0, 75] }, mbOut = '';
function crc(b) { let c = 0xFFFF; for (const x of b) { c ^= x; for (let i = 0; i < 8; i++)c = c & 1 ? (c >> 1) ^ 0xA001 : c >> 1 } return [c & 255, c >> 8] }
const hx = n => n.toString(16).toUpperCase().padStart(2, '0');
const frame = (b, l) => `<div class="bytes">${b.map((x, i) => `<span>${hx(x)}<small>${l[i] || ''}</small></span>`).join('')}</div>`;
function send() {
  const { id, fc, ad, val } = mb, req = [id, fc, ad >> 8, ad & 255, val >> 8, val & 255];
  let res, rl, note;
  const bad = fc === 3 ? (val < 1 || ad + val > mb.regs.length) : ad >= mb.regs.length;
  if (id !== 1) { mbOut = `<p class="msg no">${t('Tidak ada balasan (timeout). Perangkat ini memakai Slave ID 1.', 'No reply (timeout). This device uses Slave ID 1.')}</p>${frame([...req, ...crc(req)], ['ID', 'FC'])}`; return }
  if (bad) { res = [id, fc | 0x80, 2]; rl = ['ID', 'Error', 'Code']; note = t('Kode 02: alamat tidak ada. Register yang tersedia 0 sampai 4.', 'Code 02: illegal address. Registers 0 to 4 exist.') }
  else if (fc === 3) { const d = mb.regs.slice(ad, ad + val); res = [id, 3, val * 2]; d.forEach(v => res.push(v >> 8, v & 255)); rl = ['ID', 'FC', 'Bytes', ...d.flatMap((v, i) => ['R' + (ad + i) + ' Hi', 'Lo'])]; note = t('Nilai terbaca: ', 'Values read: ') + d.join(', ') }
  else { mb.regs[ad] = val; res = req.slice(); rl = ['ID', 'FC', 'Addr Hi', 'Lo', 'Data Hi', 'Lo']; note = t('Register ditulis. Balasannya sama dengan request.', 'Register written. The reply echoes the request.') }
  mbOut = `<h3>Request</h3>${frame([...req, ...crc(req)], ['ID', 'FC', 'Addr Hi', 'Lo', fc === 3 ? 'Qty Hi' : 'Data Hi', 'Lo', 'CRC', 'CRC'])}<h3 style="margin-top:12px">Response</h3>${frame([...res, ...crc(res)], [...rl, ...Array(res.length - rl.length).fill(''), 'CRC', 'CRC'])}<p class="msg ${bad ? 'no' : 'ok'}">${note}</p>`;
}
const mbHTML = () => `<div class="card row"><label>Slave ID <input id="m-id" type="number" min="1" max="247" value="${mb.id}" style="width:80px"></label>
 <label>Function <select id="m-fc"><option value="3" ${mb.fc === 3 ? 'selected' : ''}>03 ${t('Baca', 'Read')}</option><option value="6" ${mb.fc === 6 ? 'selected' : ''}>06 ${t('Tulis', 'Write')}</option></select></label>
 <label>${t('Alamat', 'Address')} <input id="m-ad" type="number" min="0" max="65535" value="${mb.ad}" style="width:90px"></label>
 <label>${mb.fc === 3 ? t('Jumlah', 'Quantity') : t('Nilai', 'Value')} <input id="m-val" type="number" min="0" max="65535" value="${mb.val}" style="width:90px"></label>
 <button class="p" data-act="send">${t('Kirim', 'Send')}</button></div>
 ${mbOut ? `<div class="card">${mbOut}</div>` : ''}
 <div class="card"><h3>${t('Perangkat virtual (power meter)', 'Virtual device (power meter)')}</h3><div class="scroll"><table><tr><th>${t('Alamat', 'Address')}</th><th>${t('Nilai', 'Value')}</th></tr>${mb.regs.map((v, i) => `<tr><td>${i}</td><td>${v}</td></tr>`).join('')}</table></div></div>`;

/* ---------- wiring ---------- */
const WIRES = [['+24V', 'Start 1'], ['Start 2', 'PLC I0'], ['+24V', 'Stop 1'], ['Stop 2', 'PLC I1'], ['0V', 'PLC COM'], ['PLC Q0', 'Relay A1'], ['Relay A2', '0V']];
const TERM = ['+24V', '0V', 'Start 1', 'Start 2', 'Stop 1', 'Stop 2', 'PLC I0', 'PLC I1', 'PLC COM', 'PLC Q0', 'Relay A1', 'Relay A2'];
let wired = [], sel = null, wmsg = '';
const same = (w, a, b) => (w[0] === a && w[1] === b) || (w[0] === b && w[1] === a);
function tap(x) {
  if (!sel || sel === x) { sel = sel === x ? null : x; wmsg = ''; return }
  const w = WIRES.find(w => same(w, sel, x));
  if (!w) wmsg = `<span class="no">${sel} → ${x}: ${t('sambungan salah, coba lagi.', 'wrong connection, try again.')}</span>`;
  else { if (!wired.includes(w)) wired.push(w); wmsg = `<span class="ok">${t('Benar', 'Correct')}: ${sel} → ${x}</span>` }
  sel = null;
}
const POS = { '+24V': [20, 20], '0V': [20, 340], 'Start 1': [180, 60], 'Start 2': [180, 120], 'Stop 1': [180, 200], 'Stop 2': [180, 260], 'PLC I0': [380, 90], 'PLC I1': [380, 230], 'PLC COM': [380, 310], 'PLC Q0': [540, 150], 'Relay A1': [700, 120], 'Relay A2': [700, 240] };
function wireHTML() {
  if (wired.length === WIRES.length) pass('wiring0');
  const xy = x => [POS[x][0] + 45, POS[x][1] + 18];
  const box = (x, y, w, h, n) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="none" stroke="var(--line)" stroke-width="2"/><text x="${x + w / 2}" y="${y - 6}" text-anchor="middle" fill="var(--mut)" font-size="13">${n}</text>`;
  return `<p>${t('Sambungkan tombol Start dan Stop ke input PLC, lalu output Q0 ke koil relay. Input sinking (COM ke 0V), output PNP. Tekan dua terminal untuk menarik kabel.', 'Wire Start and Stop to the PLC inputs, then output Q0 to the relay coil. Sinking inputs (COM to 0V), PNP output. Press two terminals to run a wire.')}</p>
 <div class="card scroll"><div class="panel"><svg viewBox="0 0 800 390" width="800" height="390">${box(170, 45, 110, 120, 'Start (NO)')}${box(170, 188, 110, 120, 'Stop (NO)')}${box(370, 60, 270, 295, 'PLC')}${box(690, 105, 110, 180, 'Relay')}
 ${wired.map(w => { const [a, b] = xy(w[0]), [c, e] = xy(w[1]), m = (a + c) / 2; return `<path d="M${a} ${b}C${m} ${b} ${m} ${e} ${c} ${e}" fill="none" stroke="${w[0] === '0V' || w[1] === '0V' ? '#2563eb' : w[0] === '+24V' ? '#dc2626' : 'var(--on)'}" stroke-width="3"/>` }).join('')}</svg>
 ${TERM.map(x => `<button data-term="${x}" aria-pressed="${sel === x}" style="left:${POS[x][0]}px;top:${POS[x][1]}px">${x}</button>`).join('')}</div></div>
 <p class="msg" role="status">${wmsg}</p><div class="row"><b>${wired.length} / ${WIRES.length} ${t('kabel', 'wires')}</b><button data-act="unwire">${t('Ulangi', 'Reset')}</button></div>
 ${wired.length === WIRES.length ? `<p class="msg ok">${t('Selesai, rangkaian sudah benar!', 'Done, the circuit is correct!')}</p>` : ''}`;
}

/* ---------- components ---------- */
const COMP = [['PLC', ['Otak kontrol: membaca input, menjalankan program, menggerakkan output.', 'The controller: reads inputs, runs the program, drives outputs.']],
['Push button NO / NC', ['NO tersambung saat ditekan. NC terputus saat ditekan.', 'NO closes when pressed. NC opens when pressed.']],
['MCB', ['Memutus arus saat beban lebih atau korsleting.', 'Trips on overload or short circuit.']],
['Relay', ['Saklar kecil yang digerakkan koil, pemisah PLC dan beban.', 'A small coil-driven switch that separates the PLC from the load.']],
['Kontaktor', ['Seperti relay, untuk arus besar seperti motor.', 'Like a relay, for large currents such as motors.'], 'Contactor'],
['Thermal overload', ['Melindungi motor dari panas karena beban lebih.', 'Protects a motor from overheating due to overload.']],
['Sensor proximity', ['Mendeteksi benda logam tanpa sentuhan (tipe induktif).', 'Detects metal without contact (inductive type).'], 'Proximity sensor']];

/* ---------- shell ---------- */
const langBtns = () => `<div class="row" role="group" aria-label="Language"><button data-lang="id" aria-pressed="${lang === 'id'}">Indonesia</button><button data-lang="en" aria-pressed="${lang === 'en'}">English (US)</button><button class="theme" data-act="theme">${themeLabel()}</button></div>`;
/* ---------- akun ---------- */
const auth = window.firebase && firebaseConfig.apiKey ? (firebase.initializeApp(firebaseConfig), firebase.auth()) : null;
function langScreen() { app.innerHTML = `<div class="login"><h1>LadderKita</h1><div class="card"><p>Pilih bahasa / Choose a language</p>${langBtns()}</div></div>` }
const topbar = () => `<header class="row"><span class="brand">LadderKita</span>${langBtns()}<button class="p" data-act="go-login">${t('Masuk', 'Log in')}</button></header>`;
function landing() {
  app.innerHTML = `${topbar()}<section class="hero"><h1>${t('Belajar PLC dari nol. <em>Langsung di browser.</em>', 'Learn PLC from zero. <em>Right in your browser.</em>')}</h1>
 <p>${t('Susun ladder, jalankan motor virtual, coba Modbus, dan latihan wiring. Gratis, tanpa instalasi.', 'Build ladder logic, run a virtual motor, try Modbus and practice wiring. Free, nothing to install.')}</p>
 <button class="p" data-act="go-login">${t('Mulai gratis', 'Start free')}</button></section>`
}
function loginScreen() {
  app.innerHTML = `${topbar()}<div class="login"><div class="card"><h2>${signup ? t('Buat akun', 'Create account') : t('Selamat datang kembali', 'Welcome back')}</h2>
 <p>${t('Masuk untuk melanjutkan latihan PLC.', 'Log in to continue your PLC practice.')}</p>
 <button class="wide" data-act="google">${t('Lanjutkan dengan Google', 'Continue with Google')}</button>
 <form id="f">${signup ? `<label for="nm">${t('Nama', 'Name')}</label><input id="nm" required maxlength="40" autocomplete="name">` : ''}
 <label for="em">Email</label><input id="em" type="email" required autocomplete="email">
 <label for="pw">${t('Kata sandi', 'Password')}</label><input id="pw" type="password" required minlength="6" autocomplete="${signup ? 'new-password' : 'current-password'}">
 <button class="p wide">${signup ? t('Daftar', 'Sign up') : t('Masuk', 'Log in')}</button></form>
 <button class="wide" data-act="link">${t('Kirim tautan masuk ke email saya', 'Email me a sign-in link')}</button>
 <p id="note" class="msg" role="status"></p>
 <button class="wide" data-act="signup">${signup ? t('Sudah punya akun? Masuk', 'Have an account? Log in') : t('Baru di sini? Buat akun', 'New here? Create an account')}</button>
 <button class="wide" data-act="go-landing">${t('Kembali', 'Back')}</button></div></div>`;
  $('#note').textContent = note;
  $('#f').onsubmit = e => {
    e.preventDefault(); const em = $('#em').value.trim(), pw = $('#pw').value, nm = signup ? $('#nm').value.trim() : '';
    run(async () => {
      if (!signup) return auth.signInWithEmailAndPassword(em, pw);
      const r = await auth.createUserWithEmailAndPassword(em, pw); await r.user.updateProfile({ displayName: nm }); enter(r.user)
    })
  };
}
function say(x) { note = x; if ($('#note')) $('#note').textContent = x }
async function run(fn) {
  if (!auth) return say(t('Login belum aktif: isi firebase-config.js dulu.', 'Login is not set up yet: fill in firebase-config.js first.'));
  say(t('Memproses...', 'Working...'));
  try { await fn() } catch (e) { say(t('Gagal: ', 'Failed: ') + e.code) }
}
function enter(u) { user = u ? { id: u.uid, name: u.displayName || u.email.split('@')[0], email: u.email } : null; if (user) { loadDone(); labLoad(); note = '' } page = 'home'; render() }
function emailLink() {
  const em = $('#em').value.trim();
  if (!em || !$('#em').checkValidity()) return say(t('Isi email dulu.', 'Enter your email first.'));
  run(async () => {
    if (auth.isSignInWithEmailLink(location.href)) { await auth.signInWithEmailLink(em, location.href); history.replaceState(null, '', location.pathname); return }
    await auth.sendSignInLinkToEmail(em, { url: location.origin + location.pathname, handleCodeInApp: true });
    store.set('email', em); say(t('Tautan terkirim. Cek email Anda.', 'Link sent. Check your email.'))
  });
}

/* gambar kecil di kartu: motor atau lampu */
const art = q => `<svg class="art" viewBox="0 0 90 90" aria-hidden="true">${q.sol.some(r => r.out === 'Q1')
  ? '<path d="M45 12a22 22 0 0 1 12 40c-3 3-4 6-4 9H37c0-3-1-6-4-9a22 22 0 0 1 12-40zM37 68h16M39 75h12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'
  : '<circle cx="45" cy="45" r="34" fill="none" stroke="currentColor" stroke-width="3"/><path d="M30 58V32l15 18 15-18v26" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>'}</svg>`;

function render() {
  document.documentElement.lang = lang === 'id' ? 'id' : 'en-US';
  if (!lang) return langScreen();
  if (!user) return view === 'login' ? loginScreen() : landing();
  const nav = [['home', t('Latihan', 'Lessons')], ['hub', t('Lab Industri', 'Industrial Lab')], ['comp', t('Komponen', 'Components')]];
  let body = '';
  if (page === 'home') body = `<h1 id="hi"></h1><p>${done.length} / ${SC.length} ${t('latihan ladder selesai.', 'ladder lessons done.')}</p><progress max="${SC.length}" value="${done.length}" aria-label="${t('Progres', 'Progress')}"></progress><div class="grid lessons">${SC.map((q, i) => `<div class="card"><h3>${i + 1}. ${t(...q.t)} ${done.includes(i) ? '<span class="ok">✓</span>' : ''}</h3><p>${t(...q.d)}</p>${art(q)}<button class="p" data-open="${i}">${t('Mulai', 'Start')}</button></div>`).join('')}</div>`;
  else if (page === 'lab') body = labHTML(); else if (VIEWS[page]) body = VIEWS[page](); else if (page === 'modbus') body = head('modbus') + mbHTML() + modbusTasks(); else if (page === 'wiring') body = head('wiring') + wireHTML();
  else body = `<h2>${t('Komponen dasar', 'Basic components')}</h2><div class="grid">${COMP.map(([n, d, en]) => `<div class="card"><h3>${lang === 'en' && en ? en : n}</h3><p>${t(...d)}</p></div>`).join('')}</div>`;
  app.innerHTML = `<div class="shell"><aside class="side"><span class="brand">LadderKita</span>
 <nav>${nav.map(([k, n]) => `<button data-page="${k}" aria-pressed="${page === k || (k === 'home' && page === 'lab') || (k === 'hub' && LABS.some(l => l.id === page))}">${n}</button>`).join('')}</nav>
 <div class="acct">${langBtns()}<span class="who"><b id="who-n"></b><small id="who-e"></small></span><button data-act="out">${t('Keluar', 'Log out')}</button></div></aside>
 <main>${body}</main></div>`;
  $('#who-n').textContent = user.name; $('#who-e').textContent = user.email;
  if ($('#hi')) $('#hi').textContent = t('Halo, ', 'Hello, ') + user.name;
}
app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || (b.form && !b.dataset.act)) return; const d = b.dataset;
  if (d.lang) { lang = d.lang; store.set('lang', lang); mbOut = ''; wmsg = ''; note = ''; return render() }
  if (d.act === 'google') return run(() => auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()));
  if (d.act === 'link') return emailLink();
  if (d.act === 'theme') { theme = theme === 'dark' ? 'light' : 'dark'; store.set('theme', theme); document.documentElement.dataset.theme = theme; b.textContent = themeLabel(); return }
  if (d.page) page = d.page;
  else if (d.open) return openLab(+d.open);
  else if (d.pick) pick.a = d.pick;
  else if (d.nc) pick.nc = d.nc === '1';
  else if (d.add) { const [r, j] = d.add.split(','); (j === 't' ? prog[r].tail : prog[r].br[j]).push(C(pick.a, pick.nc)) }
  else if (d.del) { const [r, j, k] = d.del.split(','); const l = j === 't' ? prog[r].tail : prog[r].br[j]; l.splice(k, 1); if (j !== 't' && !l.length && prog[r].br.length > 1) prog[r].br.splice(j, 1) }
  else if (d.branch) prog[d.branch].br.push([]);
  else if (d.delbr) { const [r, j] = d.delbr.split(','); prog[r].br.splice(j, 1) }
  else if (d.delr) { prog.splice(d.delr, 1); st = fresh() }
  else if (d.term) tap(d.term);
  else if (d.act === 'rung') prog.push(blank());
  else if (d.act === 'clear') return openLab(sc);
  else if (d.act === 'sol') { prog = JSON.parse(JSON.stringify(SC[sc].sol)); st = fresh() }
  else if (d.act === 'check') {
    const ok = grade(prog, sc); if (ok && !done.includes(sc)) { done.push(sc); store.set('done:' + user.id, JSON.stringify(done)) }
    $('#msg').innerHTML = ok ? `<p class="ok">${t('Benar! Programmu bekerja.', 'Correct! Your program works.')}</p>${sc < SC.length - 1 ? `<button class="p" data-open="${sc + 1}">${t('Latihan berikutnya', 'Next lesson')}</button>` : ''}` : `<p class="no">${t('Belum tepat. Coba tombolnya dan baca lagi soalnya.', 'Not yet. Try the buttons and reread the task.')}</p>`; return
  }
  else if (d.act === 'send') { const n = (i, max) => Math.min(max, Math.max(0, Math.trunc(+$(i).value) || 0)); mb.id = n('#m-id', 247); mb.ad = n('#m-ad', 65535); mb.val = n('#m-val', 65535); mb.last = { ...mb }; send() }
  else if (d.act === 'unwire') { wired = []; sel = null; wmsg = '' }
  else if (d.act === 'out') { if (auth) auth.signOut(); user = null; view = 'landing' }
  else if (d.act === 'go-login') view = 'login';
  else if (d.act === 'go-landing') { view = 'landing'; note = '' }
  else if (d.act === 'signup') { signup = !signup; note = '' }
  else return;
  render();
});
app.addEventListener('change', e => {
  if (e.target.dataset.out !== undefined) { prog[e.target.dataset.out].out = e.target.value; st = fresh(); render() }
  if (e.target.id === 'm-fc') { mb.fc = +e.target.value; mb.val = mb.fc === 3 ? 2 : 100; mbOut = ''; render() }
});
/* pintasan seperti CX: C = NO, / = NC, W = cabang di rung terakhir */
document.addEventListener('keydown', e => {
  if (page !== 'lab' || !user || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === 'c') pick.nc = false; else if (k === '/') pick.nc = true; else if (k === 'w') prog[prog.length - 1].br.push([]); else return;
  e.preventDefault(); render();
});
/* inputs: momentary for start/stop, toggle otherwise */
const press = (e, v) => { const b = e.target.closest && e.target.closest('[data-in]'); if (b && SC[sc].push) { inp[b.dataset.in] = v; return true } };
app.addEventListener('pointerdown', e => { const b = e.target.closest('[data-in]'); if (!b) return; if (SC[sc].push) { b.setPointerCapture(e.pointerId); inp[b.dataset.in] = true } });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => app.addEventListener(n, e => press(e, false)));
app.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') press(e, true) });
app.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') press(e, false) });
app.addEventListener('click', e => { const b = e.target.closest('[data-in]'); if (b && !SC[sc].push) inp[b.dataset.in] = !inp[b.dataset.in] });
render();
if (auth) {
  if (auth.isSignInWithEmailLink(location.href)) {
    lang = lang || 'id'; view = 'login'; const em = store.get('email');
    note = t('Isi email Anda, lalu tekan tombol tautan untuk menyelesaikan.', 'Enter your email, then press the link button to finish.');
    render(); if (em) { $('#em').value = em; emailLink() }
  }
  auth.onAuthStateChanged(u => { if (u || user) enter(u) });
}