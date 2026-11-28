/* the example phone: a list, an Open sheet button, a sheet and a saved message.
   SCREEN.build returns the phone's HTML; init wires it; play runs a moment; reset puts it back. */
var SCREEN=(function(){
var ic=DL.ic;
function g(F,s){return F.ui.querySelector(s);}
/* which option this phone shows for a question; other phones use the first option */
function look(F,q,def){return F.q===q?F.o:def;}
function build(F){
  return "<div class=\"scr\"><div class=\"top\"><h3>Library</h3><button type=\"button\" class=\"icb\" aria-label=\"Settings\" tabindex=\"-1\">"+ic("gear")+"</button></div>"+
    "<div class=\"body\"><div class=\"card list\">"+["First item","Second item","Third item"].map(function(t){return "<div class=\"row\">"+ic("image")+"<span>"+t+"</span></div>";}).join("")+"</div>"+
    "<div class=\"grow\"></div><button type=\"button\" class=\"btn pri w\" data-open><span class=\"lay\"></span><span>Open sheet</span></button></div>"+
    "<div class=\"scrim\" data-scrim></div>"+
    "<div class=\"sheet\" data-sheet data-off role=\"dialog\" aria-label=\"Sheet\"><b>Sheet</b><p>Settings for this item.</p><button type=\"button\" class=\"btn w\" data-close><span class=\"lay\"></span><span>Close</span></button></div>"+
    "<div class=\"toast\" data-toast aria-live=\"polite\">"+ic("check")+"<span>Saved</span></div></div>";}
function open(F){var sh=g(F,"[data-sheet]"),sc=g(F,"[data-scrim]");if(F.S.open)return;F.S.open=true;
  sh.style.opacity=0;sh.removeAttribute("data-off");sc.style.pointerEvents="auto";DL.op(sc,1,DL.ST);
  var k=look(F,"q1","B");
  if(k==="A")DL.op(sh,1,DL.QK);
  else if(k==="B")DL.opT(sh,1,"translateY(100%)",DL.ST);
  else DL.opT(sh,1,"scale(.94)",DL.ST);}
function close(F){var sh=g(F,"[data-sheet]"),sc=g(F,"[data-scrim]");if(!F.S.open)return;F.S.open=false;
  sc.style.pointerEvents="none";DL.op(sc,0,DL.QK);
  DL.op(sh,0,DL.QK,{done:function(){if(!F.S.open){sh.setAttribute("data-off","");sh.style.opacity="";}}});}
function press(F,btn,down){var k=look(F,"q2","A"),lay=btn.querySelector(".lay");
  if(down)DL.buzz("press");
  if(k==="B"&&!DL.G.still){DL.run(btn,[{transform:getComputedStyle(btn).transform==="none"?"scale(1)":getComputedStyle(btn).transform},{transform:down?"scale(.97)":"scale(1)"}],DL.QK,DL.EA,{fill:"forwards"});return;}
  DL.op(lay,down?.18:0,DL.QK);}
function toast(F){var t=g(F,"[data-toast]");DL.opT(t,1,"translateY(.5em)",DL.QK);DL.buzz("done");
  DL.later(F,function(){DL.op(t,0,DL.QK);},2000);}
function init(F){
  F.ui.addEventListener("pointerdown",function(e){var b=e.target.closest(".btn");if(b){press(F,b,true);F.S.held=b;}});
  ["pointerup","pointercancel","pointerleave"].forEach(function(ev){F.ui.addEventListener(ev,function(){if(F.S.held){press(F,F.S.held,false);F.S.held=null;}});});
  F.ui.addEventListener("click",function(e){
    if(e.target.closest("[data-open]"))open(F);
    else if(e.target.closest("[data-close]")||e.target.closest("[data-scrim]"))close(F);});}
function play(F,a){if(a==="open")open(F);else if(a==="close")close(F);else if(a==="toast")toast(F);}
function reset(F){var sh=g(F,"[data-sheet]"),sc=g(F,"[data-scrim]");F.S={};
  sh.setAttribute("data-off","");sh.style.opacity="";sc.style.opacity="";sc.style.pointerEvents="none";
  g(F,"[data-toast]").style.opacity="";DL.qa(F.ui,".btn").forEach(function(b){b.style.transform="";});DL.qa(F.ui,".lay").forEach(function(l){l.style.opacity="";});}
return {build:build,init:init,play:play,reset:reset};
})();
