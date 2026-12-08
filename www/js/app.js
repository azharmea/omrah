/* হজ ও ওমরা সাথী — মূল কোড (v2: তিন ভাষা)
   কাঠামো: route() ঠিকানা (#home, #umrah …) দেখে view-এ HTML বসায়।
   ভাষা-নিরপেক্ষ তথ্য: data/base.js · অনুবাদ: i18n/lang-bn.js, lang-en.js, lang-ar.js · কুরআন: data/quran.js */
{
const B = window.BASE, Q = window.QURAN, LANGS = window.LANGS;
const $ = s => document.querySelector(s);
const view = $("#view");
const SITE = "https://omrah.darulilmonline.com/";
const IS_APP = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const VERSION = "2.0.0";

/* ---------- সংরক্ষণ ---------- */
const store = {
  get(k, d){ try{ const v = localStorage.getItem("sathi-"+k); return v===null ? d : JSON.parse(v) }catch(e){ return d } },
  set(k, v){ try{ localStorage.setItem("sathi-"+k, JSON.stringify(v)) }catch(e){} }
};

/* ---------- ভাষা ---------- */
function pickLang(){
  const saved = store.get("lang", null); if(saved && LANGS[saved]) return saved;
  const nav = (navigator.language||"bn").slice(0,2);
  return LANGS[nav] ? nav : "bn";
}
let lang = pickLang(), L = LANGS[lang];
function applyLang(){
  L = LANGS[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = L.dir;
  document.title = L.ui.app;
  document.querySelectorAll("#tabs [data-t]").forEach(a => a.querySelector("span").textContent = L.ui[a.dataset.t]);
  $("#langBtn").textContent = {bn:"EN",en:"ع",ar:"বাং"}[lang];
}
const t = (k, v) => { let s = (L.ui[k] ?? LANGS.bn.ui[k] ?? k); if(v) for(const x in v) s = s.replace("{"+x+"}", v[x]); return s };
const num = n => String(n).replace(/\d/g, d => L.digits[d]);
const tn = (k, v) => { const o={}; for(const x in v) o[x]=num(v[x]); return t(k,o) };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(s){ const el=$("#toast"); el.textContent=s; el.classList.add("on"); clearTimeout(toast.t); toast.t=setTimeout(()=>el.classList.remove("on"),2200) }
const vib = p => { try{ navigator.vibrate && navigator.vibrate(p) }catch(e){} };
const ICON = {
  play:'<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/></svg>',
  copy:'<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 011-1h10"/></svg>',
  dl:'<svg viewBox="0 0 24 24"><path d="M12 4v11m-5-5l5 5 5-5M5 20h14"/></svg>',
  close:'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};

/* ---------- লেখার আকার ---------- */
const sizes=[16,17,19,21,23];
let fsi = store.get("fs", 1);
const applyFs = () => document.documentElement.style.setProperty("--fs", sizes[fsi]+"px");
applyFs();
$("#fontBtn").onclick = () => { fsi = (fsi+1)%sizes.length; store.set("fs",fsi); applyFs(); toast(t("fontSize")+": "+num(fsi+1)+" / "+num(5)) };
$("#langBtn").onclick = () => { setLang({bn:"en",en:"ar",ar:"bn"}[lang]) };
function setLang(l){ lang=l; store.set("lang",l); applyLang(); route(); scheduleNotifs() }

/* ---------- শহর ও নামাজের সময় (adhan.js, অফলাইনে) ---------- */
const CITIES = {
  makkah:{lat:21.4225, lng:39.8262, tz:"Asia/Riyadh", m:"UmmAlQura"},
  madinah:{lat:24.4672, lng:39.6111, tz:"Asia/Riyadh", m:"UmmAlQura"},
  jeddah:{lat:21.5433, lng:39.1728, tz:"Asia/Riyadh", m:"UmmAlQura"},
  riyadh:{lat:24.7136, lng:46.6753, tz:"Asia/Riyadh", m:"UmmAlQura"},
  dhaka:{lat:23.8103, lng:90.4125, tz:"Asia/Dhaka", m:"Karachi", hanafi:true},
  chittagong:{lat:22.3569, lng:91.7832, tz:"Asia/Dhaka", m:"Karachi", hanafi:true},
  sylhet:{lat:24.8949, lng:91.8687, tz:"Asia/Dhaka", m:"Karachi", hanafi:true},
  london:{lat:51.5074, lng:-0.1278, tz:"Europe/London", m:"MoonsightingCommittee"},
  newyork:{lat:40.7128, lng:-74.006, tz:"America/New_York", m:"NorthAmerica"}
};
const cname = k => L.cities[k] || k;
const PK = ["fajr","sunrise","dhuhr","asr","maghrib","isha"];
function prayerTimes(date, ck){
  const c = CITIES[ck]; if(!window.adhan) return null;
  const params = adhan.CalculationMethod[c.m]();
  if(c.hanafi) params.madhab = adhan.Madhab.Hanafi;
  return new adhan.PrayerTimes(new adhan.Coordinates(c.lat,c.lng), date, params);
}
const fmtT = (d, tz) => new Intl.DateTimeFormat(L.locale,{hour:"numeric",minute:"2-digit",hour12:true,timeZone:tz,numberingSystem:lang==="ar"?"arab":lang==="bn"?"beng":"latn"}).format(d);
function hijri(d, tz){ try{ return new Intl.DateTimeFormat(L.locale+"-u-ca-islamic-umalqura",{day:"numeric",month:"long",year:"numeric",timeZone:tz}).format(d).replace("যুগ","হিজরি") }catch(e){ return "" } }
const greg = (d, tz) => new Intl.DateTimeFormat(L.locale+(lang==="ar"?"-u-ca-gregory":""),{weekday:"long",day:"numeric",month:"long",timeZone:tz}).format(d);

/* ---------- অডিও (everyayah — মিশারি আলাফাসি) ---------- */
const DUA_AUDIO = new Set(window.DUA_AUDIO_LIST || []);
const pad = n => String(n).padStart(3,"0");
const aFile = (s,a) => pad(s)+pad(a)+".mp3";
const aUrl = (s,a) => { const f = "audio/"+aFile(s,a); return (IS_APP && !DUA_AUDIO.has(aFile(s,a))) ? SITE+f : f };
const AC = "sathi-audio-v1";
const audio = new Audio();
let queue = [], qi = 0, onAyah = null;
async function srcFor(url){
  try{ const r = await caches.match(url); if(r) return URL.createObjectURL(await r.blob()) }catch(e){}
  return url;
}
async function playQueue(list, title, sub, cb, start){
  queue = list; qi = start||0; onAyah = cb||null;
  $("#player").hidden = false; $("#pTitle").textContent = title; $("#pSub").textContent = sub||"";
  await playCur();
}
async function playCur(){
  if(qi >= queue.length){ stopAudio(); return }
  if(audio.src.startsWith("blob:")) URL.revokeObjectURL(audio.src);
  audio.src = await srcFor(queue[qi].url);
  onAyah && onAyah(queue[qi]);
  try{ await audio.play() }catch(e){ toast(t("audioFail")) }
}
function stopAudio(){ audio.pause(); queue=[]; $("#player").hidden = true; onAyah && onAyah(null); onAyah=null }
audio.onended = () => { qi++; playCur() };
audio.onerror = () => { if(queue.length){ toast(t("audioMissing")); stopAudio() } };
audio.onplay = audio.onpause = () => { $("#pIcon").setAttribute("d", audio.paused ? "M8 5v14l11-7z" : "M7 5h4v14H7zM13 5h4v14h-4z") };
$("#pPlay").onclick = () => audio.paused ? audio.play() : audio.pause();
$("#pClose").onclick = stopAudio;
async function download(urls, label){
  if(!("caches" in window)){ toast(t("noDl")); return }
  const c = await caches.open(AC); let ok=0;
  for(const u of urls){
    try{ if(await c.match(u)){ ok++; continue } const r = await fetch(u,{mode:"cors"}); if(r.ok){ await c.put(u, r); ok++ } }catch(e){}
    toast(label+": "+num(ok)+" / "+num(urls.length));
  }
  toast(ok===urls.length ? t("dlDone") : t("dlPart"));
}

/* ---------- দোয়া কার্ড ---------- */
function qRange(q){ const [s,r]=q.split(":"); const [a,b]=r.split("-").map(Number); const out=[]; for(let i=a;i<=(b||a);i++) out.push([+s,i]); return out }
const DUA = Object.fromEntries(B.duas.map(d=>[d.id,d]));
const dT = id => (L.duas[id] || LANGS.bn.duas[id] || {});
function duaCard(id, showCat){
  const d = DUA[id], x = dT(id); if(!d) return "";
  let arHtml, mean = x.mn || "", play = false;
  if(d.q){
    const ay = qRange(d.q).map(([s,a]) => ({a, ...Q.ayat[s+":"+a]}));
    arHtml = `<span class="qr">${ay.map(y=>esc(y.ar)+` ﴿${num(y.a)}﴾`).join(" ")}</span>`;
    if(lang!=="ar") mean = ay.map(y=>y[lang]).join(" ");
    play = true;
  } else arHtml = `<span class="ar">${esc(d.ar)}</span>`;
  return `<div class="dua" id="d-${id}">
    ${showCat?`<div class="cat">${esc(L.cats[d.cat])}</div>`:""}<div class="dt">${esc(x.t)}</div>
    ${arHtml}
    ${x.tr && lang!=="ar"?`<div class="tr">${esc(x.tr)}</div>`:""}
    ${mean?`<div class="bn">${esc(mean)}</div>`:""}
    ${x.note?`<div class="nt">${esc(x.note)}</div>`:""}
    <div class="acts">${play?`<button class="btn p" data-play="${id}">${ICON.play} ${t("listen")}</button>`:""}<button class="btn" data-copy="${id}">${ICON.copy} ${t("copy")}</button></div>
    <div class="ref">${t("source")}: ${esc(x.ref)}</div></div>`;
}
function bindDuas(root){
  root.querySelectorAll("[data-play]").forEach(b => b.onclick = () => {
    const d = DUA[b.dataset.play];
    playQueue(qRange(d.q).map(([s,a])=>({url:aUrl(s,a)})), dT(d.id).t, t("reciter"));
  });
  root.querySelectorAll("[data-copy]").forEach(b => b.onclick = async () => {
    const d = DUA[b.dataset.copy], x = dT(d.id);
    const ar = d.q ? qRange(d.q).map(([s,a])=>Q.ayat[s+":"+a].ar).join(" ") : d.ar;
    const mn = d.q ? (lang==="ar" ? "" : qRange(d.q).map(([s,a])=>Q.ayat[s+":"+a][lang]).join(" ")) : (x.mn||"");
    const txt = [x.t, ar, lang!=="ar"?x.tr:"", mn, "("+x.ref+") — "+t("app")].filter(Boolean).join("\n\n");
    try{ await navigator.clipboard.writeText(txt); toast(t("copied")) }catch(e){ toast(t("copyFail")) }
  });
}
const withDuas = html => html.replace(/\[\[dua:([\w-]+)\]\]/g, (_,id) => duaCard(id));

/* ---------- কাউন্টার (তাওয়াফ / সাঈ) ---------- */
function openCounter(kind){
  const el = $("#counter"), key = "cnt-"+kind; let n = store.get(key,0);
  const isSai = kind==="sai", R=120, Lc=2*Math.PI*R;
  el.innerHTML = `<button class="x" aria-label="${t("close")}">${ICON.close}</button>
   <h2>${t(isSai?"saiTitle":"tawafTitle")}</h2><p class="hint">${t(isSai?"saiHint":"tawafHint")}</p>
   <div class="ring"><svg viewBox="0 0 260 260"><circle class="bg" cx="130" cy="130" r="${R}"/><circle class="fg" cx="130" cy="130" r="${R}" style="stroke-dasharray:${Lc}"/></svg><div class="num"><b>${num(0)}</b><span>${t("of7")}</span></div></div>
   <div class="dir"></div><button class="tap">${t(isSai?"tapSai":"tapTawaf")}</button>
   <div class="srow"><button data-a="minus">${t("minus")}</button><button data-a="reset">${t("restart")}</button></div>`;
  const paint = () => {
    el.querySelector(".fg").style.strokeDashoffset = Lc*(1-n/7);
    el.querySelector(".num b").textContent = num(n);
    el.querySelector(".dir").textContent = n>=7 ? t(isSai?"saiDone":"tawafDone")
      : isSai ? t(n%2===0?"toMarwa":"toSafa")+" · "+tn("roundN",{n:n+1})
      : tn("tawafN",{n:n+1})+(n<3?t("raml"):"");
    store.set(key,n);
  };
  el.querySelector(".tap").onclick = () => { if(n<7){ n++; paint(); vib(n===7?[60,80,60]:35) } };
  el.querySelector('[data-a=minus]').onclick = () => { if(n>0){n--;paint()} };
  el.querySelector('[data-a=reset]').onclick = () => { n=0; paint() };
  let wake; try{ navigator.wakeLock && navigator.wakeLock.request("screen").then(w=>wake=w).catch(()=>{}) }catch(e){}
  el.querySelector(".x").onclick = () => { el.hidden = true; try{ wake && wake.release() }catch(e){} };
  el.hidden = false; paint();
}

/* ---------- প্ল্যানার হিসাব ---------- */
function planDays(cfg){
  const mk = cfg.mk, md = 15-mk, days=[], start = new Date(cfg.start+"T12:00:00");
  let mdCount = 0;
  for(let i=1;i<=15;i++){
    let type, city;
    if(cfg.order==="makkah"){
      if(i===1){type="arriveMakkah";city="makkah"} else if(i<=mk){type="makkah";city="makkah"}
      else if(i===mk+1){type="toMadinah";city="madinah"} else if(i<15){type="madinah";city="madinah"} else {type="departMadinah";city="madinah"}
    } else {
      if(i===1){type="arriveMadinah";city="madinah"} else if(i<=md){type="madinah";city="madinah"}
      else if(i===md+1){type="toMakkah";city="makkah"} else if(i<15){type="makkah";city="makkah"} else {type="departMakkah";city="makkah"}
    }
    const date = new Date(start.getTime()+(i-1)*864e5), extra = [];
    if(date.getDay()===5) extra.push("friday");
    if(type==="madinah"){ mdCount++; if(mdCount===1) extra.push("baqi"); if(mdCount===2 || date.getDay()===6) extra.push("quba"); if(mdCount===3) extra.push("uhud") }
    days.push({i, type, city, date, extra:[...new Set(extra)]});
  }
  return days;
}
function planInfo(){
  const cfg = store.get("plan", null); if(!cfg) return null;
  const days = planDays(cfg), idx = Math.floor((new Date() - new Date(cfg.start+"T00:00:00"))/864e5);
  return {cfg, days, today: (idx>=0 && idx<15) ? days[idx] : null, idx};
}
function dayAmal(day){
  const P = L.planner, base = P[day.city], sp = P.special[day.type]||{}, slots = P.slots.map((_,i)=>[...(base[i]||[])]);
  [sp, ...day.extra.map(e=>P.special[e])].forEach(x => { if(x && x.add) for(const s in x.add) slots[s] = [...x.add[s], ...slots[s]] });
  return {slots, title: sp.title || t(day.city==="makkah"?"dayMakkah":"dayMadinah"), note: sp.note||"", go: sp.go};
}
function cityKey(){ const p = planInfo(); return p && p.today ? p.today.city : store.get("city","makkah") }

/* ---------- ভিউ ---------- */
const ARCH = `<svg class="arch" viewBox="0 0 140 150" aria-hidden="true"><defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3dea0"/><stop offset="1" stop-color="#b8913f"/></linearGradient></defs><path d="M14 150V64C14 34 40 14 70 4c30 10 56 30 56 60v86" stroke="url(#ag)" stroke-width="2"/><path d="M26 150V66c0-24 20-40 44-50 24 10 44 26 44 50v84" stroke="url(#ag)" stroke-width=".8" opacity=".6"/><circle cx="70" cy="4" r="3" fill="#e4c77e" stroke="none"/><g transform="translate(44 94)" stroke="none"><path d="M0 8L14 0h44v50L44 56H0z" fill="#050913"/><rect y="8" width="44" height="48" fill="#0b1324" stroke="#e4c77e" stroke-width=".8"/><rect y="16" width="44" height="6" fill="url(#ag)"/><path d="M44 16l14-7v5l-14 8z" fill="#9c7a33"/><rect x="27" y="30" width="9" height="18" fill="none" stroke="#e4c77e" stroke-width=".8"/></g></svg>`;
const V = {};
let timer = null;
const tile = (href, ic, title, sub) => `<a class="tile" href="#${href}"><i>${ic}</i><span>${title}${sub?`<small>${sub}</small>`:""}</span></a>`;
const ctile = (kind, ic, title, sub) => `<button class="tile" data-counter="${kind}"><i>${ic}</i><span>${title}${sub?`<small>${sub}</small>`:""}</span></button>`;
const bindCounters = () => view.querySelectorAll("[data-counter]").forEach(b=>b.onclick=()=>openCounter(b.dataset.counter));

V.home = () => {
  const ck = cityKey(), c = CITIES[ck], now = new Date(), pt = prayerTimes(now, ck), plan = planInfo();
  let next = pt && pt.nextPrayer(), nextTime = next && next!=="none" ? pt.timeForPrayer(next) : null;
  if(pt && (!next || next==="none")){ next="fajr"; nextTime=prayerTimes(new Date(now.getTime()+864e5), ck).fajr }
  const cur = pt && pt.currentPrayer(), done = store.get("done",{}), umDone = B.umrah.filter(s=>done[s.id]).length;
  let today;
  if(plan && plan.today){ const a = dayAmal(plan.today); today = `<div class="card"><span class="city">${esc(cname(plan.today.city))} · ${t("day")} ${num(plan.today.i)} / ${num(15)}</span><h3 style="margin-top:6px">${esc(a.title)}</h3><p style="margin:4px 0 10px;color:var(--muted)">${esc(a.note || t("plannerOpen"))}</p><a class="btn p big" href="#planner">${t("viewToday")}</a></div>` }
  else if(plan && plan.idx < 0) today = `<div class="card"><b>${tn("daysLeft",{n:-plan.idx})}</b><p style="margin:4px 0 10px;color:var(--muted)">${t("daysLeftNote")}</p><a class="btn big" href="#checklist">${t("checklist")}</a></div>`;
  else today = `<div class="card"><b>${t("planner")}</b><p style="margin:4px 0 10px;color:var(--muted)">${t("plannerPitch")}</p><a class="btn p big" href="#planner">${t("plannerSet")}</a></div>`;
  const shown = PK.filter(k=>k!=="sunrise");
  const isFri = now.getDay()===5, pname = k => (k==="dhuhr"&&isFri) ? t("jumuah") : t(k);
  view.innerHTML = `
  <section class="hero">${ARCH}
    <div class="date">${esc(greg(now,c.tz))} · ${esc(hijri(now,c.tz))}</div>
    <h1>${t("salam")}</h1>
    ${pt?`<div class="pray"><div class="nx">${esc(cname(ck))} · ${t("nextPrayer")}</div><div class="nm">${pname(next)} <span style="font-size:1rem">${fmtT(nextTime,c.tz)}</span></div><div class="cd" id="cd"></div></div>`:""}
  </section>
  ${pt?`<div class="times">${shown.map(k=>`<div class="${cur===k?"now":""}">${pname(k)}<b>${fmtT(pt[k],c.tz).replace(/\s?(AM|PM|am|pm|ص|م|এএম|পিএম)$/,"")}</b></div>`).join("")}</div>
  <div style="text-align:end;font-size:.8rem"><a href="#settings" style="color:var(--gold);text-decoration:none">${t("changeCity")} (${esc(cname(ck))})</a></div>`:""}
  ${today}
  <div class="sec"><h2>${t("quick")}</h2></div>
  <div class="grid">
    ${ctile("tawaf", num(7), t("tawafC"), t("tawafCs"))}${ctile("sai", num(7), t("saiC"), t("saiCs"))}
    ${tile("umrah","✓",t("umrahSteps"),tn("ofDone",{n:umDone,m:8}))}${tile("hajj","⛰",t("hajjGuide"),t("hajjGuideS"))}
    ${tile("tasbih","◌",t("tasbih"),t("tasbihS"))}${tile("khata","✎",t("khata"),t("khataS"))}
    ${tile("quran","۞",t("quran"),t("quranS"))}${L.noPhrases?tile("tips","✦",t("tips"),t("tipsS")):tile("phrases","ع",t("phrases"),t("phrasesS"))}
  </div>
  <div class="manhaj"><span>✓</span><span>${t("manhaj")}</span></div>
  ${!IS_APP?`<a class="btn p big" style="margin-top:14px" href="download/hajj-omra-sathi.apk">${t("downloadApp")}</a>`:""}
  <div class="review"><span>⚠</span><span>${t("review")}</span></div>
  <div class="foot"><div class="ar">تَقَبَّلَ اللهُ مِنَّا وَمِنْكُمْ</div>${t("foot")}</div>`;
  bindCounters();
  if(pt && nextTime){
    const cd = $("#cd");
    const tick = () => { const ms = nextTime - new Date(); if(ms<=0){ route(); return } const h=Math.floor(ms/36e5), m=Math.floor(ms%36e5/6e4); cd.textContent = t("left")+" "+(h?num(h)+" "+t("hours")+" ":"")+num(m)+" "+t("minutes") };
    tick(); timer = setInterval(tick, 30000);
  }
};

function stepList(base, tr, doneKey){
  const done = store.get(doneKey,{});
  return `<ul class="steps">${base.map(s=>{ const x=tr[s.id]; const n=x.k.replace(/^\D+/,""); return `<li class="${done[s.id]?"ok":""}"><a href="#${s.id}"><span class="n">${done[s.id]?"✓":esc(n||x.k)}</span><span><b>${esc(x.t)}</b><small>${esc(x.k)}</small></span></a></li>` }).join("")}</ul>`;
}
V.umrah = () => {
  const done = store.get("done",{}), n = B.umrah.filter(s=>done[s.id]).length;
  view.innerHTML = `<div class="page"><h1>${t("umrahTitle")}</h1><div class="sub">العُمْرَة</div>
   <div class="card"><b>${t("progress")}: ${num(n)} / ${num(8)}</b><div class="prog"><i style="width:${n/8*100}%"></i></div><small style="color:var(--muted)">${t("progressNote")}</small></div>
   <div class="note"><b>${t("summary")}</b>${t("summaryText")}</div>
   ${stepList(B.umrah, L.umrah, "done")}
   <button class="btn big" id="resetU">${t("resetUmrah")}</button></div>`;
  $("#resetU").onclick = () => { store.set("done",{}); ["cnt-tawaf","cnt-sai"].forEach(k=>store.set(k,0)); toast(t("resetDone")); route() };
};
V.hajj = () => {
  const done = store.get("hdone",{}), n = B.hajj.filter(s=>done[s.id]).length;
  view.innerHTML = `<div class="page"><h1>${t("hajjTitle")}</h1><div class="sub">الحَجّ</div>${L.hajjIntro}
   <div class="card"><b>${t("progress")}: ${num(n)} / ${num(B.hajj.length)}</b><div class="prog"><i style="width:${n/B.hajj.length*100}%"></i></div></div>
   ${stepList(B.hajj, L.hajj, "hdone")}</div>`;
};
function stepView(base, tr, s, doneKey, back){
  const i = base.indexOf(s), x = tr[s.id], done = store.get(doneKey,{}), prev = base[i-1], nxt = base[i+1];
  view.innerHTML = `<div class="page"><span class="kick">${esc(x.k)}</span><h1>${esc(x.t)}</h1><div class="sub">${s.ar}</div>
   ${s.counter?`<button class="btn g big" style="margin-top:14px" data-counter="${s.counter}">${t(s.counter==="sai"?"openSai":"openTawaf")}</button>`:""}
   ${withDuas(x.body)}
   <button class="done ${done[s.id]?"on":""}" id="dn"><span class="bx"></span>${t(done[s.id]?"isDone":"markDone")}</button>
   <div class="pn">${prev?`<a href="#${prev.id}"><small>${t("prev")}</small>${esc(tr[prev.id].t)}</a>`:"<span></span>"}${nxt?`<a href="#${nxt.id}"><small>${t("next")}</small>${esc(tr[nxt.id].t)}</a>`:`<a href="#${back}"><small>${t("end")}</small>${t("backList")}</a>`}</div></div>`;
  bindDuas(view); bindCounters();
  $("#dn").onclick = () => { const d = store.get(doneKey,{}); d[s.id]=!d[s.id]; store.set(doneKey,d); if(d[s.id]){ toast(t("alh")); if(nxt){ location.hash = nxt.id; return } } route() };
}

let duaCat = "all";
V.duas = () => {
  const cats = ["all", ...new Set(B.duas.map(d=>d.cat))];
  view.innerHTML = `<div class="page"><h1>${t("duas")}</h1><div class="sub">الأَدْعِيَة</div>
   <input class="search" id="ds" type="search" placeholder="${esc(t("search"))}">
   <div class="chips">${cats.map(c=>`<button class="${c===duaCat?"on":""}" data-c="${c}">${esc(c==="all"?t("all"):L.cats[c])}</button>`).join("")}</div>
   <div id="dl"></div><p style="font-size:.85rem;color:var(--muted)">${t("audioNote")}</p></div>`;
  const draw = () => {
    const q = $("#ds").value.trim().toLowerCase();
    const list = B.duas.filter(d => { const x=dT(d.id); return (duaCat==="all"||d.cat===duaCat) && (!q || (x.t+" "+L.cats[d.cat]+" "+(x.mn||"")+" "+(x.tr||"")+" "+(d.ar||"")).toLowerCase().includes(q)) });
    $("#dl").innerHTML = list.length ? list.map(d=>duaCard(d.id,true)).join("") : `<p style="color:var(--muted)">${t("none")}</p>`;
    bindDuas($("#dl"));
  };
  view.querySelectorAll(".chips button").forEach(b=>b.onclick=()=>{ duaCat=b.dataset.c; view.querySelectorAll(".chips button").forEach(x=>x.classList.toggle("on",x===b)); draw() });
  $("#ds").oninput = draw; draw();
};

const sName = s => lang==="ar" ? s.ar : s[lang];
V.quran = () => {
  view.innerHTML = `<div class="page"><h1>${t("quran")}</h1><div class="sub">القُرْآن الكَرِيم</div>
   <p style="color:var(--muted)">${t("quranNote")}</p>
   <ul class="steps">${Q.surahs.map(s=>`<li><a href="#q-${s.id}"><span class="n">${num(s.id)}</span><span><b>${esc(sName(s))} ${lang!=="ar"?`<span class="ar" style="font-weight:400;color:var(--gold)">${esc(s.ar)}</span>`:""}</b><small>${num(s.n)} ${t("ayahs")}</small></span></a></li>`).join("")}</ul></div>`;
};
function surahView(s){
  const urls = () => { const l = []; if(s.id!==1 && s.id!==9) l.push({url:aUrl(1,1),a:0}); for(let a=1;a<=s.n;a++) l.push({url:aUrl(s.id,a),a}); return l };
  const ti = lang==="en"?2:1;
  view.innerHTML = `<div class="page"><h1>${esc(sName(s))}</h1><div class="sub">${esc(s.ar)}</div>
   <div class="acts" style="justify-content:flex-start;margin-top:12px"><button class="btn p" id="pa">${ICON.play} ${t("playAll")}</button><button class="btn" id="dla">${ICON.dl} ${t("dlOffline")}</button></div>
   <div>${s.v.map((v,i)=>`<div class="ayah" data-a="${i+1}"><div class="qr">${esc(v[0])} <span class="an">${num(i+1)}</span></div>${lang!=="ar"?`<div class="bn">${num(i+1)}. ${esc(v[ti])}</div>`:""}</div>`).join("")}</div></div>`;
  const hl = it => { view.querySelectorAll(".ayah.play").forEach(e=>e.classList.remove("play")); if(it&&it.a){ const e=view.querySelector(`.ayah[data-a="${it.a}"]`); if(e){ e.classList.add("play"); e.scrollIntoView({block:"center",behavior:"smooth"}) } } };
  const ttl = t("surah")+" "+sName(s);
  $("#pa").onclick = () => playQueue(urls(), ttl, t("reciter"), hl);
  view.querySelectorAll(".ayah").forEach(e => e.onclick = () => { const a=+e.dataset.a, l=urls(); playQueue(l, ttl, tn("fromAyah",{n:a}), hl, l.findIndex(x=>x.a===a)) });
  $("#dla").onclick = () => download(urls().map(x=>x.url), ttl);
}

V.hadith = () => {
  view.innerHTML = `<div class="page"><h1>${t("hadith")}</h1><div class="sub">فَضَائِل</div>
   ${L.hadith.map(h=>`<div class="hd"><b>${esc(h.t)}</b><p>${lang==="ar"?"":"“"}${esc(h.tx)}${lang==="ar"?"":"”"}</p><small>${t("source")}: ${esc(h.ref)}</small></div>`).join("")}</div>`;
};

let selDay = null;
V.planner = () => {
  const plan = planInfo(); if(!plan) return plannerSetup();
  if(selDay===null) selDay = plan.today ? plan.today.i : (plan.idx<0 ? 1 : 15);
  const day = plan.days[selDay-1], a = dayAmal(day), chk = store.get("pchk",{});
  view.innerHTML = `<div class="page"><h1>${t("planner")}</h1>
   <div class="days">${plan.days.map(d=>`<button class="${d.i===selDay?"on":""} ${plan.today&&plan.today.i===d.i?"td":""}" data-d="${d.i}"><small>${t("day")}</small><b>${num(d.i)}</b><small>${esc(cname(d.city))}</small></button>`).join("")}</div>
   <div class="day-h"><span class="city">${esc(cname(day.city))}</span> <small style="color:var(--muted)">${esc(greg(day.date,"Asia/Riyadh"))} · ${esc(hijri(day.date,"Asia/Riyadh"))}</small><h3 style="font-size:1.25rem;margin-top:6px">${esc(a.title)}</h3>
   ${a.note?`<div class="note">${esc(a.note)}</div>`:""}${a.go?`<a class="btn g big" href="#${a.go}">${t("openUmrah")}</a>`:""}</div>
   ${L.planner.slots.map((s,si)=>a.slots[si].length?`<div class="slot"><h3>${esc(s)}</h3>${a.slots[si].map(it=>{ const k=`${selDay}|${si}|${it[0]}`; return `<button class="chk ${chk[k]?"on":""}" data-k="${esc(k)}"><span class="bx"></span><span>${esc(it[0])}${it[1]&&DUA[it[1]]?` <a href="#duas" data-dua="${it[1]}">${t("duaLink")}</a>`:""}</span></button>` }).join("")}</div>`:"").join("")}
   <button class="btn big" id="replan" style="margin-top:20px">${t("replan")}</button></div>`;
  view.querySelectorAll("[data-d]").forEach(b=>b.onclick=()=>{ selDay=+b.dataset.d; route() });
  view.querySelector(".days .on").scrollIntoView({inline:"center",block:"nearest"});
  view.querySelectorAll(".chk").forEach(b=>b.onclick=e=>{ if(e.target.closest("a")) return; const c=store.get("pchk",{}); c[b.dataset.k]=!c[b.dataset.k]; store.set("pchk",c); b.classList.toggle("on",!!c[b.dataset.k]) });
  view.querySelectorAll("[data-dua]").forEach(l=>l.onclick=e=>{ e.preventDefault(); const d=DUA[l.dataset.dua]; duaCat=d.cat; location.hash="duas"; setTimeout(()=>{ const el=document.getElementById("d-"+d.id); el&&el.scrollIntoView({block:"center"}) },150) });
  $("#replan").onclick = plannerSetup;
};
function plannerSetup(){
  const cfg = store.get("plan",{start:new Date().toISOString().slice(0,10), order:"makkah", mk:9});
  view.innerHTML = `<div class="page form"><h1>${t("setupTitle")}</h1><p style="color:var(--muted)">${t("setupNote")}</p>
   <label for="st">${t("startDate")}</label><input type="date" id="st" value="${esc(cfg.start)}">
   <label>${t("firstWhere")}</label><div class="seg" id="or"><button data-v="makkah" class="${cfg.order==="makkah"?"on":""}">${esc(cname("makkah"))}</button><button data-v="madinah" class="${cfg.order==="madinah"?"on":""}">${esc(cname("madinah"))}</button></div>
   <label for="mk">${t("mkDays")}</label><select id="mk">${[4,5,6,7,8,9,10,11].map(n=>`<option value="${n}" ${n===cfg.mk?"selected":""}>${tn("mkOpt",{a:n,b:15-n})}</option>`).join("")}</select>
   <button class="btn p big" id="sv" style="margin-top:20px">${t("save")}</button></div>`;
  let order = cfg.order;
  view.querySelectorAll("#or button").forEach(b=>b.onclick=()=>{ order=b.dataset.v; view.querySelectorAll("#or button").forEach(x=>x.classList.toggle("on",x===b)) });
  $("#sv").onclick = () => { const st=$("#st").value; if(!st){ toast(t("enterDate")); return } store.set("plan",{start:st, order, mk:+$("#mk").value}); selDay=null; toast(t("saved")); scheduleNotifs(); route() };
}

V.tips = () => {
  view.innerHTML = `<div class="page"><h1>${t("tips")}</h1><div class="sub">نَصَائِح</div>
   ${L.tips.map(x=>`<div class="card"><b ${x.bad?'style="color:var(--red)"':""}>${x.bad?"✕ ":""}${esc(x.t)}</b><ul>${x.items.map(i=>`<li>${esc(i)}</li>`).join("")}</ul></div>`).join("")}</div>`;
};
V.checklist = () => {
  const ck = store.get("bag",{}), keys = L.checklist.flatMap((g,gi)=>g.items.map((_,ii)=>gi+"-"+ii)), n = keys.filter(k=>ck[k]).length;
  view.innerHTML = `<div class="page"><h1>${t("checklist")}</h1>
   <div class="card"><b>${t("packed")}: ${num(n)} / ${num(keys.length)}</b><div class="prog"><i style="width:${n/keys.length*100}%"></i></div></div>
   ${L.checklist.map((g,gi)=>`<div class="slot"><h3>${esc(g.g)}</h3>${g.items.map((i,ii)=>`<button class="chk ${ck[gi+"-"+ii]?"on":""}" data-k="${gi}-${ii}"><span class="bx"></span><span>${esc(i)}</span></button>`).join("")}</div>`).join("")}</div>`;
  view.querySelectorAll(".chk").forEach(b=>b.onclick=()=>{ const c=store.get("bag",{}); c[b.dataset.k]=!c[b.dataset.k]; store.set("bag",c); route() });
};
V.emergency = () => {
  view.innerHTML = `<div class="page"><h1>${t("emergency")}</h1>
   <div class="rows">${B.emergency.map((nmb,i)=>`<div><b style="font-family:HindL,Manrope;font-size:1.4rem;direction:ltr;display:inline-block">${nmb}</b><em>${esc(L.emergency[i])}</em><a class="btn p" style="margin-top:6px" href="tel:${nmb}">${t("call")}</a></div>`).join("")}</div>
   <div class="note"><b>${t("ownInfo")}</b>${t("ownInfoText")}</div></div>`;
};
V.more = () => {
  const items = [["planner","☾","plannerS"],["tasbih","◌","tasbihS"],["khata","✎","khataS"],...(L.noPhrases?[]:[["phrases","ع","phrasesS"]]),["quran","۞","quranS"],["hadith","❝","hadithS"],["tips","✦","tipsS"],["checklist","☑","checklistS"],["emergency","✚","emergencyS"],["settings","⚙","settingsS"]];
  view.innerHTML = `<div class="page"><h1>${t("more")}</h1><div class="grid" style="margin-top:14px">
   ${ctile("tawaf",num(7),t("tawafC"))}${ctile("sai",num(7),t("saiC"))}${items.map(x=>tile(x[0],x[1],t(x[0]),t(x[2]))).join("")}</div></div>`;
  bindCounters();
};
V.settings = () => {
  const ck = store.get("city","makkah");
  view.innerHTML = `<div class="page form"><h1>${t("settings")}</h1>
   <label>${t("language")}</label><div class="langs">${Object.keys(LANGS).map(k=>`<button data-l="${k}" class="${k===lang?"on":""}">${LANGS[k].name}</button>`).join("")}</div>
   <label for="ct">${t("city")}</label><select id="ct">${Object.keys(CITIES).map(k=>`<option value="${k}" ${k===ck?"selected":""}>${esc(cname(k))}</option>`).join("")}</select>
   <small style="color:var(--muted)">${t("cityNote")}</small>
   ${IS_APP?`<label for="nt">${t("notif")}</label><select id="nt"><option value="-1">${t("off")}</option>${[0,10,15,20,30].map(m=>`<option value="${m}" ${store.get("notif",-1)===m?"selected":""}>${m?tn("beforeAdhan",{n:m}):t("atAdhan")}</option>`).join("")}</select><small style="color:var(--muted)">${t("notifNote")}</small>`:""}
   <label>${t("fontSize")}</label><div class="seg"><button id="fsm">${t("smaller")}</button><button id="fsp">${t("bigger")}</button></div>
   <label>${t("offlineAudio")}</label><button class="btn big" id="dlall">${ICON.dl} ${t("dlAll")}</button><small style="color:var(--muted)">${t("dlNote")}</small>
   ${!IS_APP?`<label>${t("install")}</label><button class="btn big" id="inst">${t("installBtn")}</button><small style="color:var(--muted)">${t("iosNote")}</small>`:""}
   <div class="card" style="margin-top:22px"><b>${t("app")} · ${t("version")} ${num(VERSION)}</b>
    <p style="margin:6px 0">${t("about")}</p><p style="margin:6px 0;font-size:.88rem;color:var(--muted)">${t("credits")}</p><p style="margin:6px 0;font-size:.88rem">${t("maker")}</p></div>
   <button class="btn big" id="rst" style="color:var(--red)">${t("resetAll")}</button></div>`;
  view.querySelectorAll("[data-l]").forEach(b=>b.onclick=()=>setLang(b.dataset.l));
  $("#ct").onchange = e => { store.set("city", e.target.value); toast(t("cityChanged")); scheduleNotifs() };
  const nt = $("#nt"); if(nt) nt.onchange = async e => { const v=+e.target.value; if(v>=0 && !(await notifPermission())){ toast(t("permDenied")); e.target.value="-1"; return } store.set("notif",v); await scheduleNotifs(); toast(t(v<0?"notifOff":"notifOn")) };
  $("#fsm").onclick = () => { fsi=Math.max(0,fsi-1); store.set("fs",fsi); applyFs() };
  $("#fsp").onclick = () => { fsi=Math.min(sizes.length-1,fsi+1); store.set("fs",fsi); applyFs() };
  $("#dlall").onclick = () => { const l=[aUrl(1,1)]; Q.surahs.forEach(s=>{ for(let a=1;a<=s.n;a++) l.push(aUrl(s.id,a)) }); download([...new Set(l)], t("surahAudio")) };
  const ib = $("#inst"); if(ib) ib.onclick = () => { if(window._bip){ window._bip.prompt(); window._bip=null } else toast(t("installHint")) };
  $("#rst").onclick = () => { const b=$("#rst"); if(b.dataset.c){ ["done","hdone","pchk","bag","cnt-tawaf","cnt-sai","plan","khata","ts-n","ts-total"].forEach(k=>{ try{localStorage.removeItem("sathi-"+k)}catch(e){} }); selDay=null; toast(t("cleared")); route() } else { b.dataset.c=1; b.textContent=t("sure") } };
};

/* ---------- তাসবিহ ---------- */
let tsi = store.get("ts-i",0);
V.tasbih = () => {
  const base = B.tasbih[tsi] || B.tasbih[0], x = L.tasbih[tsi] || {};
  let n = store.get("ts-n",0), total = store.get("ts-total",0);
  view.innerHTML = `<div class="page"><h1>${t("tasbih")}</h1>
   <div class="chips">${B.tasbih.map((b,i)=>`<button class="${i===tsi?"on":""}" data-i="${i}">${esc(L.tasbih[i].t)}</button>`).join("")}</div>
   <div class="tsb"><div class="ar" style="font-size:2rem;line-height:1.9">${esc(base.ar)}</div>${lang!=="ar"?`<div style="color:var(--muted)">${esc(x.t)}</div>`:""}
    <div class="ring sm"><svg viewBox="0 0 260 260"><circle class="bg" cx="130" cy="130" r="120"/><circle class="fg" cx="130" cy="130" r="120"/></svg><div class="num"><b id="tn">${num(0)}</b><span>/ ${num(base.n)}</span></div></div>
    <button class="tap" id="tt">${t("tap")}</button>
    <div class="srow"><button id="tr">${t("zero")}</button><span id="tot"></span></div>
    ${x.note?`<p class="note" style="text-align:start">${esc(x.note)}</p>`:""}</div></div>`;
  const Lc=2*Math.PI*120, fg=view.querySelector(".fg"); fg.style.strokeDasharray=Lc;
  const paint=()=>{ fg.style.strokeDashoffset=Lc*(1-Math.min(n,base.n)/base.n); $("#tn").textContent=num(n); $("#tot").textContent=t("total")+": "+num(total); store.set("ts-n",n); store.set("ts-total",total) };
  $("#tt").onclick=()=>{ n++; total++; if(n===base.n){ vib([60,80,60]); toast(tn("full",{n:base.n})) } else vib(20); paint() };
  $("#tr").onclick=()=>{ n=0; paint() };
  view.querySelectorAll(".chips button").forEach(b=>b.onclick=()=>{ tsi=+b.dataset.i; store.set("ts-i",tsi); store.set("ts-n",0); route() });
  paint();
};

/* ---------- দোয়ার খাতা ---------- */
V.khata = () => {
  const list = store.get("khata",[]), done = list.filter(x=>x.d).length;
  view.innerHTML = `<div class="page form"><h1>${t("khata")}</h1><p style="color:var(--muted)">${t("khataIntro")}</p>
   <label for="kn">${t("forWhom")}</label><input id="kn" placeholder="${esc(t("forWhomPh"))}">
   <label for="kr">${t("what")}</label><input id="kr" placeholder="${esc(t("whatPh"))}">
   <button class="btn p big" id="ka" style="margin-top:12px">${t("addK")}</button>
   ${list.length?`<div class="card" style="margin-top:18px"><b>${t("doneK")}: ${num(done)} / ${num(list.length)}</b><div class="prog"><i style="width:${done/list.length*100}%"></i></div></div>`:`<button class="btn big" id="ks" style="margin-top:12px">${t("startK")}</button>`}
   <div>${list.map((x,i)=>`<div style="display:flex;gap:6px;align-items:stretch"><button class="chk ${x.d?"on":""}" data-i="${i}"><span class="bx"></span><span><b>${esc(x.n)}</b>${x.r?` — ${esc(x.r)}`:""}</span></button><button class="btn" data-del="${i}" aria-label="${t("del")}" style="min-height:48px;padding:0 12px">✕</button></div>`).join("")}</div>
   ${list.length?`<div class="seg" style="margin-top:12px"><button id="kc">${t("copyAll")}</button><button id="kz">${t("clearTicks")}</button></div>`:""}</div>`;
  const save = l => { store.set("khata",l); route() };
  $("#ka").onclick = () => { const n=$("#kn").value.trim(); if(!n){ toast(t("enterName")); return } save([...list,{n, r:$("#kr").value.trim(), d:false}]) };
  const ks=$("#ks"); if(ks) ks.onclick = () => save(L.khataStart.map(n=>({n, r:"", d:false})));
  view.querySelectorAll(".chk").forEach(b=>b.onclick=()=>{ const l=store.get("khata",[]); l[b.dataset.i].d=!l[b.dataset.i].d; save(l) });
  view.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{ const l=store.get("khata",[]); l.splice(+b.dataset.del,1); save(l) });
  const kc=$("#kc"); if(kc) kc.onclick = async () => { try{ await navigator.clipboard.writeText(t("myList")+":\n"+list.map((x,i)=>num(i+1)+". "+x.n+(x.r?" — "+x.r:"")).join("\n")); toast(t("copied")) }catch(e){ toast(t("copyFail")) } };
  const kz=$("#kz"); if(kz) kz.onclick = () => save(list.map(x=>({...x,d:false})));
};

/* ---------- জরুরি আরবি বাক্য ---------- */
V.phrases = () => {
  if(L.noPhrases){ location.hash="more"; return }
  const P = L.phrases;
  view.innerHTML = `<div class="page"><h1>${t("phrases")}</h1><p style="color:var(--muted)">${t("phrasesIntro")}</p>
   ${B.phrases.map((g,gi)=>`<div class="slot"><h3>${esc(P.groups[gi])}</h3>${g.map((ar,pi)=>`<button class="phr" data-g="${gi}" data-p="${pi}"><span class="ar">${esc(ar)}</span><span class="pb">${esc(P.items[gi][pi][0])}</span><span class="pt">${esc(P.items[gi][pi][1])}</span></button>`).join("")}</div>`).join("")}</div>`;
  view.querySelectorAll(".phr").forEach(b=>b.onclick=()=>{
    const gi=+b.dataset.g, pi=+b.dataset.p, p=P.items[gi][pi], el=$("#counter");
    el.innerHTML = `<button class="x" aria-label="${t("close")}">${ICON.close}</button><div class="big-ar ar">${esc(B.phrases[gi][pi])}</div><p class="hint" style="font-size:1.1rem">${esc(p[0])}</p><p class="hint">${esc(p[1])}</p>`;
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
        const p = (k==="dhuhr" && day.getDay()===5) ? t("jumuah") : t(k);
        list.push({id:1000+d*10+j, title: mins ? t("notifIn",{p, n:num(mins)}) : t("notifNow",{p}), body: mins?t("notifBody",{t:fmtT(pt[k],CITIES[ck].tz)}):t("notifBodyNow",{c:cname(ck)}), schedule:{at, allowWhileIdle:true}, smallIcon:"ic_stat_sathi"});
      });
    }
    if(list.length) await ln.schedule({notifications:list});
  }catch(e){}
}

