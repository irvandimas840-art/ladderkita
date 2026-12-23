const $=s=>document.querySelector(s), app=$('#app');
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
let lang=store.get('lang')||'id', user=store.get('user')||'', page='home';
let done=[];try{done=JSON.parse(store.get('done'))||[]}catch(e){}
const t=(id,en)=>lang==='id'?id:en;
const C=(a,nc=false)=>({a,nc});

/* ---------- ladder ---------- */
const SC=[
 {t:['Saklar menyalakan motor','A switch runs the motor'],d:['Motor (Q0) menyala saat I0 ON.','Motor (Q0) runs while I0 is ON.'],
  sol:[{br:[[C('I0')]],tail:[],out:'Q0'}],f:(i)=>({Q0:i.I0})},
 {t:['Dua syarat (AND)','Two conditions (AND)'],d:['Motor menyala hanya jika I0 dan I1 ON. Susun seri.','Motor runs only if I0 and I1 are ON. Put them in series.'],
  sol:[{br:[[C('I0'),C('I1')]],tail:[],out:'Q0'}],f:i=>({Q0:i.I0&&i.I1})},
 {t:['Salah satu (OR)','Either one (OR)'],d:['Motor menyala jika I0 atau I1 ON. Tambahkan cabang.','Motor runs if I0 or I1 is ON. Add a branch.'],
  sol:[{br:[[C('I0')],[C('I1')]],tail:[],out:'Q0'}],f:i=>({Q0:i.I0||i.I1})},
 {t:['Kebalikan (NOT)','Inverted (NOT)'],d:['Lampu (Q1) menyala saat I0 OFF. Pakai kontak NC.','Lamp (Q1) is on while I0 is OFF. Use an NC contact.'],
  sol:[{br:[[C('I0',true)]],tail:[],out:'Q1'}],f:i=>({Q1:!i.I0})},
 {t:['Start/Stop motor','Motor start/stop'],push:1,d:['I0 = tombol Start, I1 = tombol Stop (keduanya NO). Motor tetap jalan setelah Start dilepas.','I0 = Start button, I1 = Stop button (both NO). The motor keeps running after Start is released.'],
  sol:[{br:[[C('I0')],[C('Q0')]],tail:[C('I1',true)],out:'Q0'}],seq:[[0,0,0],[1,0,1],[0,0,1],[0,1,0],[0,0,0],[1,1,0]]},
 {t:['Timer tunda 3 detik','3-second delay timer'],d:['Tahan I0 ON. Setelah 3 detik lampu (Q1) menyala. Pakai dua baris: T0 lalu Q1.','Keep I0 ON. After 3 seconds the lamp (Q1) turns on. Use two rungs: T0, then Q1.'],
  sol:[{br:[[C('I0')]],tail:[],out:'T0'},{br:[[C('T0')]],tail:[],out:'Q1'}],timer:1}
];
let sc=0, prog, st, inp={I0:false,I1:false};
const blank=()=>({br:[[]],tail:[],out:'Q0'});
const fresh=()=>({Q0:false,Q1:false,T0:false,acc:0});
function scan(p,i,s,dt){
 const on=c=>{const v=c.a[0]==='I'?i[c.a]:s[c.a];return c.nc?!v:!!v};
 const res=[];let timed=false;
 for(const r of p){
  const br=r.br.filter(b=>b.length);
  const v=(br.length?br.some(b=>b.every(on)):r.tail.length>0)&&r.tail.every(on);
  res.push(v);
  if(r.out==='T0'){timed=timed||v}else s[r.out]=v;
  if(r.out==='T0'){s.acc=v?Math.min(3,s.acc+dt):0;s.T0=s.acc>=3}
 }
 if(!p.some(r=>r.out==='T0')){s.acc=0;s.T0=false}
 return res;
}
/* outputs without a rung stay off because s starts fresh */
function grade(p,k){
 const q=SC[k],s=fresh(),run=(a,b,sec)=>{for(let n=0;n<Math.max(2,sec*10);n++)scan(p,{I0:!!a,I1:!!b},s,.1)};
 if(q.seq)return q.seq.every(([a,b,m])=>{run(a,b,0);return s.Q0===!!m});
 if(q.timer){run(1,0,2.5);if(s.Q1)return false;run(1,0,1);if(!s.Q1)return false;run(0,0,0);if(s.Q1)return false;run(1,0,1);return !s.Q1}
 return [[0,0],[1,0],[0,1],[1,1],[0,0]].every(([a,b])=>{run(a,b,0);return Object.entries(q.f({I0:!!a,I1:!!b})).every(([o,v])=>s[o]===!!v)});
}
function mnemonic(){
 return prog.map(r=>{const br=r.br.filter(b=>b.length),L=[];
  br.forEach((b,i)=>{b.forEach((c,j)=>{let op=j?'AND':i&&b.length===1?'OR':'LD';L.push(op+(c.nc?' NOT':'')+' '+c.a)});if(i&&b.length>1)L.push('OR LD')});
  r.tail.forEach((c,j)=>L.push((br.length||j?'AND':'LD')+(c.nc?' NOT':'')+' '+c.a));
  if(L.length)L.push(r.out==='T0'?'TIM T0 3s':'OUT '+r.out);return L.join('\n')}).filter(Boolean).join('\n')||t('(belum ada program)','(no program yet)');
}
const ADDR=['I0','I1','Q0','Q1','T0'];
let pick={a:'I0',nc:false};
const NAME=a=>({I0:'I0',I1:'I1',Q0:t('Q0 motor','Q0 motor'),Q1:t('Q1 lampu','Q1 lamp'),T0:'T0 3s'}[a]);
function openLab(k){sc=k;prog=[blank()];if(SC[k].timer)prog=[blank(),blank()];st=fresh();inp={I0:false,I1:false};page='lab';render()}
const ct=(c,r,b,j)=>`<button class="ct" data-del="${r},${b},${j}" data-c="${c.a},${+c.nc}" title="${t('Klik untuk hapus','Click to remove')}">${c.nc?'─|/|─':'─| |─'}<br>${c.a}</button>`;
function ladderHTML(){
 return prog.map((r,i)=>`<div class="rung">
 <div class="br">${r.br.map((b,j)=>`<div>${b.map((c,k)=>ct(c,i,j,k)).join('')}<button data-add="${i},${j}">+</button></div>`).join('')}
 <div><button data-branch="${i}">+ ${t('cabang (OR)','branch (OR)')}</button></div></div>
 ${r.tail.map((c,k)=>ct(c,i,'t',k)).join('')}<button data-add="${i},t" title="${t('Seri setelah cabang','In series after branches')}">+ ${t('seri','series')}</button>
 <span class="wire"></span><select data-out="${i}" class="coil" aria-label="Output">${['Q0','Q1','T0'].map(o=>`<option value="${o}" ${o===r.out?'selected':''}>( ${NAME(o)} )</option>`).join('')}</select></div>`).join('');
}
function labHTML(){
 const q=SC[sc];
 return `<h2>${sc+1}. ${t(...q.t)}</h2><p>${t(...q.d)}</p>
 <div class="card"><div class="row"><b>${t('1. Pilih kontak','1. Pick a contact')}</b>${ADDR.map(a=>`<button data-pick="${a}" aria-pressed="${pick.a===a}">${a}</button>`).join('')}
 <button data-nc="0" aria-pressed="${!pick.nc}">NO</button><button data-nc="1" aria-pressed="${pick.nc}">NC</button></div>
 <p>${t('2. Tekan + untuk memasang. Tekan kontak untuk menghapusnya.','2. Press + to place it. Press a contact to remove it.')}</p>
 <div class="scroll">${ladderHTML()}</div>
 <div class="row" style="margin-top:10px"><button data-act="rung">+ ${t('Baris','Rung')}</button><button data-act="clear">${t('Ulangi','Reset')}</button><button data-act="sol">${t('Lihat jawaban','Show answer')}</button><button class="p" data-act="check">${t('Cek jawaban','Check answer')}</button></div>
 <div id="msg" class="msg" role="status"></div></div>
 <div class="card stage">
 <div class="row">${['I0','I1'].map(a=>`<button class="push" data-in="${a}">${a}<br>${q.push?(a==='I0'?'Start':'Stop'):t('saklar','switch')}</button>`).join('')}</div>
 <div><svg id="fan" class="fan" viewBox="0 0 90 90" aria-label="Motor"><circle cx="45" cy="45" r="42" fill="none" stroke="currentColor" stroke-width="3"/><g fill="currentColor"><path d="M45 45C30 30 35 8 45 8s12 22 0 37"/><path d="M45 45C65 40 82 54 77 64S55 65 45 45"/><path d="M45 45C40 65 18 73 13 64s13-24 32-19"/></g></svg><div>Motor Q0</div></div>
 <div><div id="lamp" class="lamp"></div><div>${t('Lampu','Lamp')} Q1</div></div>
 <div style="font-family:var(--m)">T0<br><span id="tm">0.0</span> / 3.0 s</div></div>
 <div class="card"><h3>Mnemonic</h3><div class="scroll"><pre>${mnemonic()}</pre></div></div>`;
}
setInterval(()=>{
 if(page!=='lab'||!$('#fan'))return;
 const s=st;['Q0','Q1'].forEach(o=>{if(!prog.some(r=>r.out===o))s[o]=false});
 scan(prog,inp,s,.1);
 $('#fan').classList.toggle('live',s.Q0);$('#fan').style.color=s.Q0?'var(--on)':'var(--mut)';
 $('#lamp').classList.toggle('live',s.Q1);$('#tm').textContent=s.acc.toFixed(1);
 document.querySelectorAll('[data-c]').forEach(e=>{const [a,nc]=e.dataset.c.split(',');const v=!!(a[0]==='I'?inp[a]:s[a]);e.classList.toggle('live',nc==='1'?!v:v)});
 document.querySelectorAll('[data-out]').forEach(e=>e.classList.toggle('live',!!s[e.value]));
 document.querySelectorAll('[data-in]').forEach(e=>e.classList.toggle('live',inp[e.dataset.in]));
},100);

