/* ---------- Lab Industri ---------- */
const LABS = [
    { id: 'modbus', code: 'NET-201', c: '#06b6d4', n: 4, min: 35, name: ['Simulator Modbus', 'Modbus simulator'], d: ['Kirim request Modbus sebelum menyambung ke PLC, inverter, atau meter.', 'Send Modbus requests before connecting to a PLC, drive or meter.'] },
    { id: 'pid', code: 'CTL-310', c: '#f59e0b', n: 2, min: 30, name: ['Simulator PID', 'PID simulator'], d: ['Ubah Kp, Ki, Kd, jalankan proses, lalu lihat grafiknya.', 'Change Kp, Ki, Kd, run the process and read the trend.'] },
    { id: 'sig', code: 'INS-220', c: '#10b981', n: 3, min: 35, name: ['Sinyal 4–20 mA', '4–20 mA signals'], d: ['Hitung skala sinyal dan cari gangguan pada loop.', 'Scale the signal and find loop faults.'] },
    { id: 'meter', code: 'ELE-110', c: '#f43f5e', n: 3, min: 25, name: ['Simulator Multimeter', 'Multimeter simulator'], d: ['Pilih mode dan titik ukur dengan aman.', 'Pick the mode and test point safely.'] },
    { id: 'alarm', code: 'NET-410', c: '#8b5cf6', n: 1, min: 15, name: ['Banjir alarm', 'Alarm flood'], d: ['Banyak alarm muncul. Temukan penyebab awalnya.', 'Many alarms appear. Find the root cause.'] },
    { id: 'opc', code: 'NET-320', c: '#0ea5e9', n: 1, min: 15, name: ['OPC UA: telusuri dan baca', 'OPC UA: browse and read'], d: ['Cari node yang tepat di ruang alamat, lalu baca nilainya.', 'Find the right node in the address space and read it.'] },
    { id: 'wiring', code: 'ELE-120', c: '#84cc16', n: 1, min: 20, name: ['Wiring panel', 'Panel wiring'], d: ['Sambungkan tombol, PLC, dan relay.', 'Wire the buttons, PLC and relay.'] }
];
let labDone = [], labNote = '';
const labLoad = () => { try { labDone = JSON.parse(store.get('lab:' + user.id)) || [] } catch (e) { labDone = [] } };
function pass(id) { if (!labDone.includes(id)) { labDone.push(id); store.set('lab:' + user.id, JSON.stringify(labDone)) } }
const count = l => Array.from({ length: l.n }, (_, i) => l.id + i).filter(x => labDone.includes(x)).length;

