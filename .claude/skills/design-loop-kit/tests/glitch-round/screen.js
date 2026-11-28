/* one known glitch per play action; "clean" is the control that must report nothing */
var SCREEN=(function(){
function g(F,s){return F.ui.querySelector(s);}
function build(F){return "<div class=\"scr\"><div class=\"body\" style=\"padding-top:3em\">"+
  "<div class=\"card row\" data-box style=\"width:10em\"><span>Box</span></div>"+
  "<div class=\"card row\" data-pop style=\"visibility:hidden\"><span>Popped in</span></div>"+
  "<div class=\"card row\" data-fade style=\"opacity:0\"><span>Faded in</span></div></div>"+
  "<div class=\"lab1\" style=\"position:absolute;left:2em;top:20em\">Label one</div>"+
  "<div class=\"lab2\" style=\"position:absolute;left:2em;top:20em;opacity:0\">Label two</div>"+
  "<div class=\"t1\" style=\"position:absolute;left:2em;top:25em;opacity:0\">Copy</div>"+
  "<div class=\"t2\" style=\"position:absolute;left:2.2em;top:25em;opacity:0\">Copy</div>"+
  "<div class=\"sl card row\" style=\"position:absolute;left:1em;right:1em;top:30em;opacity:0\"><span>Slides</span></div></div>";}
function play(F,a){var box=g(F,"[data-box]");
  if(a==="snap")DL.later(F,function(){box.style.transform="translateX(4em)";},300);
  if(a==="pop")DL.later(F,function(){g(F,"[data-pop]").style.visibility="visible";},300);
  if(a==="resize")DL.later(F,function(){box.style.width="16em";},300);
  if(a==="double"){DL.op(g(F,".t1"),1,150);DL.op(g(F,".t2"),1,150);}
  if(a==="clash"){DL.op(g(F,".lab2"),1,150);}
  if(a==="slide"){DL.opT(g(F,".sl"),1,"translateX(-100%)",400);}
  if(a==="clean"){DL.op(g(F,"[data-fade]"),1,300);}}
function reset(F){F.ui.innerHTML=build(F);}
return {build:build,play:play,reset:reset};
})();