/* ---------- modbus ---------- */
let mb={id:1,fc:3,ad:0,val:2,regs:[220,15,1480,0,75]}, mbOut='';
function crc(b){let c=0xFFFF;for(const x of b){c^=x;for(let i=0;i<8;i++)c=c&1?(c>>1)^0xA001:c>>1}return[c&255,c>>8]}
const hx=n=>n.toString(16).toUpperCase().padStart(2,'0');
const frame=(b,l)=>`<div class="bytes">${b.map((x,i)=>`<span>${hx(x)}<small>${l[i]||''}</small></span>`).join('')}</div>`;
function send(){
 const {id,fc,ad,val}=mb, req=[id,fc,ad>>8,ad&255,val>>8,val&255];
 let res,rl,note;
 const bad=fc===3?(val<1||ad+val>mb.regs.length):ad>=mb.regs.length;
 if(id!==1){mbOut=`<p class="msg no">${t('Tidak ada balasan (timeout). Perangkat ini memakai Slave ID 1.','No reply (timeout). This device uses Slave ID 1.')}</p>${frame([...req,...crc(req)],['ID','FC'])}`;return}
 if(bad){res=[id,fc|0x80,2];rl=['ID','Error','Code'];note=t('Kode 02: alamat tidak ada. Register yang tersedia 0 sampai 4.','Code 02: illegal address. Registers 0 to 4 exist.')}
 else if(fc===3){const d=mb.regs.slice(ad,ad+val);res=[id,3,val*2];d.forEach(v=>res.push(v>>8,v&255));rl=['ID','FC','Bytes',...d.flatMap((v,i)=>['R'+(ad+i)+' Hi','Lo'])];note=t('Nilai terbaca: ','Values read: ')+d.join(', ')}
 else{mb.regs[ad]=val;res=req.slice();rl=['ID','FC','Addr Hi','Lo','Data Hi','Lo'];note=t('Register ditulis. Balasannya sama dengan request.','Register written. The reply echoes the request.')}
 mbOut=`<h3>Request</h3>${frame([...req,...crc(req)],['ID','FC','Addr Hi','Lo',fc===3?'Qty Hi':'Data Hi','Lo','CRC','CRC'])}<h3 style="margin-top:12px">Response</h3>${frame([...res,...crc(res)],[...rl,...Array(res.length-rl.length).fill(''),'CRC','CRC'])}<p class="msg ${bad?'no':'ok'}">${note}</p>`;
}
const mbHTML=()=>`<h2>Lab Modbus RTU</h2><p>${t('Coba: baca 2 holding register mulai alamat 0 dari Slave ID 1. Lalu coba alamat 9 dan lihat errornya.','Try it: read 2 holding registers from address 0 on Slave ID 1. Then try address 9 and see the error.')}</p>
 <div class="card row"><label>Slave ID <input id="m-id" type="number" min="1" max="247" value="${mb.id}" style="width:80px"></label>
 <label>Function <select id="m-fc"><option value="3" ${mb.fc===3?'selected':''}>03 ${t('Baca','Read')}</option><option value="6" ${mb.fc===6?'selected':''}>06 ${t('Tulis','Write')}</option></select></label>
 <label>${t('Alamat','Address')} <input id="m-ad" type="number" min="0" max="65535" value="${mb.ad}" style="width:90px"></label>
 <label>${mb.fc===3?t('Jumlah','Quantity'):t('Nilai','Value')} <input id="m-val" type="number" min="0" max="65535" value="${mb.val}" style="width:90px"></label>
 <button class="p" data-act="send">${t('Kirim','Send')}</button></div>
 ${mbOut?`<div class="card">${mbOut}</div>`:''}
 <div class="card"><h3>${t('Perangkat virtual (power meter)','Virtual device (power meter)')}</h3><div class="scroll"><table><tr><th>${t('Alamat','Address')}</th><th>${t('Nilai','Value')}</th></tr>${mb.regs.map((v,i)=>`<tr><td>${i}</td><td>${v}</td></tr>`).join('')}</table></div></div>`;