function hubHTML() {
    const total = LABS.reduce((a, l) => a + l.n, 0), got = LABS.reduce((a, l) => a + count(l), 0);
    return `<div class="card hero-lab"><div><h1>${t('Program Lab Industri', 'Industrial Lab Program')}</h1><p>${t('Latihan protokol, kontrol proses, instrumentasi, dan kelistrikan.', 'Practice protocols, process control, instrumentation and electrics.')}</p></div>
 <div class="ready"><b>${Math.round(got / total * 100)}%</b><span>${got} / ${total} ${t('latihan lulus', 'tasks passed')}</span><progress max="${total}" value="${got}"></progress></div></div>
 <div class="mods">${LABS.map((l, i) => `<div class="card mod" style="--c:${l.c}"><small>${t('MODUL', 'MODULE')} 0${i + 1} · ${l.code}</small><h3>${t(...l.name)}</h3><p>${t(...l.d)}</p>
 <div class="row between"><span>${t('Kemajuan modul', 'Module progress')}</span><b>${count(l)} / ${l.n}</b></div><progress max="${l.n}" value="${count(l)}"></progress>
 <div class="row between"><span>${l.min} ${t('menit', 'min')} · ${l.n} ${t('latihan', 'tasks')}</span><button data-lab="${l.id}">${t('Buka modul', 'Open module')} →</button></div></div>`).join('')}</div>`;
}
const tasks = (id, list) => `<div class="card"><h3>${t('Latihan', 'Tasks')}</h3>${list.map((x, i) => `<div class="task"><span>${labDone.includes(id + i) ? '<b class="ok">✓</b>' : i + 1 + '.'} ${x}</span><button data-lb="check:${id}:${i}">${t('Cek', 'Check')}</button></div>`).join('')}<p class="msg" role="status">${labNote}</p></div>`;
const head = id => { const l = LABS.find(l => l.id === id); return `<button data-lab="hub" class="back">← Lab</button><h2>${t(...l.name)}</h2><p>${t(...l.d)}</p>` };
const opt = (v, cur, label) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${label}</option>`;

/* PID */
let pid = { kp: 1, ki: 0, kd: 0, res: null };
function simPID(kp, ki, kd) {
    const dt = .05, sp = 50; let y1 = 0, y = 0, I = 0, prev = 0, pts = [], max = 0, settle = 0;
    for (let n = 0; n <= 1200; n++) {
        const e = sp - y, D = -(y - prev) / dt; prev = y;
        let u = kp * e + I + kd * D; const sat = Math.min(100, Math.max(0, u));
        if (u === sat) I += ki * e * dt;
        y1 += (sat - y1) / 3 * dt; y += (y1 - y) / 5 * dt; max = Math.max(max, y);
        if (Math.abs(sp - y) > 1) settle = (n + 1) * dt;
        if (n % 10 === 0) pts.push(y);
    }
    return { pts, over: Math.max(0, (max - sp) / sp * 100), settle, err: Math.abs(sp - y) / sp * 100 };
}
function pidHTML() {
    const r = pid.res, line = r ? r.pts.map((v, i) => `${i * 5},${200 - Math.min(100, v) * 2}`).join(' ') : '';
    return head('pid') + `<div class="card">${[['kp', 'Kp', 10, .1], ['ki', 'Ki', 2, .05], ['kd', 'Kd', 20, .5]].map(([k, n, m, s]) => `<label class="slide">${n} <input type="range" id="${k}" data-pid="${k}" min="0" max="${m}" step="${s}" value="${pid[k]}"><output id="o-${k}">${pid[k]}</output></label>`).join('')}<button class="p" data-lb="run">${t('Jalankan', 'Run')}</button></div>
 <div class="card"><svg viewBox="0 0 600 200" class="trend" aria-label="${t('Grafik proses', 'Process trend')}"><line x1="0" x2="600" y1="100" y2="100" stroke="var(--warn)" stroke-dasharray="6 4"/><polyline points="${line}" fill="none" stroke="var(--acc)" stroke-width="2.5"/></svg>
 <p>${r ? `Overshoot ${r.over.toFixed(1)}% · ${t('Waktu stabil', 'Settling time')} ${r.settle >= 60 ? '> 60' : r.settle.toFixed(1)} s · ${t('Error akhir', 'Final error')} ${r.err.toFixed(1)}%` : t('Garis putus = setpoint 50. Sumbu waktu 60 detik.', 'Dashed line = setpoint 50. Time axis 60 seconds.')}</p></div>`
        + tasks('pid', [t('Hilangkan error: error akhir di bawah 1%.', 'Remove the offset: final error under 1%.'), t('Overshoot di bawah 10% dan stabil kurang dari 25 detik.', 'Overshoot under 10% and settled within 25 seconds.')]);
}

/* 4-20 mA */
let sig = { a: '', b: '', c: '' };
const sigHTML = () => head('sig') + `<div class="card"><p>${t('Transmitter tekanan 0–10 bar, output 4–20 mA.', 'Pressure transmitter 0–10 bar, 4–20 mA output.')}</p><p>mA = 4 + (PV / span) × 16</p>
 <label class="slide">1. ${t('Tekanan 5 bar = berapa mA?', '5 bar = how many mA?')} <input id="s-a" data-sig="a" type="number" step="any" value="${sig.a}"></label>
 <label class="slide">2. ${t('Terbaca 8 mA = berapa bar?', '8 mA read = how many bar?')} <input id="s-b" data-sig="b" type="number" step="any" value="${sig.b}"></label>
 <label class="slide">3. ${t('Arus loop 0 mA. Penyebab paling mungkin?', 'Loop current is 0 mA. Most likely cause?')} <select id="s-c" data-sig="c">${opt('', sig.c, '-')}${opt('nol', sig.c, t('Tekanan 0 bar', 'Pressure is 0 bar'))}${opt('putus', sig.c, t('Kabel putus atau tanpa daya', 'Broken wire or no power'))}${opt('penuh', sig.c, t('Sensor di atas rentang', 'Sensor over range'))}</select></label></div>`
    + tasks('sig', [t('Jawaban nomor 1', 'Answer to question 1'), t('Jawaban nomor 2', 'Answer to question 2'), t('Jawaban nomor 3', 'Answer to question 3')]);

/* multimeter */
let mm = { mode: 'off', pt: 'psu' };
const POINTS = { psu: ['Output power supply 24 V', '24 V power supply output'], mcb: ['Terminal MCB 220 V', '220 V MCB terminals'], fuse: ['Sekring (sudah dilepas, tanpa daya)', 'Fuse (removed, no power)'] };
function reading() {
    const { mode, pt } = mm;
    if (mode === 'off') return ['----', ''];
    if ((mode === 'ohm' || mode === 'cont') && pt !== 'fuse') return ['!!!', t('Bahaya: jangan ukur ohm atau kontinuitas pada titik bertegangan.', 'Danger: never measure ohms or continuity on a live point.')];
    const v = { psu: { vdc: '24.1 V', vac: '0.0 V' }, mcb: { vdc: '0.0 V', vac: '221 V' }, fuse: { vdc: '0.0 V', vac: '0.0 V', ohm: '0.2 Ω', cont: 'BEEP 0.2 Ω' } }[pt][mode];
    return [v, ''];
}
const meterHTML = () => {
    const [v, w] = reading(); return head('meter') + `<div class="card row"><label>Mode <select data-mm="mode">${opt('off', mm.mode, 'OFF')}${opt('vdc', mm.mode, 'V DC')}${opt('vac', mm.mode, 'V AC')}${opt('ohm', mm.mode, 'Ω')}${opt('cont', mm.mode, t('Kontinuitas', 'Continuity'))}</select></label>
 <label>${t('Titik ukur', 'Test point')} <select data-mm="pt">${Object.entries(POINTS).map(([k, n]) => opt(k, mm.pt, t(...n))).join('')}</select></label></div>
 <div class="card"><div class="lcd">${v}</div><p class="msg no">${w}</p></div>` + tasks('meter', [t('Ukur tegangan output power supply.', 'Measure the power supply output voltage.'), t('Ukur tegangan AC pada MCB.', 'Measure the AC voltage at the MCB.'), t('Pastikan sekring masih baik.', 'Confirm the fuse is good.')])
};

/* alarm */
const ALARMS = [['10:02:14', ['Temperatur bearing tinggi', 'High bearing temperature']], ['10:02:03', ['Aliran pendingin rendah', 'Low cooling flow']], ['10:02:31', ['Motor utama trip', 'Main motor tripped']], ['10:01:58', ['Pompa pendingin trip (overload)', 'Cooling pump tripped (overload)']], ['10:02:33', ['Conveyor berhenti', 'Conveyor stopped']], ['10:02:40', ['Level hopper tinggi', 'High hopper level']]];
let alarmPick = null;
const alarmHTML = () => head('alarm') + `<div class="card"><p>${t('Pilih alarm yang menjadi penyebab awal. Perhatikan jamnya.', 'Select the alarm that started it all. Watch the timestamps.')}</p>${ALARMS.map((a, i) => `<button class="alarm" data-lb="alarm:${i}" aria-pressed="${alarmPick === i}"><code>${a[0]}</code> ${t(...a[1])}</button>`).join('')}</div>` + tasks('alarm', [t('Temukan penyebab awal.', 'Find the root cause.')]);

/* OPC UA */
const NODES = { 'ns=2;s=Line1.Tank.Level': ['63.4 %', 'Double'], 'ns=2;s=Line1.Tank.Temp': ['41.8 °C', 'Double'], 'ns=2;s=Line1.Pump.Running': ['true', 'Boolean'], 'ns=2;s=Line2.Tank.Level': ['12.0 %', 'Double'] };
let opc = '';
const opcHTML = () => head('opc') + `<div class="card"><h3>Objects</h3>${['Line1', 'Line2'].map(line => `<details open><summary>${line}</summary>${Object.keys(NODES).filter(k => k.includes(line + '.')).map(k => `<button class="alarm" data-lb="node:${k}" aria-pressed="${opc === k}">${k.split('.').slice(1).join(' / ')}</button>`).join('')}</details>`).join('')}</div>
 <div class="card">${opc ? `<p><code>${opc}</code></p><div class="lcd">${NODES[opc][0]}</div><p>${NODES[opc][1]} · StatusCode Good</p>` : `<p>${t('Pilih node untuk membacanya.', 'Select a node to read it.')}</p>`}</div>` + tasks('opc', [t('Baca level tangki di Line 1.', 'Read the tank level on Line 1.')]);

const VIEWS = { hub: hubHTML, pid: pidHTML, sig: sigHTML, meter: meterHTML, alarm: alarmHTML, opc: opcHTML };
const modbusTasks = () => tasks('modbus', [t('Baca 2 holding register mulai alamat 0.', 'Read 2 holding registers from address 0.'), t('Tulis nilai 100 ke register alamat 3.', 'Write 100 to register address 3.'), t('Buat error alamat tidak ada (kode 02).', 'Cause an illegal address error (code 02).'), t('Buat timeout dengan Slave ID yang salah.', 'Cause a timeout with a wrong Slave ID.')]);

function checkTask(id, i) {
    const L = mb.last || {}, near = (v, x) => v !== '' && Math.abs(+v - x) < .05, r = pid.res;
    const bad = L.fc === 3 ? (L.val < 1 || L.ad + L.val > 5) : L.ad >= 5;
    return {
        modbus: [L.id === 1 && L.fc === 3 && L.ad === 0 && L.val === 2, L.id === 1 && L.fc === 6 && L.ad === 3 && L.val === 100, L.id === 1 && bad, L.id !== undefined && L.id !== 1],
        pid: [r && r.err < 1, r && r.over < 10 && r.settle < 25],
        sig: [near(sig.a, 12), near(sig.b, 2.5), sig.c === 'putus'],
        meter: [mm.mode === 'vdc' && mm.pt === 'psu', mm.mode === 'vac' && mm.pt === 'mcb', (mm.mode === 'cont' || mm.mode === 'ohm') && mm.pt === 'fuse'],
        alarm: [alarmPick === 3],
        opc: [opc === 'ns=2;s=Line1.Tank.Level']
    }[id][i];
}
app.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.lab) { page = d.lab; labNote = ''; return render() }
    if (!d.lb) return;
    const [a, x, y] = d.lb.split(':');
    if (a === 'check') { const ok = checkTask(x, +y); if (ok) pass(x + y); labNote = ok ? `<span class="ok">${t('Benar!', 'Correct!')}</span>` : `<span class="no">${t('Belum tepat.', 'Not yet.')}</span>` }
    else { labNote = ''; if (a === 'run') pid.res = simPID(pid.kp, pid.ki, pid.kd); else if (a === 'alarm') alarmPick = +x; else opc = d.lb.slice(5) }
    render();
});
app.addEventListener('input', e => {
    const d = e.target.dataset;
    if (d.pid) { pid[d.pid] = +e.target.value; document.getElementById('o-' + d.pid).textContent = e.target.value }
    if (d.sig) sig[d.sig] = e.target.value;
});
app.addEventListener('change', e => { const d = e.target.dataset; if (d.mm) { mm[d.mm] = e.target.value; labNote = ''; render() } });