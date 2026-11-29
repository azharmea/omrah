/* হজ ও ওমরা সাথী — মূল কোড
   কাঠামো: route() ঠিকানা (#home, #umrah …) দেখে view-এ HTML বসায়।
   লেখা আসে content.js / planner.js / quran.js থেকে। */
{
const C = window.CONTENT, P = window.PLANNER, Q = window.QURAN;
const $ = s => document.querySelector(s);
const view = $("#view");
const SITE = "https://omra.ilmchat.com/";
const IS_APP = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const VERSION = "1.1.0";

/* ---------- ছোট সহায়ক ---------- */
const bn = n => String(n).replace(/\d/g, d => "০১২৩৪৫৬৭৮৯"[d]);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const store = {
  get(k, d){ try{ const v = localStorage.getItem("sathi-"+k); return v===null ? d : JSON.parse(v) }catch(e){ return d } },
  set(k, v){ try{ localStorage.setItem("sathi-"+k, JSON.stringify(v)) }catch(e){} }
};
function toast(t){ const el=$("#toast"); el.textContent=t; el.classList.add("on"); clearTimeout(toast.t); toast.t=setTimeout(()=>el.classList.remove("on"),2200) }
const ICON = {
  play:'<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/></svg>',
  copy:'<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 011-1h10"/></svg>',
  dl:'<svg viewBox="0 0 24 24"><path d="M12 4v11m-5-5l5 5 5-5M5 20h14"/></svg>'
};

/* ---------- লেখার আকার ---------- */
const sizes=[16,17,19,21,23];
let fsi = store.get("fs", 1);
const applyFs = () => document.documentElement.style.setProperty("--fs", sizes[fsi]+"px");
applyFs();
$("#fontBtn").onclick = () => { fsi = (fsi+1)%sizes.length; store.set("fs",fsi); applyFs(); toast("লেখার আকার: "+bn(fsi+1)+" / ৫") };

/* ---------- শহর ও নামাজের সময় (adhan.js, অফলাইনে) ---------- */
const CITIES = {
  makkah:{n:"মক্কা", lat:21.4225, lng:39.8262, tz:"Asia/Riyadh", m:"UmmAlQura"},
  madinah:{n:"মদিনা", lat:24.4672, lng:39.6111, tz:"Asia/Riyadh", m:"UmmAlQura"},
  jeddah:{n:"জেদ্দা", lat:21.5433, lng:39.1728, tz:"Asia/Riyadh", m:"UmmAlQura"},
  riyadh:{n:"রিয়াদ", lat:24.7136, lng:46.6753, tz:"Asia/Riyadh", m:"UmmAlQura"},
  dhaka:{n:"ঢাকা", lat:23.8103, lng:90.4125, tz:"Asia/Dhaka", m:"Karachi", hanafi:true},
  chittagong:{n:"চট্টগ্রাম", lat:22.3569, lng:91.7832, tz:"Asia/Dhaka", m:"Karachi", hanafi:true},
  sylhet:{n:"সিলেট", lat:24.8949, lng:91.8687, tz:"Asia/Dhaka", m:"Karachi", hanafi:true}
};
const PN = {fajr:"ফজর", sunrise:"সূর্যোদয়", dhuhr:"যোহর", asr:"আসর", maghrib:"মাগরিব", isha:"ইশা"};
function cityKey(){ const p = planInfo(); if(p && p.today) return p.today.city; return store.get("city","makkah") }
function prayerTimes(date, ck){
  const c = CITIES[ck]; if(!window.adhan) return null;
  const params = adhan.CalculationMethod[c.m]();
  if(c.hanafi) params.madhab = adhan.Madhab.Hanafi;
  return new adhan.PrayerTimes(new adhan.Coordinates(c.lat,c.lng), date, params);
}
const fmtT = (d, tz) => bn(new Intl.DateTimeFormat("en-GB",{hour:"numeric",minute:"2-digit",hour12:true,timeZone:tz}).format(d)).replace("am","এএম").replace("pm","পিএম");
function hijri(d, tz){ try{ return new Intl.DateTimeFormat("bn-BD-u-ca-islamic-umalqura",{day:"numeric",month:"long",year:"numeric",timeZone:tz}).format(d).replace("যুগ","হিজরি") }catch(e){ return "" } }
function greg(d, tz){ return new Intl.DateTimeFormat("bn-BD",{weekday:"long",day:"numeric",month:"long",timeZone:tz}).format(d) }

/* ---------- অডিও (everyayah — মিশারি আলাফাসি) ----------
   দোয়ার আয়াত অ্যাপের ভেতরে থাকে (audio/)। সূরার আয়াত সাইট থেকে আসে, চাইলে ডাউনলোড করে অফলাইনে রাখা যায়। */
const DUA_AUDIO = new Set(window.DUA_AUDIO_LIST || []);
const pad = n => String(n).padStart(3,"0");
const aFile = (s,a) => pad(s)+pad(a)+".mp3";
const aUrl = (s,a) => { const f = "audio/"+aFile(s,a); return (IS_APP && !DUA_AUDIO.has(aFile(s,a))) ? SITE+f : f };
const AC = "sathi-audio-v1";
const audio = new Audio();
let queue = [], qi = 0, onAyah = null;
async function srcFor(url){
  try{ const r = await caches.match(url); if(r){ return URL.createObjectURL(await r.blob()) } }catch(e){}
  return url;
}
async function playQueue(list, title, sub, cb, start){
  queue = list; qi = start||0; onAyah = cb||null;
  $("#player").hidden = false; $("#pTitle").textContent = title; $("#pSub").textContent = sub||"";
  await playCur();
}
async function playCur(){
  if(qi >= queue.length){ stopAudio(); return }
  const it = queue[qi];
  if(audio.src.startsWith("blob:")) URL.revokeObjectURL(audio.src);
  audio.src = await srcFor(it.url);
  onAyah && onAyah(it);
  try{ await audio.play() }catch(e){ toast("অডিও চালু করা যায়নি — ইন্টারনেট সংযোগ দেখুন") }
}
function stopAudio(){ audio.pause(); queue=[]; $("#player").hidden = true; onAyah && onAyah(null); onAyah=null }
audio.onended = () => { qi++; playCur() };
audio.onerror = () => { if(queue.length){ toast("অডিও পাওয়া যায়নি — অফলাইনে থাকলে আগে ডাউনলোড করে রাখুন"); stopAudio() } };
audio.onplay = audio.onpause = () => { $("#pIcon").setAttribute("d", audio.paused ? "M8 5v14l11-7z" : "M7 5h4v14H7zM13 5h4v14h-4z") };
$("#pPlay").onclick = () => audio.paused ? audio.play() : audio.pause();
$("#pClose").onclick = stopAudio;
async function download(urls, label){
  if(!("caches" in window)){ toast("এই ব্রাউজারে ডাউনলোড সম্ভব নয়"); return false }
  const c = await caches.open(AC); let ok=0;
  for(const u of urls){
    try{ if(await c.match(u)){ ok++; continue } const r = await fetch(u,{mode:"cors"}); if(r.ok){ await c.put(u, r); ok++ } }catch(e){}
    toast(label+": "+bn(ok)+" / "+bn(urls.length));
  }
  toast(ok===urls.length ? "আলহামদুলিল্লাহ — অফলাইনের জন্য সংরক্ষিত" : "কিছু ফাইল নামানো যায়নি — পরে আবার চেষ্টা করুন");
  return ok===urls.length;
}

/* ---------- কুরআনের আয়াত পার্স ("2:125" বা "20:25-28") ---------- */
function qRange(q){ const [s,r]=q.split(":"); const [a,b]=r.split("-").map(Number); const out=[]; for(let i=a;i<=(b||a);i++) out.push([+s,i]); return out }

/* ---------- দোয়া কার্ড ---------- */
const DUA = Object.fromEntries(C.duas.map(d=>[d.id,d]));
function duaCard(d, showCat){
  let arHtml, bnTxt, play = false;
  if(d.q){
    const ay = qRange(d.q).map(([s,a]) => ({s,a,...Q.ayat[s+":"+a]}));
    arHtml = `<span class="qr">${ay.map(x=>esc(x.ar)+` ﴿${bn(x.a)}﴾`).join(" ")}</span>`;
    bnTxt = ay.map(x=>x.bn).join(" ");
    play = true;
  } else {
    arHtml = `<span class="ar">${esc(d.ar)}</span>`; bnTxt = d.bn;
  }
  return `<div class="dua" id="d-${d.id}">
    ${showCat?`<div class="cat">${esc(d.cat)}</div>`:""}<div class="dt">${esc(d.t)}</div>
    ${d.pre?`<div class="pre">${esc(d.pre)}</div>`:""}
    ${arHtml}
    ${d.tr?`<div class="tr">${esc(d.tr)}</div>`:""}
    <div class="bn">${esc(bnTxt)}</div>
    ${d.note?`<div class="nt">${esc(d.note)}</div>`:""}
    <div class="acts">${play?`<button class="btn p" data-play="${d.id}">${ICON.play} শুনুন</button>`:""}<button class="btn" data-copy="${d.id}">${ICON.copy} কপি</button></div>
    <div class="ref">সূত্র: ${esc(d.ref)}</div></div>`;
}
function bindDuas(root){
  root.querySelectorAll("[data-play]").forEach(b => b.onclick = () => {
    const d = DUA[b.dataset.play];
    playQueue(qRange(d.q).map(([s,a])=>({url:aUrl(s,a)})), d.t, "মিশারি রাশিদ আলাফাসি");
  });
  root.querySelectorAll("[data-copy]").forEach(b => b.onclick = async () => {
    const d = DUA[b.dataset.copy];
    const txt = d.q ? qRange(d.q).map(([s,a])=>Q.ayat[s+":"+a].ar).join(" ")+"\n"+qRange(d.q).map(([s,a])=>Q.ayat[s+":"+a].bn).join(" ") : d.ar+"\n"+(d.tr||"")+"\n"+d.bn;
    try{ await navigator.clipboard.writeText(d.t+"\n\n"+txt+"\n\n("+d.ref+") — হজ ও ওমরা সাথী"); toast("কপি হয়েছে") }catch(e){ toast("কপি করা যায়নি") }
  });
}
const withDuas = html => html.replace(/\[\[dua:([\w-]+)\]\]/g, (_,id) => DUA[id] ? duaCard(DUA[id]) : "");

/* ---------- কাউন্টার (তাওয়াফ / সাঈ) ---------- */
function openCounter(kind){
  const el = $("#counter"), key = "cnt-"+kind; let n = store.get(key,0);
  const isSai = kind==="sai", R=120, L=2*Math.PI*R;
  el.innerHTML = `<button class="x" aria-label="বন্ধ"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
   <h2>${isSai?"সাঈ কাউন্টার":"তাওয়াফ কাউন্টার"}</h2>
   <p class="hint">${isSai?"সাফা থেকে মারওয়া = ১ · মারওয়া থেকে সাফা = ২ · শেষ মারওয়ায়":"প্রতিবার হাজরে আসওয়াদ বরাবর এলে বড় বোতাম চাপুন"}</p>
   <div class="ring"><svg viewBox="0 0 260 260"><circle class="bg" cx="130" cy="130" r="${R}"/><circle class="fg" cx="130" cy="130" r="${R}" style="stroke-dasharray:${L}"/></svg><div class="num"><b>০</b><span>/ ৭ চক্কর</span></div></div>
   <div class="dir"></div>
   <button class="tap">${isSai?"পৌঁছেছি":"চক্কর শেষ"} +১</button>
   <div class="srow"><button data-a="minus">− এক কমান</button><button data-a="reset">আবার শুরু</button></div>`;
  const paint = () => {
    el.querySelector(".fg").style.strokeDashoffset = L*(1-n/7);
    el.querySelector(".num b").textContent = bn(n);
    el.querySelector(".dir").textContent = n>=7 ? (isSai?"আলহামদুলিল্লাহ — সাঈ সম্পন্ন। এখন হলক বা কসর।":"আলহামদুলিল্লাহ — তাওয়াফ সম্পন্ন। এখন দুই রাকাত সালাত।")
      : isSai ? (n%2===0?"এখন: সাফা → মারওয়া":"এখন: মারওয়া → সাফা")+" · "+bn(n+1)+" নম্বর চক্কর"
      : bn(n+1)+" নম্বর চক্কর চলছে"+(n<3?" · পুরুষ: রমল":"");
    store.set(key,n);
  };
  el.querySelector(".tap").onclick = () => { if(n<7){ n++; paint(); try{navigator.vibrate&&navigator.vibrate(n===7?[60,80,60]:35)}catch(e){} } };
  el.querySelector('[data-a=minus]').onclick = () => { if(n>0){n--;paint()} };
  el.querySelector('[data-a=reset]').onclick = () => { n=0; paint() };
  el.querySelector(".x").onclick = () => { el.hidden = true; try{ wake && wake.release() }catch(e){} };
  el.hidden = false; paint();
  let wake; try{ navigator.wakeLock && navigator.wakeLock.request("screen").then(w=>wake=w).catch(()=>{}) }catch(e){}
}

/* ---------- প্ল্যানার হিসাব ---------- */
function planDays(cfg){
  const mk = cfg.mk, md = 15-mk, days=[];
  const start = new Date(cfg.start+"T12:00:00");
  let mdCount = 0;
  for(let i=1;i<=15;i++){
    let type, city;
    if(cfg.order==="makkah"){
      if(i===1){type="arriveMakkah";city="makkah"}
      else if(i<=mk){type="makkah";city="makkah"}
      else if(i===mk+1){type="toMadinah";city="madinah"}
      else if(i<15){type="madinah";city="madinah"}
      else {type="departMadinah";city="madinah"}
    } else {
      if(i===1){type="arriveMadinah";city="madinah"}
      else if(i<=md){type="madinah";city="madinah"}
      else if(i===md+1){type="toMakkah";city="makkah"}
      else if(i<15){type="makkah";city="makkah"}
      else {type="departMakkah";city="makkah"}
    }
    const date = new Date(start.getTime()+(i-1)*864e5);
    const extra = [];
    if(date.getDay()===5) extra.push("friday");
    if(type==="madinah"){ mdCount++; if(mdCount===1) extra.push("baqi"); if(mdCount===2 || date.getDay()===6) extra.push("quba"); if(mdCount===3) extra.push("uhud") }
    days.push({i, type, city, date, extra:[...new Set(extra)]});
  }
  return days;
}
function planInfo(){
  const cfg = store.get("plan", null); if(!cfg) return null;
  const days = planDays(cfg);
  const now = new Date(); const d0 = new Date(cfg.start+"T00:00:00");
  const idx = Math.floor((now - d0)/864e5);
  return {cfg, days, today: (idx>=0 && idx<15) ? days[idx] : null, idx};
}
function dayAmal(day){
  const base = P[day.city], sp = P.special[day.type]||{}, slots = {};
  P.slots.forEach(s => slots[s] = [...(base[s]||[])]);
  [sp, ...day.extra.map(e=>P.special[e])].forEach(x => { if(x && x.add) for(const s in x.add) slots[s] = [...x.add[s], ...slots[s]] });
  return {slots, title: sp.title || (day.city==="makkah" ? "মক্কায় একটি দিন" : "মদিনায় একটি দিন"), note: sp.note||"", go: sp.go};
}

/* ---------- ভিউগুলো ---------- */
const ARCH = `<svg class="arch" viewBox="0 0 140 150" aria-hidden="true"><defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3dea0"/><stop offset="1" stop-color="#b8913f"/></linearGradient></defs><path d="M14 150V64C14 34 40 14 70 4c30 10 56 30 56 60v86" stroke="url(#ag)" stroke-width="2"/><path d="M26 150V66c0-24 20-40 44-50 24 10 44 26 44 50v84" stroke="url(#ag)" stroke-width=".8" opacity=".6"/><circle cx="70" cy="4" r="3" fill="#e4c77e" stroke="none"/><g transform="translate(44 94)" stroke="none"><path d="M0 8L14 0h44v50L44 56H0z" fill="#050913"/><rect y="8" width="44" height="48" fill="#0b1324" stroke="#e4c77e" stroke-width=".8"/><rect y="16" width="44" height="6" fill="url(#ag)"/><path d="M44 16l14-7v5l-14 8z" fill="#9c7a33"/><rect x="27" y="30" width="9" height="18" fill="none" stroke="#e4c77e" stroke-width=".8"/></g></svg>`;

const V = {};
let timer = null;

V.home = () => {
  const ck = cityKey(), c = CITIES[ck], now = new Date(), pt = prayerTimes(now, ck), plan = planInfo();
  let next = pt && pt.nextPrayer(); let nextTime = next && next!=="none" ? pt.timeForPrayer(next) : null;
  if(pt && (!next || next==="none")){ const t2 = prayerTimes(new Date(now.getTime()+864e5), ck); next="fajr"; nextTime=t2.fajr }
  const cur = pt && pt.currentPrayer();
  const um = store.get("done",{}), umDone = C.umrah.filter(s=>um[s.id]).length;
  let todayHtml = "";
  if(plan && plan.today){
    const a = dayAmal(plan.today);
    todayHtml = `<div class="card"><span class="city">${CITIES[plan.today.city].n} · দিন ${bn(plan.today.i)} / ১৫</span><h3 style="margin-top:6px">${esc(a.title)}</h3><p style="margin:4px 0 10px;color:var(--muted)">${esc(a.note || "প্রতিটি ওয়াক্তের আমল দেখতে প্ল্যানার খুলুন।")}</p><a class="btn p big" href="#planner">আজকের আমল দেখুন</a></div>`;
  } else if(plan && plan.idx < 0){
    todayHtml = `<div class="card"><b>সফর শুরু হতে বাকি ${bn(-plan.idx)} দিন</b><p style="margin:4px 0 10px;color:var(--muted)">এই সময়ে গাইডটি একবার পুরো পড়ে নিন এবং দরকারি অডিও ডাউনলোড করে রাখুন।</p><a class="btn big" href="#checklist">যাত্রার চেকলিস্ট</a></div>`;
  } else {
    todayHtml = `<div class="card"><b>১৫ দিনের প্ল্যানার</b><p style="margin:4px 0 10px;color:var(--muted)">সফর শুরুর তারিখ দিলে প্রতিদিন কোন ওয়াক্তে কী আমল করবেন, তা এখানে দেখাবে।</p><a class="btn p big" href="#planner">প্ল্যানার সাজান</a></div>`;
  }
  const order=["fajr","sunrise","dhuhr","asr","maghrib","isha"].filter(k=>k!=="sunrise");
  view.innerHTML = `
  <section class="hero">${ARCH}
    <div class="date">${esc(greg(now,c.tz))} · ${esc(hijri(now,c.tz))}</div>
    <h1>আসসালামু আলাইকুম</h1>
    ${pt?`<div class="pray"><div class="nx">${esc(c.n)} · পরের ওয়াক্ত</div><div class="nm">${PN[next]} <span style="font-size:1rem">${fmtT(nextTime,c.tz)}</span></div><div class="cd" id="cd"></div></div>`:""}
  </section>
  ${pt?`<div class="times">${order.map(k=>`<div class="${cur===k?"now":""}">${PN[k]}<b>${fmtT(pt[k],c.tz).replace(/ (এএম|পিএম)/,"")}</b></div>`).join("")}</div>
  <div style="text-align:right;font-size:.8rem;color:var(--muted)"><a href="#settings" style="color:var(--gold);text-decoration:none">শহর বদলান (${esc(c.n)})</a></div>`:""}
  ${todayHtml}
  <div class="sec"><h2>দ্রুত কাজ</h2></div>
  <div class="grid">
    <button class="tile" data-counter="tawaf"><i>৭</i><span>তাওয়াফ কাউন্টার<small>চক্কর গুনুন</small></span></button>
    <button class="tile" data-counter="sai"><i>৭</i><span>সাঈ কাউন্টার<small>সাফা–মারওয়া</small></span></button>
    <a class="tile" href="#umrah"><i>✓</i><span>ওমরা ধাপে ধাপে<small>${bn(umDone)} / ৮ সম্পন্ন</small></span></a>
    <a class="tile" href="#hajj"><i>⛰</i><span>হজ গাইড<small>তামাত্তু, দিন ধরে</small></span></a>
    <a class="tile" href="#tasbih"><i>◌</i><span>তাসবিহ<small>যিকির গুনুন</small></span></a>
    <a class="tile" href="#khata"><i>✎</i><span>দোয়ার খাতা<small>কার জন্য দোয়া করবেন</small></span></a>
    <a class="tile" href="#quran"><i>۞</i><span>কুরআন অডিও<small>তিলাওয়াত ও অর্থ</small></span></a>
    <a class="tile" href="#phrases"><i>ع</i><span>জরুরি আরবি<small>ট্যাক্সি, হাসপাতাল</small></span></a>
  </div>
  ${!IS_APP?`<a class="btn p big" style="margin-top:14px" href="download/hajj-omra-sathi.apk">অ্যান্ড্রয়েড অ্যাপ নামান (অফলাইনে চলে)</a>`:""}
  <div class="review"><span>⚠</span><span>এই অ্যাপের বিষয়বস্তু আলেমের চূড়ান্ত যাচাইয়ের অপেক্ষায়। কোনো মাসআলায় সন্দেহ হলে আপনার কাফেলার আলেমকে জিজ্ঞেস করুন।</span></div>
  <div class="foot"><div class="ar">تَقَبَّلَ اللهُ مِنَّا وَمِنْكُمْ</div>সদকায়ে জারিয়া · বিনামূল্যে · বিজ্ঞাপনমুক্ত</div>`;
  view.querySelectorAll("[data-counter]").forEach(b=>b.onclick=()=>openCounter(b.dataset.counter));
  if(pt && nextTime){
    const cd = $("#cd");
    const tick = () => { const ms = nextTime - new Date(); if(ms<=0){ route(); return } const h=Math.floor(ms/36e5), m=Math.floor(ms%36e5/6e4); cd.textContent = "বাকি "+(h?bn(h)+" ঘণ্টা ":"")+bn(m)+" মিনিট" };
    tick(); timer = setInterval(tick, 30000);
  }
};

function stepList(list, prefix, doneKey){
  const done = store.get(doneKey,{});
  return `<ul class="steps">${list.map(s=>`<li class="${done[s.id]?"ok":""}"><a href="#${s.id}"><span class="n">${done[s.id]?"✓":esc(s.k.replace("ধাপ ",""))}</span><span><b>${esc(s.t)}</b><small>${esc(s.k)}</small></span></a></li>`).join("")}</ul>`;
}
V.umrah = () => {
  const done = store.get("done",{}), n = C.umrah.filter(s=>done[s.id]).length;
  view.innerHTML = `<div class="page"><h1>ওমরা — ধাপে ধাপে</h1><div class="sub">العُمْرَة</div>
   <div class="card"><b>আপনার অগ্রগতি: ${bn(n)} / ৮</b><div class="prog"><i style="width:${n/8*100}%"></i></div><small style="color:var(--muted)">প্রতিটি ধাপ শেষে "সম্পন্ন" চাপুন। নতুন ওমরার আগে নিচের বোতামে আবার শূন্য থেকে শুরু করুন।</small></div>
   <div class="note"><b>সংক্ষেপে</b>ইহরাম → তাওয়াফ (৭ চক্কর) → দুই রাকাত ও যমযম → সাঈ (৭ চক্কর) → হলক/কসর।</div>
   ${stepList(C.umrah,"u","done")}
   <button class="btn big" id="resetU">নতুন ওমরা — অগ্রগতি মুছুন</button></div>`;
  $("#resetU").onclick = () => { store.set("done",{}); ["cnt-tawaf","cnt-sai"].forEach(k=>store.set(k,0)); toast("নতুন ওমরার জন্য প্রস্তুত"); route() };
};
V.hajj = () => {
  const done = store.get("hdone",{}), n = C.hajj.filter(s=>done[s.id]).length;
  view.innerHTML = `<div class="page"><h1>হজ — দিন ধরে নির্দেশনা</h1><div class="sub">الحَجّ</div>${C.hajjIntro}
   <div class="card"><b>আপনার অগ্রগতি: ${bn(n)} / ${bn(C.hajj.length)}</b><div class="prog"><i style="width:${n/C.hajj.length*100}%"></i></div></div>
   ${stepList(C.hajj,"h","hdone")}</div>`;
};
function stepView(list, s, doneKey, back){
  const i = list.indexOf(s), done = store.get(doneKey,{}), prev = list[i-1], nxt = list[i+1];
  view.innerHTML = `<div class="page"><span class="kick">${esc(s.k)}</span><h1>${esc(s.t)}</h1><div class="sub">${s.ar}</div>
   ${s.counter?`<button class="btn g big" style="margin-top:14px" data-counter="${s.counter}">${s.counter==="sai"?"সাঈ":"তাওয়াফ"} কাউন্টার খুলুন</button>`:""}
   ${withDuas(s.body)}
   <button class="done ${done[s.id]?"on":""}" id="dn"><span class="bx"></span>${done[s.id]?"সম্পন্ন হয়েছে":"এই ধাপ সম্পন্ন"}</button>
   <div class="pn">${prev?`<a href="#${prev.id}"><small>← আগের</small>${esc(prev.t)}</a>`:"<span></span>"}${nxt?`<a href="#${nxt.id}"><small>পরের →</small>${esc(nxt.t)}</a>`:`<a href="#${back}"><small>শেষ</small>তালিকায় ফিরুন</a>`}</div></div>`;
  bindDuas(view);
  view.querySelectorAll("[data-counter]").forEach(b=>b.onclick=()=>openCounter(b.dataset.counter));
  $("#dn").onclick = () => { const d = store.get(doneKey,{}); d[s.id]=!d[s.id]; store.set(doneKey,d); if(d[s.id]){ toast("আলহামদুলিল্লাহ"); if(nxt){ location.hash = nxt.id; return } } route() };
}

let duaCat = "সব";
V.duas = () => {
  const cats = ["সব", ...new Set(C.duas.map(d=>d.cat))];
  view.innerHTML = `<div class="page"><h1>দোয়া</h1><div class="sub">الأَدْعِيَة</div>
   <input class="search" id="ds" type="search" placeholder="দোয়া খুঁজুন… (যেমন: তাওয়াফ, সফর)">
   <div class="chips">${cats.map(c=>`<button class="${c===duaCat?"on":""}">${esc(c)}</button>`).join("")}</div>
   <div id="dl"></div><p style="font-size:.85rem;color:var(--muted)">▶ চিহ্নিত দোয়াগুলো কুরআনের আয়াত — মিশারি রাশিদ আলাফাসির তিলাওয়াত। হাদিসের দোয়ার অডিও পরে যোগ করা হবে ইনশাআল্লাহ।</p></div>`;
  const draw = () => {
    const q = $("#ds").value.trim();
    const list = C.duas.filter(d => (duaCat==="সব"||d.cat===duaCat) && (!q || (d.t+d.cat+(d.bn||"")+(d.tr||"")).includes(q)));
    $("#dl").innerHTML = list.length ? list.map(d=>duaCard(d,true)).join("") : `<p style="color:var(--muted)">কিছু পাওয়া যায়নি।</p>`;
    bindDuas($("#dl"));
  };
  view.querySelectorAll(".chips button").forEach(b=>b.onclick=()=>{ duaCat=b.textContent; view.querySelectorAll(".chips button").forEach(x=>x.classList.toggle("on",x===b)); draw() });
  $("#ds").oninput = draw; draw();
};

V.quran = () => {
  view.innerHTML = `<div class="page"><h1>কুরআন অডিও</h1><div class="sub">القُرْآن الكَرِيم</div>
   <p style="color:var(--muted)">ক্বারি: মিশারি রাশিদ আলাফাসি। আরবি পাঠ: উসমানি লিপি। বাংলা অর্থ: মুহিউদ্দীন খান।</p>
   <ul class="steps">${Q.surahs.map(s=>`<li><a href="#q-${s.id}"><span class="n">${bn(s.id)}</span><span><b>${esc(s.bn)} <span class="ar" style="font-weight:400;color:var(--gold)">${esc(s.ar)}</span></b><small>${bn(s.n)} আয়াত · ${esc(s.note)}</small></span></a></li>`).join("")}</ul></div>`;
};
function surahView(s){
  const urls = () => { const l = []; if(s.id!==1 && s.id!==9) l.push({url:aUrl(1,1),a:0}); for(let a=1;a<=s.n;a++) l.push({url:aUrl(s.id,a),a}); return l };
  view.innerHTML = `<div class="page"><h1>${esc(s.bn)}</h1><div class="sub">${esc(s.ar)}</div>
   <p style="color:var(--muted);font-size:.92rem">${esc(s.note)}</p>
   <div class="acts" style="justify-content:flex-start"><button class="btn p" id="pa">${ICON.play} পুরো সূরা শুনুন</button><button class="btn" id="dla">${ICON.dl} অফলাইনের জন্য নামান</button></div>
   <div>${s.v.map((v,i)=>`<div class="ayah" data-a="${i+1}"><div class="qr">${esc(v[0])} <span class="an">${bn(i+1)}</span></div><div class="bn">${bn(i+1)}. ${esc(v[1])}</div></div>`).join("")}</div></div>`;
  const hl = it => { view.querySelectorAll(".ayah.play").forEach(e=>e.classList.remove("play")); if(it&&it.a){ const e=view.querySelector(`.ayah[data-a="${it.a}"]`); if(e){ e.classList.add("play"); e.scrollIntoView({block:"center",behavior:"smooth"}) } } };
  $("#pa").onclick = () => playQueue(urls(), "সূরা "+s.bn, "মিশারি রাশিদ আলাফাসি", hl);
  view.querySelectorAll(".ayah").forEach(e => e.onclick = () => { const a=+e.dataset.a; const l=urls(); playQueue(l, "সূরা "+s.bn, "আয়াত "+bn(a)+" থেকে", hl, l.findIndex(x=>x.a===a)) });
  $("#dla").onclick = () => download(urls().map(x=>x.url), "সূরা "+s.bn);
}

V.hadith = () => {
  view.innerHTML = `<div class="page"><h1>ফজিলতের হাদিস</h1><div class="sub">فَضَائِل</div>
   ${C.hadith.map(h=>`<div class="hd"><b>${esc(h.t)}</b><p>“${esc(h.bn)}”</p><small>সূত্র: ${esc(h.ref)}</small></div>`).join("")}</div>`;
};

let selDay = null;
V.planner = () => {
  const plan = planInfo();
  if(!plan){ return plannerSetup() }
  if(selDay===null) selDay = plan.today ? plan.today.i : (plan.idx<0 ? 1 : 15);
  const day = plan.days[selDay-1], a = dayAmal(day), chk = store.get("pchk",{});
  view.innerHTML = `<div class="page"><h1>১৫ দিনের প্ল্যানার</h1>
   <div class="days">${plan.days.map(d=>`<button class="${d.i===selDay?"on":""} ${plan.today&&plan.today.i===d.i?"td":""}" data-d="${d.i}"><small>দিন</small><b>${bn(d.i)}</b><small>${CITIES[d.city].n}</small></button>`).join("")}</div>
   <div class="day-h"><span class="city">${CITIES[day.city].n}</span> <small style="color:var(--muted)">${esc(greg(day.date,"Asia/Riyadh"))} · ${esc(hijri(day.date,"Asia/Riyadh"))}</small><h3 style="font-size:1.25rem;margin-top:6px">${esc(a.title)}</h3>
   ${a.note?`<div class="note">${esc(a.note)}</div>`:""}${a.go?`<a class="btn g big" href="#${a.go}">ওমরার ধাপগুলো খুলুন</a>`:""}</div>
   ${P.slots.map(s=>a.slots[s].length?`<div class="slot"><h3>${esc(s)}</h3>${a.slots[s].map((it,j)=>{ const k=`${selDay}|${s}|${it[0]}`; return `<button class="chk ${chk[k]?"on":""}" data-k="${esc(k)}"><span class="bx"></span><span>${esc(it[0])}${it[1]&&DUA[it[1]]?` <a href="#duas" data-dua="${it[1]}">দোয়া ›</a>`:""}</span></button>` }).join("")}</div>`:"").join("")}
   <button class="btn big" id="replan" style="margin-top:20px">প্ল্যানারের সেটিংস বদলান</button></div>`;
  view.querySelectorAll("[data-d]").forEach(b=>b.onclick=()=>{ selDay=+b.dataset.d; route() });
  view.querySelector(".days .on").scrollIntoView({inline:"center",block:"nearest"});
  view.querySelectorAll(".chk").forEach(b=>b.onclick=e=>{ if(e.target.closest("a")) return; const c=store.get("pchk",{}); c[b.dataset.k]=!c[b.dataset.k]; store.set("pchk",c); b.classList.toggle("on",!!c[b.dataset.k]) });
  view.querySelectorAll("[data-dua]").forEach(l=>l.onclick=e=>{ e.preventDefault(); const d=DUA[l.dataset.dua]; duaCat=d.cat; location.hash="duas"; setTimeout(()=>{ const el=document.getElementById("d-"+d.id); el&&el.scrollIntoView({block:"center"}) },120) });
  $("#replan").onclick = plannerSetup;
};
function plannerSetup(){
  const cfg = store.get("plan",{start:new Date().toISOString().slice(0,10), order:"makkah", mk:9});
  view.innerHTML = `<div class="page form"><h1>প্ল্যানার সাজান</h1>
   <p style="color:var(--muted)">আপনার প্যাকেজ অনুযায়ী তথ্য দিন। পরে যেকোনো সময় বদলানো যাবে।</p>
   <label for="st">সফর শুরুর তারিখ (সৌদি আরবে পৌঁছানোর দিন)</label><input type="date" id="st" value="${esc(cfg.start)}">
   <label>প্রথমে কোথায় যাবেন?</label><div class="seg" id="or"><button data-v="makkah" class="${cfg.order==="makkah"?"on":""}">মক্কা</button><button data-v="madinah" class="${cfg.order==="madinah"?"on":""}">মদিনা</button></div>
   <label for="mk">মক্কায় কত দিন? (বাকি দিন মদিনায়)</label><select id="mk">${[4,5,6,7,8,9,10,11].map(n=>`<option value="${n}" ${n===cfg.mk?"selected":""}>মক্কায় ${bn(n)} দিন · মদিনায় ${bn(15-n)} দিন</option>`).join("")}</select>
   <button class="btn p big" id="sv" style="margin-top:20px">সংরক্ষণ করুন</button></div>`;
  let order = cfg.order;
  view.querySelectorAll("#or button").forEach(b=>b.onclick=()=>{ order=b.dataset.v; view.querySelectorAll("#or button").forEach(x=>x.classList.toggle("on",x===b)) });
  $("#sv").onclick = () => { const st=$("#st").value; if(!st){ toast("তারিখ দিন"); return } store.set("plan",{start:st, order, mk:+$("#mk").value}); selDay=null; toast("আলহামদুলিল্লাহ — প্ল্যানার তৈরি"); route() };
}

V.tips = () => {
  view.innerHTML = `<div class="page"><h1>উপদেশ ও পরামর্শ</h1><div class="sub">نَصَائِح</div>
   ${C.tips.map(t=>`<div class="card"><b ${t.bad?'style="color:var(--red)"':""}>${t.bad?"✕ ":""}${esc(t.t)}</b><ul>${t.items.map(i=>`<li>${esc(i)}</li>`).join("")}</ul></div>`).join("")}</div>`;
};
V.checklist = () => {
  const ck = store.get("bag",{});
  const all = C.checklist.flatMap(g=>g.items), n = all.filter(i=>ck[i]).length;
  view.innerHTML = `<div class="page"><h1>যাত্রার চেকলিস্ট</h1>
   <div class="card"><b>গোছানো হয়েছে: ${bn(n)} / ${bn(all.length)}</b><div class="prog"><i style="width:${n/all.length*100}%"></i></div></div>
   ${C.checklist.map(g=>`<div class="slot"><h3>${esc(g.g)}</h3>${g.items.map(i=>`<button class="chk ${ck[i]?"on":""}" data-k="${esc(i)}"><span class="bx"></span><span>${esc(i)}</span></button>`).join("")}</div>`).join("")}</div>`;
  view.querySelectorAll(".chk").forEach(b=>b.onclick=()=>{ const c=store.get("bag",{}); c[b.dataset.k]=!c[b.dataset.k]; store.set("bag",c); route() });
};
V.emergency = () => {
  view.innerHTML = `<div class="page"><h1>জরুরি নম্বর</h1>
   <div class="rows">${C.emergency.map(e=>`<div><b style="font-family:HindL;font-size:1.4rem">${esc(e.n)}</b><em>${esc(e.t)}</em><a class="btn p" style="margin-top:6px" href="tel:${esc(e.n)}">কল করুন</a></div>`).join("")}</div>
   <div class="note"><b>নিজের তথ্য</b>হোটেলের কার্ড, এজেন্সি/মুয়াল্লিমের নম্বর এবং দূতাবাসের নম্বর আলাদা কাগজে লিখে পকেটে রাখুন। মোবাইলের চার্জ শেষ হলেও যেন কাজে আসে।</div></div>`;
};
V.more = () => {
  const L = [["planner","১৫ দিনের প্ল্যানার","প্রতি ওয়াক্তের আমল","☾"],["tasbih","তাসবিহ","যিকির গুনুন","◌"],["khata","দোয়ার খাতা","কার জন্য দোয়া করবেন","✎"],["phrases","জরুরি আরবি বাক্য","দেখিয়ে কথা বলুন","ع"],["quran","কুরআন অডিও","তিলাওয়াত ও অর্থ","۞"],["hadith","ফজিলতের হাদিস","সূত্রসহ","❝"],["tips","উপদেশ ও পরামর্শ","স্বাস্থ্য, নিরাপত্তা, ভুল","✦"],["checklist","যাত্রার চেকলিস্ট","ব্যাগ গোছানো","☑"],["emergency","জরুরি নম্বর","অ্যাম্বুলেন্স, পুলিশ","✚"],["settings","সেটিংস ও তথ্য","শহর, অডিও, অ্যাপ সম্পর্কে","⚙"]];
  view.innerHTML = `<div class="page"><h1>আরও</h1><div class="grid" style="margin-top:14px">
   <button class="tile" data-counter="tawaf"><i>৭</i><span>তাওয়াফ কাউন্টার</span></button><button class="tile" data-counter="sai"><i>৭</i><span>সাঈ কাউন্টার</span></button>
   ${L.map(l=>`<a class="tile" href="#${l[0]}"><i>${l[3]}</i><span>${l[1]}<small>${l[2]}</small></span></a>`).join("")}</div></div>`;
  view.querySelectorAll("[data-counter]").forEach(b=>b.onclick=()=>openCounter(b.dataset.counter));
};
V.settings = () => {
  const ck = store.get("city","makkah");
  view.innerHTML = `<div class="page form"><h1>সেটিংস ও তথ্য</h1>
   <label for="ct">নামাজের সময়ের শহর</label><select id="ct">${Object.entries(CITIES).map(([k,c])=>`<option value="${k}" ${k===ck?"selected":""}>${c.n}</option>`).join("")}</select>
   <small style="color:var(--muted)">প্ল্যানার চালু থাকলে সফরের দিনগুলোতে মক্কা/মদিনা নিজে থেকে বেছে নেওয়া হয়।</small>
   ${IS_APP?`<label>নামাজের আগে মনে করিয়ে দেওয়া</label><select id="nt"><option value="-1">বন্ধ</option>${[0,10,15,20,30].map(m=>`<option value="${m}" ${store.get("notif",-1)===m?"selected":""}>${m?"আজানের "+bn(m)+" মিনিট আগে":"আজানের সময়"}</option>`).join("")}</select><small style="color:var(--muted)">প্ল্যানার চালু থাকলে সফরের দিনগুলোতে মক্কা/মদিনার সময় ধরে মনে করাবে।</small>`:""}
   <label>লেখার আকার</label><div class="seg"><button id="fsm">ছোট করুন −</button><button id="fsp">বড় করুন +</button></div>
   <label>অফলাইন অডিও</label><button class="btn big" id="dlall">${ICON.dl} সব সূরার অডিও নামান (প্রায় ৩০ MB)</button>
   <small style="color:var(--muted)">দোয়ার অডিও অ্যাপে আগে থেকেই আছে। হজ/ওমরায় যাওয়ার আগে বাসার ওয়াইফাইতে নামিয়ে রাখুন।</small>
   ${!IS_APP?`<label>অ্যাপ হিসেবে রাখুন</label><button class="btn big" id="inst">হোম স্ক্রিনে যোগ করুন</button><small style="color:var(--muted)">আইফোনে: Safari-এর শেয়ার বোতাম → "Add to Home Screen"।</small>`:""}
   <div class="card" style="margin-top:22px"><b>হজ ও ওমরা সাথী · সংস্করণ ${bn(VERSION)}</b>
    <p style="margin:6px 0">সম্পূর্ণ বিনামূল্যে, বিজ্ঞাপনমুক্ত, কোনো লগইন বা তথ্য সংগ্রহ নেই — উম্মাহর জন্য সদকায়ে জারিয়া। সব তথ্য শুধু আপনার ফোনেই থাকে।</p>
    <p style="margin:6px 0;font-size:.88rem;color:var(--muted)">কুরআনের পাঠ: উসমানি লিপি (quranenc.com)। বাংলা অর্থ: মুহিউদ্দীন খান। তিলাওয়াত: মিশারি রাশিদ আলাফাসি (everyayah.com)। নামাজের সময়: adhan.js। উৎস-কোড: github.com/azharmea/omrah</p>
    <p style="margin:6px 0;font-size:.88rem">প্রস্তুতকারক: AZ Group · ভুল পেলে জানান: azhar@ilmchat.com</p></div>
   <button class="btn big" id="rst" style="color:var(--red)">সব অগ্রগতি মুছে ফেলুন</button></div>`;
  $("#ct").onchange = e => { store.set("city", e.target.value); toast("শহর বদলানো হয়েছে"); scheduleNotifs() };
  const nt = $("#nt"); if(nt) nt.onchange = async e => { const v=+e.target.value; if(v>=0){ const ok = await notifPermission(); if(!ok){ toast("নোটিফিকেশনের অনুমতি দেওয়া হয়নি"); e.target.value="-1"; return } } store.set("notif",v); await scheduleNotifs(); toast(v<0?"মনে করানো বন্ধ":"আলহামদুলিল্লাহ — চালু হয়েছে") };
  $("#fsm").onclick = () => { fsi=Math.max(0,fsi-1); store.set("fs",fsi); applyFs() };
  $("#fsp").onclick = () => { fsi=Math.min(sizes.length-1,fsi+1); store.set("fs",fsi); applyFs() };
  $("#dlall").onclick = () => { const l=[aUrl(1,1)]; Q.surahs.forEach(s=>{ for(let a=1;a<=s.n;a++) l.push(aUrl(s.id,a)) }); download([...new Set(l)], "সূরার অডিও") };
  const ib = $("#inst"); if(ib) ib.onclick = async () => { if(window._bip){ window._bip.prompt(); window._bip=null } else toast("ব্রাউজারের মেনু থেকে \"Add to Home screen\" বেছে নিন") };
  $("#rst").onclick = () => { const b=$("#rst"); if(b.dataset.c){ ["done","hdone","pchk","bag","cnt-tawaf","cnt-sai","plan"].forEach(k=>{ try{localStorage.removeItem("sathi-"+k)}catch(e){} }); selDay=null; toast("মুছে ফেলা হয়েছে"); route() } else { b.dataset.c=1; b.textContent="নিশ্চিত? আবার চাপুন" } };
};


/* ---------- তাসবিহ ---------- */
let tsi = store.get("ts-i",0);
V.tasbih = () => {
  const T = C.tasbih, t = T[tsi] || T[0];
  let n = store.get("ts-n",0), total = store.get("ts-total",0);
  view.innerHTML = `<div class="page"><h1>তাসবিহ</h1>
   <div class="chips">${T.map((x,i)=>`<button class="${i===tsi?"on":""}" data-i="${i}">${esc(x.t)}</button>`).join("")}</div>
   <div class="tsb"><div class="ar" style="font-size:2rem;line-height:1.9">${esc(t.ar)}</div><div style="color:var(--muted)">${esc(t.t)}</div>
    <div class="ring sm"><svg viewBox="0 0 260 260"><circle class="bg" cx="130" cy="130" r="120"/><circle class="fg" cx="130" cy="130" r="120"/></svg><div class="num"><b id="tn">০</b><span>/ ${bn(t.n)}</span></div></div>
    <button class="tap" id="tt">চাপুন +১</button>
    <div class="srow"><button id="tr">শূন্য থেকে</button><span id="tot"></span></div>
    ${t.note?`<p class="note" style="text-align:left">${esc(t.note)}</p>`:""}</div></div>`;
  const L=2*Math.PI*120, fg=view.querySelector(".fg"); fg.style.strokeDasharray=L;
  const paint=()=>{ fg.style.strokeDashoffset=L*(1-Math.min(n,t.n)/t.n); $("#tn").textContent=bn(n); $("#tot").textContent="মোট: "+bn(total); store.set("ts-n",n); store.set("ts-total",total) };
  $("#tt").onclick=()=>{ n++; total++; if(n===t.n){ try{navigator.vibrate&&navigator.vibrate([60,80,60])}catch(e){} toast("আলহামদুলিল্লাহ — "+bn(t.n)+" বার পূর্ণ") } else { try{navigator.vibrate&&navigator.vibrate(20)}catch(e){} } paint() };
  $("#tr").onclick=()=>{ n=0; paint() };
  view.querySelectorAll(".chips button").forEach(b=>b.onclick=()=>{ tsi=+b.dataset.i; store.set("ts-i",tsi); store.set("ts-n",0); route() });
  paint();
};

/* ---------- দোয়ার খাতা ---------- */
V.khata = () => {
  const list = store.get("khata",[]), done = list.filter(x=>x.d).length;
  view.innerHTML = `<div class="page form"><h1>দোয়ার খাতা</h1>
   <p style="color:var(--muted)">কে কী দোয়া চেয়েছেন লিখে রাখুন। কাবার সামনে, আরাফায় বা তাহাজ্জুদে একে একে দোয়া করে টিক দিন।</p>
   <label for="kn">কার জন্য</label><input id="kn" placeholder="যেমন: আম্মা, রহিম ভাই">
   <label for="kr">কী দোয়া (ঐচ্ছিক)</label><input id="kr" placeholder="যেমন: সুস্থতা, চাকরি, হিদায়াত">
   <button class="btn p big" id="ka" style="margin-top:12px">খাতায় যোগ করুন</button>
   ${list.length?`<div class="card" style="margin-top:18px"><b>দোয়া করা হয়েছে: ${bn(done)} / ${bn(list.length)}</b><div class="prog"><i style="width:${done/list.length*100}%"></i></div></div>`:`<button class="btn big" id="ks" style="margin-top:12px">সাধারণ তালিকা দিয়ে শুরু করুন</button>`}
   <div id="kl">${list.map((x,i)=>`<div style="display:flex;gap:6px;align-items:stretch"><button class="chk ${x.d?"on":""}" data-i="${i}"><span class="bx"></span><span><b>${esc(x.n)}</b>${x.r?` — ${esc(x.r)}`:""}</span></button><button class="btn" data-del="${i}" aria-label="মুছুন" style="min-height:48px;padding:0 12px">✕</button></div>`).join("")}</div>
   ${list.length?`<div class="seg" style="margin-top:12px"><button id="kc">সব কপি</button><button id="kz">টিক মুছুন</button></div>`:""}</div>`;
  const save = l => { store.set("khata",l); route() };
  $("#ka").onclick = () => { const n=$("#kn").value.trim(); if(!n){ toast("নাম লিখুন"); return } save([...list,{n, r:$("#kr").value.trim(), d:false}]) };
  const ks=$("#ks"); if(ks) ks.onclick = () => save(C.khataStart.map(n=>({n, r:"", d:false})));
  view.querySelectorAll(".chk").forEach(b=>b.onclick=()=>{ const l=store.get("khata",[]); l[b.dataset.i].d=!l[b.dataset.i].d; save(l) });
  view.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{ const l=store.get("khata",[]); l.splice(+b.dataset.del,1); save(l) });
  const kc=$("#kc"); if(kc) kc.onclick = async () => { try{ await navigator.clipboard.writeText("আমার দোয়ার তালিকা:\n"+list.map((x,i)=>bn(i+1)+". "+x.n+(x.r?" — "+x.r:"")).join("\n")); toast("কপি হয়েছে") }catch(e){ toast("কপি করা যায়নি") } };
  const kz=$("#kz"); if(kz) kz.onclick = () => save(list.map(x=>({...x,d:false})));
};