/* ---------- রাউটার ---------- */
const TAB_OF = {umrah:"umrah", hajj:"hajj", duas:"duas", home:"home"};
function route(){
  clearInterval(timer);
  const h = (location.hash||"").slice(1) || (location.hostname.startsWith("hajj.") ? "hajj" : "home");
  let tab = "more", title = t(h), back = false;
  const um = B.umrah.find(s=>s.id===h), hj = B.hajj.find(s=>s.id===h), sq = h.startsWith("q-") && Q.surahs.find(s=>"q-"+s.id===h);
  if(um){ stepView(B.umrah, L.umrah, um, "done", "umrah"); tab="umrah"; title=L.umrah[h].k; back=true }
  else if(hj){ stepView(B.hajj, L.hajj, hj, "hdone", "hajj"); tab="hajj"; title=L.hajj[h].k; back=true }
  else if(sq){ surahView(sq); title=t("surah")+" "+sName(sq); back=true }
  else if(V[h]){ V[h](); tab = TAB_OF[h]||"more"; back = !TAB_OF[h] && h!=="more"; if(h==="home") title=t("app") }
  else { V.home(); tab="home"; title=t("app") }
  $("#ttl").textContent = title;
  $("#back").hidden = !back;
  document.querySelectorAll("#tabs a").forEach(a=>a.classList.toggle("on", a.dataset.t===tab));
  view.classList.remove("fade"); void view.offsetWidth; view.classList.add("fade");
  window.scrollTo(0,0);
}
$("#back").onclick = () => history.length>1 ? history.back() : (location.hash="home");
addEventListener("hashchange", route);
addEventListener("beforeinstallprompt", e => { e.preventDefault(); window._bip = e });
applyLang(); route(); scheduleNotifs();

if("serviceWorker" in navigator && !IS_APP && location.protocol==="https:") navigator.serviceWorker.register("sw.js").catch(()=>{});
}