/* ---------- wiring ---------- */
const WIRES=[['+24V','Start 1'],['Start 2','PLC I0'],['+24V','Stop 1'],['Stop 2','PLC I1'],['0V','PLC COM'],['PLC Q0','Relay A1'],['Relay A2','0V']];
const TERM=['+24V','0V','Start 1','Start 2','Stop 1','Stop 2','PLC I0','PLC I1','PLC COM','PLC Q0','Relay A1','Relay A2'];
let wired=[],sel=null,wmsg='';
const same=(w,a,b)=>(w[0]===a&&w[1]===b)||(w[0]===b&&w[1]===a);
function tap(x){
 if(!sel||sel===x){sel=sel===x?null:x;wmsg='';return}
 const w=WIRES.find(w=>same(w,sel,x));
 if(!w)wmsg=`<span class="no">${sel} → ${x}: ${t('sambungan salah, coba lagi.','wrong connection, try again.')}</span>`;
 else{if(!wired.includes(w))wired.push(w);wmsg=`<span class="ok">${t('Benar','Correct')}: ${sel} → ${x}</span>`}
 sel=null;
}
const wireHTML=()=>`<h2>${t('Latihan wiring','Wiring practice')}</h2><p>${t('Sambungkan tombol Start dan Stop ke input PLC, lalu output Q0 ke koil relay. Contoh ini memakai input sinking (COM ke 0V) dan output PNP. Tekan dua terminal untuk menarik kabel.','Wire the Start and Stop buttons to the PLC inputs, then output Q0 to the relay coil. This example uses sinking inputs (COM to 0V) and a PNP output. Press two terminals to run a wire.')}</p>
 <div class="card"><div class="row">${TERM.map(x=>`<button data-term="${x}" aria-pressed="${sel===x}">${x}</button>`).join('')}</div><p class="msg" role="status">${wmsg}</p></div>
 <div class="card"><h3>${wired.length} / ${WIRES.length} ${t('kabel','wires')}</h3>${wired.map(w=>`<div>✓ ${w[0]} — ${w[1]}</div>`).join('')}${wired.length===WIRES.length?`<p class="msg ok">${t('Selesai, rangkaian sudah benar!','Done, the circuit is correct!')}</p>`:''}<button data-act="unwire">${t('Ulangi','Reset')}</button></div>`;

