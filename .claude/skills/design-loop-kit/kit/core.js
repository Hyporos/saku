/* ---------- design-loop kit core ----------
   Before this file: var PAGE (page.json) and var IC (icon name to inner SVG).
   After it: the project's lib.js (optional), then screen.js (optional) defines var SCREEN = {build, init, play, reset};
   build.js then calls DL.start(). Every string with prose uses double quotes; never write a closing script tag in here. */
var DL=(function(){
"use strict";
function $(id){return document.getElementById(id);}
function qa(r,s){return Array.prototype.slice.call(r.querySelectorAll(s));}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c];});}
function ic(n,c){return "<svg class=\"i"+(c?" "+c:"")+"\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\""+(PAGE.iconStroke||1.5)+"\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\">"+(IC[n]||"")+"</svg>";}

/* ---------- state: picks, likes, notes and the three switches, kept per viewer ---------- */
var RM=false;try{RM=window.matchMedia("(prefers-reduced-motion: reduce)").matches;}catch(e){}
var CAN_VIB=typeof navigator.vibrate==="function"&&!!PAGE.buzzes;
var KEY=PAGE.key||("dl-"+PAGE.title);
var G={picks:{},likes:{},notes:"",slow:false,still:RM,vib:true};
function adopt(s0){if(!s0||typeof s0!=="object")return;
  if(s0.picks&&typeof s0.picks==="object")Object.keys(s0.picks).forEach(function(k){if(typeof s0.picks[k]==="string")G.picks[k]=s0.picks[k];});
  if(s0.likes&&typeof s0.likes==="object")Object.keys(s0.likes).forEach(function(k){if(Array.isArray(s0.likes[k]))G.likes[k]=s0.likes[k].filter(function(x){return typeof x==="string";});});
  if(typeof s0.notes==="string")G.notes=s0.notes;}
try{var s0=JSON.parse(localStorage.getItem(KEY)||"null");adopt(s0);if(s0)["slow","still","vib"].forEach(function(k){if(typeof s0[k]==="boolean")G[k]=s0[k];});}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(G));}catch(e){}pushDb();}
/* ?slow=N forces a factor (watch-frames.js --page-slow uses it) */
var FORCE=0;try{var m=/[?&]slow=(\d+(?:\.\d+)?)/.exec(location.search);if(m)FORCE=+m[1];}catch(e){}
function TS(){return FORCE||(G.slow?(PAGE.slowFactor||4):1);}

/* ---------- buzzes: name to vibrate pattern, from the page ---------- */
function buzz(k){if(!G.vib||!CAN_VIB||!PAGE.buzzes[k])return;try{navigator.vibrate(PAGE.buzzes[k]);}catch(e){}}

/* ---------- motion helpers: one curve, Slow motion stretches every one, still mode fades ---------- */
function bez(x1,y1,x2,y2){function A(a,b){return 1-3*b+3*a;}function B(a,b){return 3*b-6*a;}function C(a){return 3*a;}
  function f(t,a,b){return ((A(a,b)*t+B(a,b))*t+C(a))*t;}function d(t,a,b){return 3*A(a,b)*t*t+2*B(a,b)*t+C(a);}
  return function(x){if(x<=0)return 0;if(x>=1)return 1;var t=x;for(var i=0;i<10;i++){var s=d(t,x1,x2);if(Math.abs(s)<1e-6)break;t-=(f(t,x1,x2)-x)/s;t=Math.max(0,Math.min(1,t));}return f(t,y1,y2);};}
var E=PAGE.ease||[.2,0,0,1];
var EA="cubic-bezier("+E.join(",")+")";
var QK=PAGE.quick||150,ST=PAGE.standard||220,FADE=PAGE.stillFade||120;
/* one animation per element at a time */
function run(el,kf,dur,ease,o){o=o||{};if(!el)return null;if(el._an){try{el._an.cancel();}catch(e){}}
  var opt={duration:Math.max(1,dur*TS()),easing:ease||"linear",fill:o.fill||"none",delay:(o.delay||0)*TS()},a;
  try{a=el.animate(kf,opt);}catch(e){opt.easing="ease-out";a=el.animate(kf,opt);}
  el._an=a;a.onfinish=function(){if(el._an===a)el._an=null;if(o.done)o.done();};return a;}