/* ---------- জরুরি আরবি বাক্য ---------- */
V.phrases = () => {
  view.innerHTML = `<div class="page"><h1>জরুরি আরবি বাক্য</h1>
   <p style="color:var(--muted)">যেকোনো বাক্যে চাপ দিলে বড় করে দেখাবে — ট্যাক্সিচালক, দোকানদার বা নিরাপত্তাকর্মীকে ফোনটি দেখান।</p>
   ${C.phrases.map((g,gi)=>`<div class="slot"><h3>${esc(g.g)}</h3>${g.items.map((p,pi)=>`<button class="phr" data-g="${gi}" data-p="${pi}"><span class="ar">${esc(p[1])}</span><span class="pb">${esc(p[0])}</span><span class="pt">${esc(p[2])}</span></button>`).join("")}</div>`).join("")}</div>`;
  view.querySelectorAll(".phr").forEach(b=>b.onclick=()=>{
    const p = C.phrases[+b.dataset.g].items[+b.dataset.p], el=$("#counter");
    el.innerHTML = `<button class="x" aria-label="বন্ধ"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="big-ar ar">${esc(p[1])}</div><p class="hint" style="font-size:1.1rem">${esc(p[0])}</p><p class="hint">${esc(p[2])}</p>`;
    el.querySelector(".x").onclick=()=>{ el.hidden=true }; el.hidden=false;
  });
};

