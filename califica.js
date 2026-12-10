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
  // misma raíz: "trapear" / "trapeando", "cantarle" / "cantando"
  if(L >= 6 && a.slice(0, 5) === b.slice(0, 5)) return true;
  if(L >= 5 && a.slice(0, 4) === b.slice(0, 4) && L - 4 <= 1) return true;   // "anoto" / "anotar"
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
// palabras demasiado comunes para decidir solas
const GENERICAS = new Set(["hacer", "tener", "poner", "tomar", "comer", "decir", "cosa", "gente", "todo", "todos", "nada", "otro", "otra", "mucho", "mucha", "bien", "cuando", "como", "donde", "porque", "para", "algo", "dar", "irse", "ir", "ver", "estar", "ser", "hay", "tiene", "hace"].map(raiz));
// Palabras que solo aparecen en UNA respuesta de esa pregunta también cuentan solas
// (así "unos chilaquiles" o "la letanía" pegan aunque no estén escritas exactas).
function palabrasUnicas(respuestas){
  const porResp = respuestas.map(r => { const set = new Set(); variantes(r).forEach(f => f.forEach(t => { if(t.length >= 4 && !GENERICAS.has(t)) set.add(t); })); return set; });
  return porResp.map((set, i) => [...set].filter(t => porResp.every((otro, j) => j === i || ![...otro].some(o => igual(o, t)))));
}
function calificar(texto, respuestas){
  const entrada = fichas(texto);
  const unicas = palabrasUnicas(respuestas);
  let mejor = { idx: -1, score: 0 };
  respuestas.forEach((r, i) => {
    let s = 0;
    variantes(r).forEach(f => { s = Math.max(s, puntaje(entrada, f)); });
    if(s === 0 && unicas[i].some(u => entrada.some(e => igual(e, u)))) s = 50;
    if(s > mejor.score || (s === mejor.score && s > 0 && respuestas[i].p > respuestas[mejor.idx].p)) mejor = { idx: i, score: s };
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