/* opacity to a value from wherever it is now; still mode: the linear fade */
function op(el,to,dur,o){if(!el)return null;var a=+getComputedStyle(el).opacity;el.style.opacity=to;
  if(Math.abs(a-to)<.01){if(el._an){try{el._an.cancel();}catch(e){}el._an=null;}if(o&&o.done)o.done();return null;}
  return run(el,[{opacity:a},{opacity:to}],G.still?FADE:(dur||QK),G.still?"linear":EA,o);}
/* opacity plus a small move or scale (t0 is the start transform); still mode: only the fade */
function opT(el,to,t0,dur,o){if(G.still)return op(el,to,dur,o);var a=+getComputedStyle(el).opacity;el.style.opacity=to;
  return run(el,[{opacity:a,transform:t0},{opacity:to,transform:"none"}],dur||QK,EA,o);}
/* any keyframes; still mode jumps to the last frame with a fade of opacity only */
function move(el,kf,dur,o){if(G.still){var last=kf[kf.length-1];if(last.opacity!==undefined)return op(el,last.opacity,dur,o);if(o&&o.done)o.done();return null;}
  return run(el,kf,dur||ST,EA,o);}
/* one part out, another in, in the same spot */
function swap(a,b,dur,o){o=o||{};
  if(b){b.removeAttribute("data-off");b.style.opacity=0;}
  if(a){op(a,0,dur,{done:function(){if(a.style.opacity==="0"){a.setAttribute("data-off","");a.style.opacity="";}}});}
  if(b){if(o.t0&&!G.still)opT(b,1,o.t0,dur);else op(b,1,dur,{delay:o.delay||0});}}
/* timers that Slow motion stretches and a reset clears */
function later(F,fn,ms){var t=setTimeout(fn,ms*TS());F.tm.push(t);return t;}
function clear(F){F.tm.forEach(clearTimeout);F.tm=[];qa(F.root,"*").forEach(function(e){if(e._an){try{e._an.cancel();}catch(x){}e._an=null;}});}

/* ---------- the page ---------- */
var QS=PAGE.questions||[],BUILT=PAGE.built||[],PICKED=PAGE.picked||{},FR={};
/* screen.js comes after this file: look SCREEN up when it is needed */
function scr(){return typeof SCREEN!=="undefined"&&SCREEN?SCREEN:{};}
function qOf(id){return QS.filter(function(x){return x.id===id;})[0];}
function optName(q,o){var Q=qOf(q);var O=Q&&Q.opts.filter(function(x){return x.id===o;})[0];return O?o+" "+O.name:o;}
function hasFrame(q,o){return q.frame!==false&&o.frame!==false;}
/* one option at a time on phones (tabs and swipe) when the options are phones; a grid of cards otherwise */
function swipes(q){return (PAGE.phone||"swipe")==="swipe"&&q.opts.length>1&&q.opts.length<=6&&q.opts.some(function(o){return hasFrame(q,o);});}
function lis(li){return li&&li.length?"<ul>"+li.map(function(l){return "<li>"+l+"</li>";}).join("")+"</ul>":"";}
function playRow(fid,play,label){if(!play||!play.length)return "";
  return "<div class=\"try\"><span class=\"lab\" id=\"p-"+fid+"\">"+esc(label)+"</span><div class=\"tryb\" role=\"group\" aria-labelledby=\"p-"+fid+"\">"+
    play.map(function(p){return "<button type=\"button\" data-play=\""+esc(p[0])+"\" data-f=\""+fid+"\">"+ic("play")+"<span>"+esc(p[1])+"</span></button>";}).join("")+"</div></div>";}
function frame(fid,cap,land){return "<figure>"+(cap?"<figcaption>"+esc(cap)+"</figcaption>":"")+"<div class=\"app"+(land?" land":"")+"\" id=\"f-"+fid+"\" data-frame><div class=\"ui\"></div></div></figure>";}
/* each question recommends one option: page.json "recommended" on it, the one line on why (check-page.js fails none or two) */
function isRec(o){return typeof o.recommended==="string"&&!!o.recommended.trim();}
function optHTML(q,o){var fid=q.id+o.id,picked=PICKED[q.id]===o.id,rec=isRec(o);
  return "<article class=\"opt\" id=\"o-"+fid+"\" aria-labelledby=\"h-"+fid+"\"><div class=\"ohd\"><h3 id=\"h-"+fid+"\"><span class=\"n\">"+esc(o.id)+"</span><span>"+esc(o.name)+"</span>"+(rec?"<span class=\"tag rec\" data-rec>Recommended</span>":"")+(picked?"<span class=\"tag\">Picked</span>":"")+"</h3>"+
    (o.idea?"<p class=\"idea\">"+o.idea+"</p>":"")+(rec?"<p class=\"why\"><b>Why recommended:</b> "+esc(o.recommended)+"</p>":"")+lis(o.li)+"</div>"+
    (hasFrame(q,o)?frame(fid,o.caption||q.caption,o.land||q.land)+playRow(fid,o.play||q.play,q.playLabel||"Or play it"):"")+
    "<div class=\"choose\"><label class=\"pick\"><input type=\"radio\" name=\""+esc(q.id)+"\" value=\""+esc(o.id)+"\">"+esc(q.pickLabel||"Pick this")+"</label>"+
    (q.like?"<button type=\"button\" class=\"like\" data-like=\""+esc(o.id)+"\" data-q=\""+esc(q.id)+"\" aria-pressed=\"false\">"+ic("heart")+"<span>Like</span></button>":"")+"</div></article>";}