/* ---------- নামাজের নোটিফিকেশন (শুধু অ্যাপে) ---------- */
const LN = () => IS_APP && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
async function notifPermission(){ const ln=LN(); if(!ln) return false; try{ let p=await ln.checkPermissions(); if(p.display!=="granted") p=await ln.requestPermissions(); return p.display==="granted" }catch(e){ return false } }
function cityOn(date){
  const cfg = store.get("plan",null);
  if(cfg){ const i=Math.floor((date - new Date(cfg.start+"T00:00:00"))/864e5); if(i>=0&&i<15) return planDays(cfg)[i].city }
  return store.get("city","makkah");
}
async function scheduleNotifs(){
  const ln=LN(); if(!ln) return;
  try{
    const pend = await ln.getPending(); if(pend.notifications.length) await ln.cancel({notifications:pend.notifications.map(n=>({id:n.id}))});
    const mins = store.get("notif",-1); if(mins<0) return;
    const now = new Date(), list=[];
    for(let d=0; d<7; d++){
      const day = new Date(now.getTime()+d*864e5), ck=cityOn(day), pt=prayerTimes(day,ck);
      ["fajr","dhuhr","asr","maghrib","isha"].forEach((k,j)=>{
        const at = new Date(pt[k].getTime()-mins*6e4); if(at<=now) return;
        const name = (k==="dhuhr" && day.getDay()===5) ? "জুমা" : PN[k];
        list.push({id:1000+d*10+j, title: name+(mins?" — "+bn(mins)+" মিনিট পর":" — এখন"), body: mins?"মসজিদের দিকে রওনা দিন। আজান: "+fmtT(pt[k],CITIES[ck].tz):"আজানের সময় হয়েছে · "+CITIES[ck].n, schedule:{at, allowWhileIdle:true}, smallIcon:"ic_stat_sathi"});
      });
    }
    if(list.length) await ln.schedule({notifications:list});
  }catch(e){}
}

