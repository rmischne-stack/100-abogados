// Califica lo que escribe el jugador contra las respuestas del tablero.
// No importan mayúsculas, acentos, artículos ni plurales; acepta errores pequeños de dedo.
(function(){
"use strict";
const VACIAS = new Set(("el la los las un una unos unas de del al a y e o en con por para mi mis tu tus su sus que lo le se me te nos es son algo muy mas pues este esta eso esa ese yo ")
  .trim().split(/\s+/));

function limpiar(s){
  return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}
function raiz(t){
  if(t.length > 3 && t.endsWith("s")) t = t.slice(0, -1);
  if(t.length > 5 && /c?it[oa]$/.test(t)) t = t.replace(/c?it[oa]$/, "");   // diminutivos: chilito, cafecito
  if(t.length > 3 && t.endsWith("e")) t = t.slice(0, -1);
  return t;
}
function fichas(s){
  return limpiar(s).split(" ").filter(t => t && !VACIAS.has(t)).map(raiz);
}
function lev(a, b){
  if(a === b) return 0;
  const m = a.length, n = b.length;
  if(Math.abs(m - n) > 2) return 9;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for(let i = 1; i <= m; i++){
    const cur = [i];
    for(let j = 1; j <= n; j++){
      cur[j] = Math.min(prev[j] + 1, cur[j-1] + 1, prev[j-1] + (a[i-1] === b[j-1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}
function igual(a, b){
  if(a === b) return true;
  const L = Math.min(a.length, b.length);
  if(L >= 8) return lev(a, b) <= 2;
  if(L >= 5) return lev(a, b) <= 1;
  return false;
}
// Todas las formas de decir una respuesta: el texto de pantalla (partido por "/" y paréntesis) + sinónimos.
function variantes(resp){
  const visible = String(resp.t).replace(/["“”]/g, "");
  const partes = visible.split(/[\/()]/).map(x => x.trim()).filter(Boolean);
  const extra = String(resp.a || "").split("|").map(x => x.trim()).filter(Boolean);
  return [visible].concat(partes, extra).map(fichas).filter(f => f.length);
}
function puntaje(entrada, forma){
  if(!entrada.length) return 0;
  if(entrada.join(" ") === forma.join(" ")) return 100;
  const contiene = (grande, chica) => chica.every(c => grande.some(g => igual(g, c)));
  if(contiene(entrada, forma)) return 80 + forma.length;           // dijo la respuesta (y algo más)
  const largo = entrada.reduce((s, t) => s + t.length, 0);
  if(largo >= 4 && contiene(forma, entrada)) return 60 + entrada.length; // dijo parte de la respuesta
  const a = entrada.join(""), b = forma.join("");
  if(Math.min(a.length, b.length) >= 6 && lev(a, b) <= Math.floor(Math.min(a.length, b.length) / 5)) return 70;
  return 0;
}
// Devuelve {idx, puntos} de la mejor respuesta o {idx:-1}
function calificar(texto, respuestas){
  const entrada = fichas(texto);
  let mejor = { idx: -1, score: 0 };
  respuestas.forEach((r, i) => {
    let s = 0;
    variantes(r).forEach(f => { s = Math.max(s, puntaje(entrada, f)); });
    if(s > mejor.score) mejor = { idx: i, score: s };
  });
  return mejor;
}
// Parecido "suave" (para el botón de corregir): qué respuesta escondida se parece más.
function bigramas(s){ s = " " + limpiar(s) + " "; const out = []; for(let i = 0; i < s.length - 1; i++) out.push(s.slice(i, i + 2)); return out; }
function parecido(a, b){
  const A = bigramas(a), B = bigramas(b); if(!A.length || !B.length) return 0;
  const mapa = {}; B.forEach(x => mapa[x] = (mapa[x] || 0) + 1);
  let comun = 0; A.forEach(x => { if(mapa[x]){ comun++; mapa[x]--; } });
  return 2 * comun / (A.length + B.length);
}
function masParecida(texto, respuestas, permitidas){
  let mejor = -1, val = -1;
  respuestas.forEach((r, i) => {
    if(!permitidas(i)) return;
    const formas = [r.t].concat(String(r.a || "").split("|"));
    const v = Math.max.apply(null, formas.map(f => parecido(texto, f)));
    if(v > val){ val = v; mejor = i; }
  });
  return mejor;
}
window.Califica = { calificar, masParecida, limpiar };
})();