function tabsHTML(q){
  return "<div class=\"otabs\" role=\"group\" aria-label=\"Options\">"+q.opts.map(function(o,i){
    return "<button type=\"button\" class=\"ot\" data-tab=\""+esc(o.id)+"\" data-q=\""+esc(q.id)+"\" aria-controls=\"o-"+q.id+o.id+"\" aria-current=\""+(i?"false":"true")+"\"><b>"+esc(o.id)+"</b> "+esc(o.name)+(isRec(o)?"<span class=\"sr\">, recommended</span>":"")+"<span class=\"pk\" aria-hidden=\"true\"></span><span class=\"sr\"></span></button>";}).join("")+"</div>";}
function playAllHTML(q){if(!q.play||!q.play.length||q.opts.length<2||!q.opts.some(function(o){return hasFrame(q,o);}))return "";
  return "<div class=\"qplay try\"><span class=\"lab\" id=\"pa-"+esc(q.id)+"\">All at once</span><div class=\"tryb\" role=\"group\" aria-labelledby=\"pa-"+esc(q.id)+"\">"+
    q.play.map(function(p){return "<button type=\"button\" data-playall=\""+esc(p[0])+"\" data-q=\""+esc(q.id)+"\">"+ic("play")+"<span>"+esc(p[1])+"</span></button>";}).join("")+"</div></div>";}
function builtHTML(b){var fid="b"+b.id;
  return "<article class=\"opt built\" id=\"o-"+fid+"\" aria-labelledby=\"h-"+fid+"\"><div class=\"ohd\"><h3 id=\"h-"+fid+"\"><span>"+esc(b.name)+"</span></h3>"+lis(b.li)+"</div>"+
    (b.frame===false?"":frame(fid,b.caption,b.land)+playRow(fid,b.play,"Play one"))+"</article>";}
function renderPage(){var H="";
  QS.forEach(function(q,i){var sw=swipes(q),cards=!q.opts.some(function(o){return hasFrame(q,o);});
    H+="<section class=\"q\" id=\""+esc(q.id)+"\" aria-labelledby=\"qh-"+esc(q.id)+"\"><div class=\"qh\"><span class=\"qn\">Question "+(i+1)+" of "+QS.length+"</span><h2 id=\"qh-"+esc(q.id)+"\">"+esc(q.title)+"</h2>"+(q.lede?"<p>"+q.lede+"</p>":"")+"</div>"+
      (sw?tabsHTML(q):"")+playAllHTML(q)+
      "<div class=\"opts"+(sw?" sw":"")+(cards?" cards":"")+"\" data-q=\""+esc(q.id)+"\" style=\"--n:"+Math.min(4,q.opts.length)+"\">"+q.opts.map(function(o){return optHTML(q,o);}).join("")+"</div></section>";});
  if(BUILT.length)H+="<section class=\"q\" id=\"built\" aria-labelledby=\"qh-built\"><div class=\"qh\"><span class=\"qn\">No pick needed</span><h2 id=\"qh-built\">"+esc(PAGE.builtTitle||"Built like this")+"</h2><p>"+(PAGE.builtLede||"These have one obvious answer. Try them; say in the notes if one feels wrong.")+"</p></div><div class=\"opts\" style=\"--n:"+Math.min(3,BUILT.length)+"\">"+BUILT.map(builtHTML).join("")+"</div></section>";
  $("qs").innerHTML=H;}

