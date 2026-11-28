/* the project's screens and parts; rounds call them from screen.js */
var LIB=(function(){
var ic=DL.ic;
function list(items){return "<div class=\"card list\">"+items.map(function(t){return "<div class=\"row\">"+ic("image")+"<span>"+DL.esc(t)+"</span></div>";}).join("")+"</div>";}
return {list:list};
})();