/* ---------- রাউটার ---------- */
const TITLES = {tasbih:"তাসবিহ", khata:"দোয়ার খাতা", phrases:"জরুরি আরবি", home:"হজ ও ওমরা সাথী", umrah:"ওমরা", hajj:"হজ", duas:"দোয়া", quran:"কুরআন অডিও", hadith:"ফজিলতের হাদিস", planner:"প্ল্যানার", tips:"উপদেশ", checklist:"চেকলিস্ট", emergency:"জরুরি নম্বর", more:"আরও", settings:"সেটিংস"};
const TAB_OF = {umrah:"umrah", hajj:"hajj", duas:"duas", home:"home"};
function route(){
  clearInterval(timer);
  const defaultRoute = location.hostname.startsWith("hajj.") ? "hajj" : "home";
  const h = (location.hash||"").slice(1) || defaultRoute;
  let tab = "more", title = TITLES[h], back = false;
  const um = C.umrah.find(s=>s.id===h), hj = C.hajj.find(s=>s.id===h), sq = h.startsWith("q-") && Q.surahs.find(s=>"q-"+s.id===h);
  if(um){ stepView(C.umrah, um, "done", "umrah"); tab="umrah"; title=um.k; back=true }
  else if(hj){ stepView(C.hajj, hj, "hdone", "hajj"); tab="hajj"; title=hj.k; back=true }
  else if(sq){ surahView(sq); title="সূরা "+sq.bn; back=true }
  else if(V[h]){ V[h](); tab = TAB_OF[h]||"more"; back = !TAB_OF[h] && h!=="more" }
  else { V.home(); tab="home"; title=TITLES.home }
  if(h==="planner" || h==="quran") { back = true }
  $("#ttl").textContent = title || TITLES.home;
  $("#back").hidden = !back;
  document.querySelectorAll("#tabs a").forEach(a=>a.classList.toggle("on", a.dataset.t===tab));
  view.classList.remove("fade"); void view.offsetWidth; view.classList.add("fade");
  window.scrollTo(0,0);
}
$("#back").onclick = () => history.length>1 ? history.back() : (location.hash="home");
addEventListener("hashchange", route);
addEventListener("beforeinstallprompt", e => { e.preventDefault(); window._bip = e });
route();
scheduleNotifs();

/* ---------- অফলাইন (শুধু ওয়েবসাইটে; অ্যাপে সব ফাইল ভেতরেই আছে) ---------- */
if("serviceWorker" in navigator && !IS_APP && location.protocol==="https:"){
  navigator.serviceWorker.register("sw.js").catch(()=>{});
}
}