/* ---------- each phone: F = {id, q, o, spec, root, ui, tm, S}; an option's own html, else SCREEN.build ---------- */
function initFrames(){var S=scr();
  function mk(fid,q,o,spec,qd){var root=$("f-"+fid);if(!root)return;var ui=root.querySelector(".ui");
    var F={id:fid,q:q,o:o,spec:spec,root:root,ui:ui,tm:[],S:{}};FR[fid]=F;
    var h=spec.html!==undefined?spec.html:(qd&&qd.html!==undefined?qd.html:null);
    ui.innerHTML=h!==null?h:(S.build?S.build(F):"");if(S.init)S.init(F);}
  QS.forEach(function(q){q.opts.forEach(function(o){mk(q.id+o.id,q.id,o.id,o,q);});});
  BUILT.forEach(function(b){mk("b"+b.id,"",b.id,b,null);});}
function is(F,q,o){return F.q===q&&F.o===o;}
function resetAll(){var S=scr();Object.keys(FR).forEach(function(k){var F=FR[k];clear(F);if(S.reset)S.reset(F);});}
function play(F,a){var S=scr();if(!F)return;if(S.play)S.play(F,a);}

/* ---------- picks saved where the owner's agent can read them (the hub's db), when the page has one ---------- */
var DB=null,dbChain=Promise.resolve(),dbTimer=0,dbOK=null;
function record(){var names={};Object.keys(G.picks).forEach(function(q){names[q]=optName(q,G.picks[q]);});
  var recs={};QS.forEach(function(q){q.opts.forEach(function(o){if(isRec(o))recs[q.id]=o.id;});});
  return {page:PAGE.title,key:KEY,picks:G.picks,names:names,recommended:recs,likes:G.likes,notes:G.notes,line:line(),at:new Date().toISOString()};}
function dbDoc(){return DB.doc("picks/"+String(KEY).replace(/[^\w-]/g,"_"));}
function pushDb(){if(!DB)return;clearTimeout(dbTimer);dbTimer=setTimeout(function(){
  dbChain=dbChain.then(function(){return dbDoc().set(record());}).then(function(){dbOK=true;status();},function(){dbOK=false;status();});},700);}
function status(){var el=$("psave");if(!el)return;if(!DB){el.hidden=true;return;}el.hidden=false;
  el.textContent=dbOK===false?"Not saved here: use Copy my picks":"Saved for Claude as you pick";el.classList.toggle("bad",dbOK===false);}
function initDb(){if(PAGE.save===false)return;try{if(!window.claude||typeof window.claude.use!=="function")return;
  window.claude.use("db").then(function(db){if(!db)return;DB=db;status();
    var empty=!Object.keys(G.picks).length&&!G.notes;
    dbDoc().get().then(function(s){if(empty&&s&&s.exists){adopt(s.data());try{localStorage.setItem(KEY,JSON.stringify(G));}catch(e){}$("notes").value=G.notes;render();}},function(){});
  },function(){});}catch(e){}}

/* ---------- switches, tabs, picks, likes, copy ---------- */
function said(t){$("said").textContent=t;}
function setTab(qid,oid){qa(document,".ot[data-q=\""+qid+"\"]").forEach(function(b){b.setAttribute("aria-current",String(b.getAttribute("data-tab")===oid));});}
function showOpt(qid,oid){var box=document.querySelector(".opts[data-q=\""+qid+"\"]"),card=$("o-"+qid+oid);if(!box||!card)return;
  box.scrollTo({left:card.offsetLeft-box.offsetLeft,behavior:G.still?"auto":"smooth"});setTab(qid,oid);}
function watchSwipe(){qa(document,".opts.sw").forEach(function(box){var qid=box.getAttribute("data-q"),raf=0;
  box.addEventListener("scroll",function(){if(raf)return;raf=requestAnimationFrame(function(){raf=0;var w=box.clientWidth||1,best=null,bd=1e9;
    qa(box,".opt").forEach(function(c){var d=Math.abs(c.offsetLeft-box.offsetLeft-box.scrollLeft);if(d<bd){bd=d;best=c;}});if(best&&w)setTab(qid,best.id.slice(2+qid.length));});},{passive:true});});}