/* ---------- components ---------- */
const COMP=[['PLC',['Otak kontrol: membaca input, menjalankan program, menggerakkan output.','The controller: reads inputs, runs the program, drives outputs.']],
['Push button NO / NC',['NO tersambung saat ditekan. NC terputus saat ditekan.','NO closes when pressed. NC opens when pressed.']],
['MCB',['Memutus arus saat beban lebih atau korsleting.','Trips on overload or short circuit.']],
['Relay',['Saklar kecil yang digerakkan koil, pemisah PLC dan beban.','A small coil-driven switch that separates the PLC from the load.']],
['Kontaktor',['Seperti relay, untuk arus besar seperti motor.','Like a relay, for large currents such as motors.'],'Contactor'],
['Thermal overload',['Melindungi motor dari panas karena beban lebih.','Protects a motor from overheating due to overload.']],
['Sensor proximity',['Mendeteksi benda logam tanpa sentuhan (tipe induktif).','Detects metal without contact (inductive type).'],'Proximity sensor']];

/* ---------- shell ---------- */
const langBtns=()=>`<div class="row" role="group" aria-label="Language"><button data-lang="id" aria-pressed="${lang==='id'}">Indonesia</button><button data-lang="en" aria-pressed="${lang==='en'}">English (US)</button></div>`;
function render(){
 document.documentElement.lang=lang==='id'?'id':'en-US';
 if(!user){app.innerHTML=`<div class="login"><h1>LadderKita</h1><p>${t('Belajar PLC dari nol, langsung di browser. Gratis.','Learn PLC from zero, right in your browser. Free.')}</p>
 <div class="card"><p>${t('Pilih bahasa','Choose a language')}</p>${langBtns()}
 <form id="f" style="margin-top:16px"><label for="nm">${t('Nama panggilan','Nickname')}</label><input id="nm" required maxlength="24" autocomplete="nickname"><button class="p" style="width:100%">${t('Masuk','Log in')}</button></form>
 <p style="margin:10px 0 0;font-size:13px">${t('Tanpa password. Nama dan progres hanya tersimpan di perangkat ini.','No password. Your name and progress stay on this device only.')}</p></div></div>`;
  $('#f').onsubmit=e=>{e.preventDefault();const v=$('#nm').value.trim();if(!v)return;user=v;store.set('user',v);page='home';render()};return}
 const nav=[['home',t('Latihan','Lessons')],['modbus','Modbus'],['wiring','Wiring'],['comp',t('Komponen','Components')]];
 let body='';
 if(page==='home')body=`<h1 id="hi"></h1><p>${done.length} / ${SC.length} ${t('latihan ladder selesai. Mulai dari nomor 1.','ladder lessons done. Start with number 1.')}</p><div class="grid">${SC.map((q,i)=>`<div class="card"><h3>${i+1}. ${t(...q.t)} ${done.includes(i)?'<span class="ok">✓</span>':''}</h3><p>${t(...q.d)}</p><button class="p" data-open="${i}">${t('Mulai','Start')}</button></div>`).join('')}</div>`;
 else if(page==='lab')body=labHTML();else if(page==='modbus')body=mbHTML();else if(page==='wiring')body=wireHTML();
 else body=`<h2>${t('Komponen dasar','Basic components')}</h2><div class="grid">${COMP.map(([n,d,en])=>`<div class="card"><h3>${lang==='en'&&en?en:n}</h3><p>${t(...d)}</p></div>`).join('')}</div>`;
 app.innerHTML=`<header class="row"><span class="brand">LadderKita</span>${langBtns()}<button data-act="out">${t('Keluar','Log out')}</button></header><nav class="row" style="margin-block:12px">${nav.map(([k,n])=>`<button data-page="${k}" aria-pressed="${page===k||(k==='home'&&page==='lab')}">${n}</button>`).join('')}</nav>${body}`;
 if($('#hi'))$('#hi').textContent=t('Halo, ','Hello, ')+user;
}
app.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.lang){const keep=$('#nm')&&$('#nm').value;lang=d.lang;store.set('lang',lang);mbOut='';wmsg='';render();if(keep)$('#nm').value=keep;return}
 if(d.page)page=d.page;
 else if(d.open)return openLab(+d.open);
 else if(d.pick)pick.a=d.pick;
 else if(d.nc)pick.nc=d.nc==='1';
 else if(d.add){const [r,j]=d.add.split(',');(j==='t'?prog[r].tail:prog[r].br[j]).push(C(pick.a,pick.nc))}
 else if(d.del){const [r,j,k]=d.del.split(',');const l=j==='t'?prog[r].tail:prog[r].br[j];l.splice(k,1);if(j!=='t'&&!l.length&&prog[r].br.length>1)prog[r].br.splice(j,1)}
 else if(d.branch)prog[d.branch].br.push([]);
 else if(d.term)tap(d.term);
 else if(d.act==='rung')prog.push(blank());
 else if(d.act==='clear')return openLab(sc);
 else if(d.act==='sol'){prog=JSON.parse(JSON.stringify(SC[sc].sol));st=fresh()}
 else if(d.act==='check'){const ok=grade(prog,sc);if(ok&&!done.includes(sc)){done.push(sc);store.set('done',JSON.stringify(done))}
  $('#msg').innerHTML=ok?`<p class="ok">${t('Benar! Programmu bekerja.','Correct! Your program works.')}</p>${sc<SC.length-1?`<button class="p" data-open="${sc+1}">${t('Latihan berikutnya','Next lesson')}</button>`:''}`:`<p class="no">${t('Belum tepat. Coba tombolnya dan baca lagi soalnya.','Not yet. Try the buttons and reread the task.')}</p>`;return}
 else if(d.act==='send'){const n=(i,max)=>Math.min(max,Math.max(0,Math.trunc(+$(i).value)||0));mb.id=n('#m-id',247);mb.ad=n('#m-ad',65535);mb.val=n('#m-val',65535);send()}
 else if(d.act==='unwire'){wired=[];sel=null;wmsg=''}
 else if(d.act==='out'){user='';store.set('user','')}
 else return;
 render();
});
app.addEventListener('change',e=>{
 if(e.target.dataset.out!==undefined){prog[e.target.dataset.out].out=e.target.value;st=fresh();render()}
 if(e.target.id==='m-fc'){mb.fc=+e.target.value;mb.val=mb.fc===3?2:100;mbOut='';render()}
});
/* inputs: momentary for start/stop, toggle otherwise */
const press=(e,v)=>{const b=e.target.closest&&e.target.closest('[data-in]');if(b&&SC[sc].push){inp[b.dataset.in]=v;return true}};
app.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-in]');if(!b)return;if(SC[sc].push){b.setPointerCapture(e.pointerId);inp[b.dataset.in]=true}});
['pointerup','pointercancel','lostpointercapture'].forEach(n=>app.addEventListener(n,e=>press(e,false)));
app.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')press(e,true)});
app.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter')press(e,false)});
app.addEventListener('click',e=>{const b=e.target.closest('[data-in]');if(b&&!SC[sc].push)inp[b.dataset.in]=!inp[b.dataset.in]});
render();
