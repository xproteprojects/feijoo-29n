(function(){
"use strict";
var STATE = null;
var FL = {listas:"Listas y programa", noche:"Noche electoral", despues:"Después del 29N"};
var LEAN = {"elpais":[1,"Centro-izquierda"],"eldiarioes":[0,"Izquierda"],"elplural":[0,"Izquierda"],"publico":[0,"Izquierda"],"diariopublico":[0,"Izquierda"],"servimedia":[2,"Agencia"],"infolibre":[0,"Izquierda"],"elhuffpost":[1,"Centro-izquierda"],"huffpost":[1,"Centro-izquierda"],"elperiodico":[1,"Centro-izquierda"],"cadenaser":[1,"Centro-izquierda"],"lasexta":[1,"Centro-izquierda"],"lavanguardia":[2,"Centro"],"20minutos":[2,"Centro"],"rtvees":[2,"Pública"],"rtve":[2,"Pública"],"efe":[2,"Agencia"],"efeagenciadenoticias":[2,"Agencia"],"agenciaefe":[2,"Agencia"],"europapress":[2,"Agencia"],"ondacero":[3,"Centro-derecha"],"elmundo":[3,"Centro-derecha"],"elconfidencial":[3,"Centro-derecha"],"elespanol":[3,"Centro-derecha"],"vozpopuli":[3,"Centro-derecha"],"theobjective":[4,"Derecha"],"larazon":[4,"Derecha"],"abc":[4,"Derecha"],"eldebate":[4,"Derecha"],"libertaddigital":[4,"Derecha"],"okdiario":[4,"Derecha"],"cope":[4,"Derecha"],"elconfidencialdigital":[3,"Centro-derecha"],"elindependiente":[3,"Centro-derecha"],"elsaltodiario":[0,"Izquierda"],"elsalto":[0,"Izquierda"],"ctxt":[0,"Izquierda"],"expansion":[3,"Centro-derecha"],"lainformacion":[3,"Centro-derecha"],"eleconomista":[3,"Centro-derecha"],"antena3":[2,"Centro"],"telecinco":[2,"Centro"],"informativostelecinco":[2,"Centro"],"cuatro":[2,"Centro"],"lavozdegalicia":[2,"Centro"],"elcorreo":[2,"Centro"]};
function leanOf(name){
  var k = String(name || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
  if (LEAN[k]) return LEAN[k];
  for (var key in LEAN) { if (key.length >= 6 && k.indexOf(key) === 0) return LEAN[key]; }
  return null;
}
var KIND = [["Pública autonómica", /^(telemadrid|radiotelevisioncanaria|rtvc|canalextremadura|canalsur|aragontv|cmmedia|apunt|tv3|3cat|eitb|crtvg|rtpa|ib3|la7tv)/], ["Regional", /^(heraldodearagon|canarias7|diariodeavisos|andaluciainformacion|diariodesantiago)/], ["Especializado", /^(democrata|economistjurist|consalud)/]];
function keyOf(name){ return String(name || "").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, ""); }
function kindOf(name){
  var k = keyOf(name);
  for (var i = 0; i < KIND.length; i++) { if (KIND[i][1].test(k)) return KIND[i][0]; }
  return "Sin clasificar";
}
var POS = ["izquierda", "centro-izquierda", "centro", "centro-derecha", "derecha"];
var MES = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
function dayOf(d){
  var m = String(d || "").toLowerCase().match(/(\d+)\s+([a-z]{3})/);
  return m && MES.indexOf(m[2]) >= 0 ? MES.indexOf(m[2]) * 30.5 + Number(m[1]) : 0;
}
function leanTag(name){
  var l = leanOf(name); if (!l) return name ? '<span class="lean">' + kindOf(name) + '</span>' : "";
  var h = ""; for (var i = 0; i < 5; i++) h += '<i class="' + (i === l[0] ? "on" : "") + '"></i>';
  return '<span class="lean"><span class="spec" aria-hidden="true">' + h + '</span>' + esc(l[1]) + '</span>';
}
var VS = [["si", "A favor"], ["nd", "Sin voto anunciado"], ["no", "No lo apoyan"]];
function voteHtml(){
  var v = STATE.votes || []; if (!v.length) return "";
  var g = VS.map(function(k){
    var l = v.filter(function(x){ return x.s === k[0]; });
    return {k: k[0], t: k[1], n: l.reduce(function(a, x){ return a + num(x.n); }, 0), l: l.map(function(x){ return esc(x.p) + "&nbsp;" + num(x.n); }).join(", ")};
  });
  return '<section class="vote" aria-labelledby="h-vote"><h2 id="h-vote">¿Le salen los votos?</h2>' +
    '<p class="big"><b>' + g[0].n + '</b><span>votos a favor.<br>Necesita 176.</span></p>' +
    '<div class="vbar" role="img" aria-label="' + g.map(function(x){ return x.t + " " + x.n; }).join(", ") + ', de 350; mayoría absoluta en 176">' +
    g.map(function(x){ return '<i class="v-' + x.k + '" style="width:' + (x.n / 350 * 100) + '%"></i>'; }).join("") + '<u></u></div><dl>' +
    g.filter(function(x){ return x.n; }).map(function(x){ return '<div><dt><i class="v-' + x.k + '"></i>' + x.t + ': ' + x.n + '</dt><dd>' + x.l + '</dd></div>'; }).join("") +
    '</dl><p class="note">Según lo anunciado hasta el ' + esc(STATE.votesAt) + '.</p></section>';
}
function link(u, text){ return '<a href="' + esc(safeUrl(u)) + '" target="_blank" rel="noopener">' + esc(text) + '</a>'; }
// Hoy en España como AAAAMMDD
function today(){ return Number(new Date().toLocaleDateString("sv-SE", {timeZone: "Europe/Madrid"}).replace(/-/g, "")); }
// Fecha en que empieza un hito. Sin año, julio-diciembre es 2026 y enero-junio, 2027
function startOf(d){
  d = String(d || "").toLowerCase();
  var m = d.match(/([a-z]{3})(?:\s+(\d{4}))?\s*$/), mes = m ? MES.indexOf(m[1]) + 1 : 0, dia = d.match(/^(\d+)/);
  return (m && m[2] ? Number(m[2]) : mes > 6 ? 2026 : 2027) * 10000 + mes * 100 + (dia ? Number(dia[1]) : 1);
}
// El calendario se marca según la fecha: hecho, el más reciente y los que faltan
function markTimeline(tl){
  var hoy = today(), at = 0;
  tl.forEach(function(e, i){ if (startOf(e.date) <= hoy) at = i; });
  tl.forEach(function(e, i){ e.state = i < at ? "done" : i === at ? "now" : "pend"; });
}
function digestHtml(){
  var f = STATE.portada, tl = STATE.timeline || [];
  var at = 0; tl.forEach(function(e, i){ if (e.state === "now") at = i; });
  var from = Math.max(0, Math.min(at - 1, tl.length - 4));
  var cal = tl.slice(from, from + 4).map(function(e){ return '<li class="' + esc(e.state) + '"><b>' + esc(e.date) + '</b>' + esc(e.title) + '</li>'; }).join("");
  var dicen = f.dicen.slice().sort(function(a, b){ var la = leanOf(a.m), lb = leanOf(b.m); return (la ? la[0] : 5) - (lb ? lb[0] : 5); });
  return '<main class="front"><section class="lead"><h2>' + link(f.u, f.t) + '</h2><p>Titular de ' + esc(f.m) + '.' +
    (f.otros.length ? ' También lo cuenta' + (f.otros.length > 1 ? 'n ' : ' ') + esc(f.otros.join(", ").replace(/, ([^,]*)$/, " y $1")) + '.' : '') + '</p></section>' +
    '<aside class="rail"><section class="cal" aria-labelledby="h-cal"><h2 id="h-cal">El calendario</h2><ol>' + cal + '</ol></section>' + voteHtml() + '</aside>' +
    '<section class="says" aria-labelledby="h-dig"><h2 id="h-dig">Qué titula cada medio</h2><ul class="points">' + dicen.map(function(p){
      return '<li><span class="src"><b>' + esc(p.m) + '</b>' + leanTag(p.m) + '</span><p>' + link(p.u, p.x) + '</p></li>';
    }).join("") + '</ul><p class="note">Titulares originales, ordenados de izquierda a derecha.</p></section></main>';
}
function compareHtml(){
  var groups = [], byE = {};
  (STATE.news || []).forEach(function(n){
    if (!n.e) return;
    if (!byE[n.e]) { byE[n.e] = {e: n.e, items: [], outlets: {}}; groups.push(byE[n.e]); }
    var g = byE[n.e];
    if (!g.outlets[n.m]) { g.outlets[n.m] = 1; g.items.push(n); }
  });
  var last = dayOf(((STATE.news || [])[0] || {}).d);
  groups = groups.filter(function(g){ return g.items.length >= 2; });
  groups.forEach(function(g, i){
    var ps = g.items.map(function(n){ return leanOf(n.m); }).filter(Boolean).map(function(l){ return l[0]; });
    g.lo = Math.min.apply(null, ps); g.hi = Math.max.apply(null, ps);
    g.spread = ps.length ? g.hi - g.lo : 0;
    g.kinds = ps.filter(function(p, j){ return ps.indexOf(p) === j; }).length;
    g.old = (last - dayOf(g.items[0].d) + 366) % 366 > 4 ? 1 : 0;
    g.i = i;
  });
  groups.sort(function(a, b){ return a.old - b.old || b.spread - a.spread || b.kinds - a.kinds || a.i - b.i; });
  var varied = groups.filter(function(g){ return g.spread > 0; });
  groups = (varied.length >= 3 ? varied : groups).slice(0, 5);
  var body = groups.map(function(g){
    var items = g.items.slice().sort(function(a, b){ var la = leanOf(a.m), lb = leanOf(b.m); return (la ? la[0] : 5) - (lb ? lb[0] : 5); });
    return '<article class="story"><div><h3>' + esc(g.e) + '</h3><p class="span">' + esc(g.items[0].d) + ' · ' + g.items.length + ' medios' + (g.spread ? '<br>De ' + POS[g.lo] + ' a ' + POS[g.hi] : '') + '</p></div><ul>' + items.map(function(n){
      return '<li><span class="src"><b>' + esc(n.m) + '</b>' + leanTag(n.m) + '</span><a href="' + esc(safeUrl(n.u)) + '" target="_blank" rel="noopener">' + esc(n.t) + '</a></li>';
    }).join("") + '</ul></article>';
  }).join("") || '<p class="note">Aparecerá aquí cuando varios medios cuenten el mismo tema.</p>';
  return '<section class="block" aria-labelledby="h-cmp"><h2 id="h-cmp">El mismo tema, contado por cada medio</h2><p class="note">Primero, los temas recientes que cuentan medios de líneas más distintas. Dentro de cada tema, de izquierda a derecha; al final, los medios sin línea editorial clasificada. Se agrupan por palabras parecidas, así que alguno puede no encajar.</p>' + body + '</section>';
}
var filter = "all";
try { filter = localStorage.getItem("filtro") || "all"; } catch(e) {}

function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
function safeUrl(u){ u = String(u || ""); return /^https:\/\//.test(u) ? u : "#"; }
function num(n){ n = Math.round(Number(n)); return isFinite(n) && n >= 0 && n <= 350 ? n : 0; }

function render(){
  var s = STATE, seats = s.seats || {};
  var pp = num(seats.pp), psoe = num(seats.psoe), vox = num(seats.vox), otros = num(seats.otros);
  var tl = (s.timeline || []).map(function(e){
    return '<li class="' + esc(e.state) + '"><b>' + esc(e.date) + '</b><strong>' + esc(e.title) + '</strong><p>' + esc(e.text) + '</p></li>';
  }).join("");
  var parts = [["PP", pp, "pp"], ["Vox", vox, "vox"], ["Resto", otros, "otros"], ["PSOE", psoe, "psoe"]];
  var resHtml = '<details class="res"><summary>Resultado del Congreso<span>PP ' + pp + ' · PSOE ' + psoe + ' · Vox ' + vox + ' · Resto ' + otros + '</span></summary>' +
    '<div class="seats" role="img" aria-label="PP ' + pp + ', Vox ' + vox + ', PSOE ' + psoe + ', resto ' + otros + ' escaños de 350; mayoría absoluta en 176">' +
    parts.map(function(p){ return '<div style="width:' + (p[1]/350*100) + '%;background:var(--' + p[2] + ')"></div>'; }).join("") + '<span class="majority"></span></div>' +
    '<p class="majority-label">mayoría 176</p><div class="legend">' +
    parts.map(function(p){ return '<span><i class="sw" style="background:var(--' + p[2] + ')"></i>' + p[0] + ' <b>' + p[1] + '</b></span>'; }).join("") + '<span>PP + Vox <b>' + (pp + vox) + '</b></span></div>' +
    '<p class="note">' + esc(seats.note) + '</p></details>';
  var used = Object.keys(FL).filter(function(k){ return (s.news || []).some(function(n){ return n.f === k; }); });
  if (filter !== "all" && (used.length < 2 || used.indexOf(filter) < 0)) filter = "all";
  var fbtn = used.length < 2 ? "" : '<div class="filters" role="group" aria-label="Filtrar por fase">' + ["all"].concat(used).map(function(k){
    return '<button type="button" id="f-' + k + '" data-f="' + k + '" aria-pressed="' + (filter === k) + '">' + (k === "all" ? "Todas" : FL[k]) + '</button>';
  }).join("") + '</div>';
  document.getElementById("app").innerHTML =
    '<header><div class="mast"><p>Actualizado: ' + esc(s.updated) + '<br>Solo medios españoles</p><h1>Feijóo 29N</h1>' +
    '<p class="upd">Se revisa varias veces al día</p></div>' +
    '<p class="msg">' + staleText() + 'Titulares elegidos y agrupados de forma automática, sin inteligencia artificial.</p></header>' +
    digestHtml() + compareHtml() +
    '<section class="block" aria-labelledby="h-tl"><h2 id="h-tl">Del BOE a la investidura</h2><ol class="track">' + tl + '</ol></section>' +
    '<section class="block" aria-labelledby="h-news"><h2 id="h-news">Todas las noticias</h2>' + fbtn + '<ul class="news" id="news"></ul><button type="button" class="more" id="more"></button>' + archiveHtml() + '</section>' +
    resHtml +
    '<footer>Página independiente, sin relación con ningún partido ni medio. Los titulares pertenecen a sus medios y enlazan a la noticia original. El calendario, los votos y los escaños se revisan a mano. La línea editorial de cada medio es orientativa.</footer>';
  renderNews();
  document.getElementById("more").addEventListener("click", function(){ showAll = !showAll; renderNews(); });
  Array.prototype.forEach.call(document.querySelectorAll(".filters button"), function(b){
    b.addEventListener("click", function(){
      filter = b.getAttribute("data-f");
      try { localStorage.setItem("filtro", filter); } catch(e) {}
      Array.prototype.forEach.call(document.querySelectorAll(".filters button"), function(x){ x.setAttribute("aria-pressed", String(x === b)); });
      renderNews();
    });
  });
}
function newsItem(n){
  return '<li><a href="' + esc(safeUrl(n.u)) + '" target="_blank" rel="noopener">' + esc(n.t) + '</a><div class="meta"><b>' + esc(n.m) + '</b>' + leanTag(n.m) + '<span>' + esc(n.d) + '</span>' + '</div></li>';
}
function archiveHtml(){
  var a = STATE.archive || []; if (!a.length) return "";
  return '<details class="arch"><summary>Noticias anteriores (' + a.length + ')</summary>' + ["despues", "noche", "listas"].map(function(k){
    var l = a.filter(function(n){ return n.f === k; });
    return l.length ? '<h3>' + FL[k] + '</h3><ul class="news">' + l.map(newsItem).join("") + '</ul>' : "";
  }).join("") + '</details>';
}
var showAll = false;
function renderNews(){
  var all = (STATE.news || []).filter(function(n){ return filter === "all" || n.f === filter; });
  document.getElementById("news").innerHTML = (showAll ? all : all.slice(0, 12)).map(newsItem).join("");
  var more = document.getElementById("more");
  more.hidden = all.length <= 12;
  more.textContent = showAll ? "Ver menos" : "Ver las " + all.length + " noticias";
}
// Avisa si hace más de un día que no se revisan los titulares
function staleText(){
  var h = (Date.now() - Date.parse(STATE.checkedAt)) / 36e5;
  return h > 24 ? '<b>Sin actualizar desde hace ' + (h < 48 ? 'más de un día' : Math.floor(h / 24) + ' días') + '.</b> ' : '';
}
function load(file){
  return fetch(file, {cache: "no-cache"}).then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); });
}
Promise.all([load("datos.json"), load("a-mano.json")]).then(function(d){
  STATE = Object.assign(d[0], d[1]);
  markTimeline(STATE.timeline);
  render();
}).catch(function(){
  document.getElementById("app").innerHTML = '<p class="note">No se han podido cargar las noticias. Vuelve a intentarlo en unos minutos.</p>';
});
})();