function render(){
  document.documentElement.classList.toggle("dl-still",G.still);
  document.documentElement.style.setProperty("--ts",String(TS()));
  $("t-slow").setAttribute("aria-checked",String(G.slow));$("t-still").setAttribute("aria-checked",String(G.still));
  $("t-vib").setAttribute("aria-checked",String(G.vib&&CAN_VIB));
  QS.forEach(function(q){var L=G.likes[q.id]||[];q.opts.forEach(function(o){var el=$("o-"+q.id+o.id),on=G.picks[q.id]===o.id;el.classList.toggle("on",on);var r=el.querySelector("input[type=radio]");if(r)r.checked=on;
    var lk=el.querySelector(".like");if(lk)lk.setAttribute("aria-pressed",String(L.indexOf(o.id)>=0));
    var t=document.querySelector(".ot[data-q=\""+q.id+"\"][data-tab=\""+o.id+"\"]");if(t){t.classList.toggle("on",on);t.querySelector(".sr:last-child").textContent=on?", picked":"";}});});
  $("ptxt").innerHTML="Picks: "+QS.map(function(q,i){return "Q"+(i+1)+" "+(G.picks[q.id]?esc(G.picks[q.id]):"<span>&ndash;</span>");}).join(" &middot; ");}
function likesLine(){var parts=[];QS.forEach(function(q,i){var L=G.likes[q.id]||[];if(L.length)parts.push("Q"+(i+1)+" "+L.join(", "));});return parts.length?" · Liked: "+parts.join("; "):"";}
function line(){return (PAGE.copyPrefix||PAGE.title)+" · "+QS.map(function(q,i){return "Q"+(i+1)+": "+(G.picks[q.id]?optName(q.id,G.picks[q.id]):"not picked");}).join(" · ")+likesLine()+" · Notes: "+(G.notes.trim()||"none");}
function wire(){
  if(!CAN_VIB&&PAGE.buzzes){$("t-vib").disabled=true;$("t-vibl").innerHTML="Vibration <small>not on this browser</small>";}
  $("t-slow").addEventListener("click",function(){G.slow=!G.slow;save();resetAll();render();said(G.slow?"Slow motion on: everything plays "+(PAGE.slowFactor||4)+" times slower.":"Slow motion off.");});
  $("t-still").addEventListener("click",function(){G.still=!G.still;save();resetAll();render();said(G.still?"Animations off: every change is a short fade, nothing moves.":"Animations back on.");});
  $("t-vib").addEventListener("click",function(){if(!CAN_VIB)return;G.vib=!G.vib;save();render();if(G.vib)buzz(Object.keys(PAGE.buzzes)[0]);});
  document.addEventListener("change",function(e){var r=e.target;if(r.type==="radio"&&qOf(r.name)){G.picks[r.name]=r.value;save();render();said("Picked "+optName(r.name,r.value)+".");}});
  document.addEventListener("click",function(e){var t=e.target.closest?e.target:null;if(!t)return;
    var b=t.closest("[data-play]");if(b){play(FR[b.getAttribute("data-f")],b.getAttribute("data-play"));return;}
    b=t.closest("[data-playall]");if(b){var q=qOf(b.getAttribute("data-q"));if(q)q.opts.forEach(function(o){play(FR[q.id+o.id],b.getAttribute("data-playall"));});return;}
    b=t.closest("[data-tab]");if(b){showOpt(b.getAttribute("data-q"),b.getAttribute("data-tab"));return;}
    b=t.closest("[data-like]");if(b){var qid=b.getAttribute("data-q"),oid=b.getAttribute("data-like"),L=G.likes[qid]||[],k=L.indexOf(oid);
      if(k>=0)L.splice(k,1);else L.push(oid);G.likes[qid]=L;save();render();said((k>=0?"Unliked ":"Liked ")+optName(qid,oid)+".");}});
  $("notes").value=G.notes;
  $("notes").addEventListener("input",function(){G.notes=$("notes").value;save();});
  $("copy").addEventListener("click",function(){var s=line(),lab=$("copy").querySelector(".lb");
    function fallback(){$("notes").value=s;G.notes=s;save();$("notes").focus();$("notes").select();said("Copy was blocked: the line is in the notes box, selected.");}
    try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(s).then(function(){said("Copied: "+s);lab.textContent="Copied";setTimeout(function(){lab.textContent="Copy my picks";},1600);},fallback);}else fallback();}catch(e){fallback();}});
  watchSwipe();}

function start(){renderPage();initFrames();wire();render();initDb();}
return {start:start,G:G,TS:TS,buzz:buzz,bez:bez,EA:EA,QK:QK,ST:ST,FADE:FADE,run:run,op:op,opT:opT,move:move,swap:swap,later:later,clear:clear,is:is,ic:ic,esc:esc,qa:qa,$:$,frames:FR,said:said,line:line,show:showOpt};
})();
