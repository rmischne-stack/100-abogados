// =====================================================================
//  MOTOR DEL JUEGO (corre en la compu que se proyecta)
//  Reglas como en 100 Mexicanos Dijeron:
//   enfrentamiento con botón → jugar o pasar → turnos del equipo → 3 taches → robo
//   preguntas sencillas, dobles y triples → Dinero Rápido (meta 200)
// =====================================================================
(function(){
"use strict";
const J = window.JUEGO, C = window.Califica;
const $ = id => document.getElementById(id);

// ---------- ajustes ----------
const SEG_BOTON = 25, SEG_RESP = 35, SEG_DECIDIR = 15, SEG_ROBO = 45, SEG_FIN = 9, SEG_PRESENTAR = 4;
const DR_SEG = [60, 75], DR_META = 200;
const DURACIONES = [ { min: 15, n: 8 }, { min: 30, n: 16 }, { min: 45, n: 24 }, { min: 60, n: 32 } ];
const CLAVE = "mmi100_estado_v3", CLAVE_SALA = "mmi100_sala_v3", CLAVE_PIN = "mmi100_pin_v3";

const PREG = J.preguntas.map(q => ({ p: q.p, r: q.r.slice(0, 8).map(a => ({ t: String(a[0]), p: Number(a[1]) || 0, a: a[2] || "" })) }));
const DRP = (J.dineroRapido || []).map(q => ({ p: q.p, r: q.r.map(a => ({ t: String(a[0]), p: Number(a[1]) || 0, a: a[2] || "" })) }));

function lsGet(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
function lsSet(k, v){ try{ localStorage.setItem(k, v); }catch(e){} }
function barajar(a){ a = a.slice(); for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function ahora(){ return Date.now(); }

// ---------- estado ----------
function estadoNuevo(conservar){
  const base = {
    fase: "lobby",                       // lobby | juego | final | dinero | fin
    equipos: [{ nombre: J.equipos[0] || "Equipo 1", puntos: 0 }, { nombre: J.equipos[1] || "Equipo 2", puntos: 0 }],
    jugadores: {},                       // id → {nombre, equipo}
    orden: [[], []],
    ptr: [0, 0],
    duracion: 30,
    lista: [], ronda: 0, r: null,
    reloj: null, pausa: null,
    anuncio: null,
    dr: null,
    sorteado: false
  };
  if(conservar){
    base.jugadores = conservar.jugadores; base.orden = conservar.orden; base.sorteado = conservar.sorteado;
    base.equipos[0].nombre = conservar.equipos[0].nombre; base.equipos[1].nombre = conservar.equipos[1].nombre;
    base.duracion = conservar.duracion; base.lider = conservar.lider;
  }
  return base;
}
let S = estadoNuevo();
try{ const g = JSON.parse(lsGet(CLAVE) || "null"); if(g && g.equipos && g.jugadores) S = g; }catch(e){}
function guardar(){ lsSet(CLAVE, JSON.stringify(S)); }
let deshacer = null;   // copia del estado antes de calificar la última respuesta

function nPreguntas(){ const d = DURACIONES.find(x => x.min === S.duracion) || DURACIONES[1]; return d.n; }
function multDe(i, n){ if(i === n - 1) return 3; if(i >= n - 1 - Math.max(1, Math.round(n * 0.3))) return 2; return 1; }
function preguntaActual(){ return S.r ? PREG[S.r.q] : null; }
function pozo(){
  if(!S.r) return 0;
  const P = preguntaActual(); let s = 0;
  S.r.rev.forEach((v, i) => { if(v === 1) s += P.r[i].p; });
  return s * S.r.mult;
}
function nombreDe(id){ return (id && S.jugadores[id]) ? S.jugadores[id].nombre : ""; }
function equipoDe(id){ return (id && S.jugadores[id]) ? S.jugadores[id].equipo : null; }

// ---------- jugadores y sorteo ----------
function conectado(id){ return conectados.has(id); }
function sortear(){
  const ids = barajar(Object.keys(S.jugadores));
  S.orden = [[], []];
  ids.forEach((id, i) => { S.jugadores[id].equipo = i % 2; S.orden[i % 2].push(id); });
  S.ptr = [0, 0]; S.sorteado = true;
  S.lider = [S.orden[0][0] || null, S.orden[1][0] || null];
  anunciar("¡Sorteo listo! 🎲", S.orden[0].length + " vs " + S.orden[1].length + " jugadores", 3500);
}
function agregarJugador(id, nombre){
  nombre = String(nombre || "").trim().slice(0, 18) || "Jugador";
  if(S.jugadores[id]){ S.jugadores[id].nombre = nombre; return; }
  S.jugadores[id] = { nombre, equipo: null };
  if(S.sorteado){
    const t = S.orden[0].length <= S.orden[1].length ? 0 : 1;
    S.jugadores[id].equipo = t; S.orden[t].push(id);
    revisarLideres();
  }
}
// un líder por equipo (le sale en su cel para ponerle nombre al equipo)
function revisarLideres(){
  if(!S.lider) S.lider = [null, null];
  [0, 1].forEach(t => { if(!S.lider[t] || S.orden[t].indexOf(S.lider[t]) < 0) S.lider[t] = S.orden[t][0] || null; });
}
function quitarJugador(id){
  if(!S.jugadores[id]) return;
  const nombre = S.jugadores[id].nombre;
  delete S.jugadores[id];
  S.orden = S.orden.map(l => l.filter(x => x !== id));
  S.ptr = S.ptr.map((p, t) => S.orden[t].length ? p % S.orden[t].length : 0);
  if(S.sorteado) revisarLideres();
  // si estaba jugando en ese momento, pasa al siguiente
  if(S.fase === "juego" && S.r){
    if(S.r.cara && S.r.cara.jug.indexOf(id) >= 0 && ["presentar", "cara", "caraResp"].indexOf(S.r.etapa) >= 0){ quitarReloj(); nuevaPareja(); }
    else if(S.r.turno === id && S.r.etapa === "juego"){ quitarReloj(); siguienteTurno(); }
    else if(S.r.turno === id && S.r.etapa === "robo"){ S.r.turno = siguiente(1 - S.r.control); }
  }
  if(S.dr){ S.dr.jug = S.dr.jug.map(x => x === id ? (S.orden[S.dr.equipo].find(y => S.dr.jug.indexOf(y) < 0) || null) : x); }
  conexiones.forEach(c => { if(c.jugador === id && c.open) try{ c.send({ tipo: "fuera" }); }catch(e){} });
  anunciar("Salió " + nombre, "Puede volver a entrar escaneando el código", 2500);
}
// siguiente jugador del equipo (prefiere los que están conectados)
function siguiente(t){
  const l = S.orden[t]; if(!l.length) return null;
  for(let k = 0; k < l.length; k++){
    const i = (S.ptr[t] + k) % l.length;
    if(conectado(l[i])){ S.ptr[t] = (i + 1) % l.length; return l[i]; }
  }
  const id = l[S.ptr[t] % l.length]; S.ptr[t] = (S.ptr[t] + 1) % l.length; return id;
}

// ---------- reloj ----------
function poner(seg, accion){ S.reloj = { fin: ahora() + seg * 1000, accion, total: seg }; }
function quitarReloj(){ S.reloj = null; }
function restante(){ if(!S.reloj) return null; const base = S.pausa ? S.pausa : ahora(); return Math.max(0, S.reloj.fin - base); }
setInterval(() => {
  if(S.pausa || !S.reloj) { pintarReloj(); return; }
  if(ahora() >= S.reloj.fin){ const a = S.reloj.accion; S.reloj = null; if(VENCE[a]) { VENCE[a](); cambio(); } }
  pintarReloj();
}, 250);

// ---------- anuncios grandes en pantalla ----------
let timerAnuncio = null;
function anunciar(titulo, sub, ms, tipo){
  S.anuncio = { titulo, sub: sub || "", tipo: tipo || "", id: ahora() };
  clearTimeout(timerAnuncio);
  timerAnuncio = setTimeout(() => { S.anuncio = null; pintar(); enviarTodos(); }, ms || 3000);
}

// ---------- flujo de una pregunta ----------
function empezarJuego(){
  if(!S.sorteado && Object.keys(S.jugadores).length) sortear();
  const n = nPreguntas();
  // la de la posada va primero (es Navidad 🎄); las demás al azar
  const resto = barajar(PREG.map((_, i) => i).filter(i => i !== 0));
  S.lista = [0].concat(resto).slice(0, n);
  S.equipos.forEach(e => e.puntos = 0);
  S.ronda = 0; S.dr = null; S.fase = "juego";
  empezarRonda();
  sonido.campana();
}
function empezarRonda(){
  const q = S.lista[S.ronda];
  S.r = { q, mult: multDe(S.ronda, S.lista.length), rev: PREG[q].r.map(() => 0), taches: 0,
          etapa: "presentar", cara: null, control: null, turno: null, ganador: null, monto: 0, ultimo: null, intentos: 0 };
  nuevaPareja();
}
function nuevaPareja(){
  const a = siguiente(0), b = siguiente(1);
  S.r.cara = { jug: [a, b], buzz: null, turno: null, resp: [null, null] };
  S.r.etapa = "presentar"; S.r.turno = null;
  const na = a ? nombreDe(a) : S.equipos[0].nombre, nb = b ? nombreDe(b) : S.equipos[1].nombre;
  anunciar("¡Ahora van!", na + "  🆚  " + nb, SEG_PRESENTAR * 1000, "pareja");
  poner(SEG_PRESENTAR, "abrirBoton");
}
const VENCE = {
  abrirBoton(){ S.r.etapa = "cara"; poner(SEG_BOTON, "nadieBoton"); },
  nadieBoton(){
    S.r.intentos++;
    anunciar("Nadie tocó el botón ⏰", "Pasan los siguientes", 2500);
    nuevaPareja();
  },
  respCara(){ responderCara(S.r.cara.turno, "", true); },
  decidir(){ decidir(S.r.control, true); },
  respJuego(){ responderJuego("", true); },
  respRobo(){ responderRobo("", true); },
  avanzar(){ avanzar(); },
  drEmpieza(){ drEmpezarTurno(); },
  drFin(){ drTerminarTurno(); },
  drRevelar(){ drRevelarPaso(); },
  irDinero(){ empezarDinero(); }
};
function tocarBoton(t, id){
  if(S.fase !== "juego" || S.r.etapa !== "cara" || S.r.cara.buzz !== null) return;
  // solo los dos del enfrentamiento (o cualquiera si el equipo no tiene jugadores)
  if(t !== 0 && t !== 1) return;
  const permitido = S.r.cara.jug[t] === id || (!S.r.cara.jug[t] && (id === "teclado" || equipoDe(id) === t));
  if(!permitido) return;
  S.r.cara.buzz = t; S.r.cara.turno = t; S.r.etapa = "caraResp";
  sonido.boton();
  poner(SEG_RESP, "respCara");
}
function revelar(i, cuenta){ if(S.r.rev[i] === 0){ S.r.rev[i] = cuenta ? 1 : 2; sonido.ding(); return true; } return false; }
function decirQue(id, t, texto){ S.r.ultimo = { id, equipo: t, texto: texto || "", ok: null, idx: -1 }; }

function responderCara(t, texto, vencido){
  if(S.r.etapa !== "caraResp" || S.r.cara.turno !== t) return;
  quitarReloj(); guardarDeshacer();
  const P = preguntaActual();
  decirQue(S.r.cara.jug[t], t, texto);
  let m = vencido ? { idx: -1 } : C.calificar(texto, P.r);
  if(m.idx >= 0 && S.r.rev[m.idx] !== 0) m = { idx: -1 };   // ya estaba destapada
  S.r.cara.resp[t] = m.idx;
  S.r.ultimo.ok = m.idx >= 0; S.r.ultimo.idx = m.idx;
  const otro = 1 - t;
  if(m.idx >= 0){
    revelar(m.idx, true);
    if(m.idx === 0){ return ganaCara(t); }
    if(S.r.cara.resp[otro] === null){ S.r.cara.turno = otro; poner(SEG_RESP, "respCara"); return; }
    // ya contestaron los dos: gana la respuesta más alta
    const o = S.r.cara.resp[otro];
    return ganaCara(o >= 0 && o < m.idx ? otro : t);
  }
  sonido.tache(); flashTache(1);
  if(S.r.cara.resp[otro] === null){ S.r.cara.turno = otro; poner(SEG_RESP, "respCara"); return; }
  const o = S.r.cara.resp[otro];
  if(o >= 0) return ganaCara(otro);
  // ninguno atinó: pasan los siguientes
  S.r.intentos++; S.r.etapa = "ambosFallaron";
  const rid = idRonda();
  setTimeout(() => { if(S.r && S.r.etapa === "ambosFallaron" && idRonda() === rid){ anunciar("Ninguno atinó", "Pasan los siguientes", 2000); nuevaPareja(); cambio(); } }, 1800);
}
function ganaCara(t){
  S.r.control = t; S.r.etapa = "decidir"; S.r.cara.turno = null;
  anunciar("¡" + S.equipos[t].nombre + " gana el enfrentamiento!", "¿Juegan o pasan?", 2500);
  poner(SEG_DECIDIR, "decidir");
}
function idRonda(){ return S.r ? S.ronda + ":" + S.r.q : ""; }
function decidir(t, juegan){
  if(S.r.etapa !== "decidir") return;
  quitarReloj();
  if(!juegan) S.r.control = 1 - S.r.control;
  S.r.etapa = "juego"; S.r.taches = 0;
  anunciar(juegan ? "¡Juegan!" : "¡Pasan!", "Contesta " + S.equipos[S.r.control].nombre, 2200);
  siguienteTurno();
}
function siguienteTurno(){
  S.r.turno = siguiente(S.r.control);
  poner(SEG_RESP, "respJuego");
}
function todasDestapadas(){ return S.r.rev.every(v => v > 0); }
function responderJuego(texto, vencido, forzado){
  if(S.r.etapa !== "juego") return;
  const P = preguntaActual();
  let m = forzado !== undefined ? { idx: forzado } : (vencido ? { idx: -1 } : C.calificar(texto, P.r));
  if(m.idx >= 0 && S.r.rev[m.idx] !== 0 && forzado === undefined){
    // ya estaba: que diga otra (no cuenta como tache, el tiempo sigue)
    decirQue(S.r.turno, S.r.control, texto);
    S.r.ultimo.ok = null; S.r.ultimo.repetida = true;
    sonido.repetida(); return;
  }
  quitarReloj(); guardarDeshacer();
  decirQue(S.r.turno, S.r.control, texto);
  S.r.ultimo.ok = m.idx >= 0; S.r.ultimo.idx = m.idx;
  if(m.idx >= 0){
    revelar(m.idx, true);
    if(todasDestapadas()) return terminarRonda(S.r.control);
    return siguienteTurno();
  }
  S.r.taches++; sonido.tache(); flashTache(S.r.taches);
  if(S.r.taches >= 3){
    S.r.etapa = "robo"; S.r.turno = siguiente(1 - S.r.control);
    anunciar("¡ROBO! 🦹", S.equipos[1 - S.r.control].nombre + ": pónganse de acuerdo y contesta " + (nombreDe(S.r.turno) || "uno"), 3500, "robo");
    poner(SEG_ROBO, "respRobo");
    return;
  }
  siguienteTurno();
}
function responderRobo(texto, vencido, forzado){
  if(S.r.etapa !== "robo") return;
  quitarReloj(); guardarDeshacer();
  const P = preguntaActual(), ladron = 1 - S.r.control;
  decirQue(S.r.turno, ladron, texto);
  let m = forzado !== undefined ? { idx: forzado } : (vencido ? { idx: -1 } : C.calificar(texto, P.r));
  if(m.idx >= 0 && S.r.rev[m.idx] !== 0) m = { idx: -1 };
  S.r.ultimo.ok = m.idx >= 0; S.r.ultimo.idx = m.idx;
  if(m.idx >= 0){ revelar(m.idx, true); return terminarRonda(ladron, true); }
  sonido.tache(); flashTache(1);
  terminarRonda(S.r.control);
}
function terminarRonda(t, robado){
  const p = pozo();
  S.equipos[t].puntos += p; S.r.ganador = t; S.r.monto = p; S.r.etapa = "fin"; S.r.turno = null;
  sonido.premio();
  anunciar((robado ? "¡Robado! " : "") + "+" + p + " puntos", "para " + S.equipos[t].nombre, 3500, "premio");
  // destapar las que faltan, una por una
  let k = 0; const rid = idRonda();
  S.r.rev.forEach((v, i) => { if(v === 0){ k++; setTimeout(() => { if(S.r && idRonda() === rid && S.r.rev[i] === 0){ S.r.rev[i] = 2; sonido.ding(); cambio(); } }, 1800 + k * 900); } });
  poner(SEG_FIN + k, "avanzar");
}
function avanzar(){
  quitarReloj(); deshacer = null;
  if(S.fase === "juego"){
    if(S.ronda < S.lista.length - 1){ S.ronda++; empezarRonda(); return; }
    // ¿empate? pregunta extra de desempate
    if(S.equipos[0].puntos === S.equipos[1].puntos){
      const usadas = new Set(S.lista);
      const extra = PREG.map((_, i) => i).find(i => !usadas.has(i));
      if(extra !== undefined){ S.lista.push(extra); S.ronda++; anunciar("¡EMPATE!", "Pregunta de desempate", 3000); empezarRonda(); return; }
    }
    S.fase = "final"; S.r = null; sonido.final();
    poner(12, "irDinero");
    return;
  }
  if(S.fase === "final"){ empezarDinero(); return; }
}
function saltarPregunta(){
  if(S.fase !== "juego") return;
  quitarReloj();
  if(S.r && S.r.etapa !== "fin"){ S.r.rev = S.r.rev.map(v => v || 2); }
  avanzar();
}

// ---------- corregir la última calificación (la conductora no ve respuestas) ----------
function guardarDeshacer(){ deshacer = JSON.parse(JSON.stringify(S)); }
function corregir(siEra){
  if(!deshacer || !S.r || !S.r.ultimo) return;
  const u = S.r.ultimo;
  const texto = u.texto;
  const etapaAntes = deshacer.r && deshacer.r.etapa;
  if(!deshacer.r || ["juego", "robo"].indexOf(etapaAntes) < 0){ anunciar("Solo se puede corregir en los turnos", "", 2000); return; }
  if(u.repetida) return;
  if(siEra && u.ok) return;      // ya era buena
  if(!siEra && !u.ok) return;    // ya era mala
  S = deshacer; deshacer = null;
  const P = preguntaActual();
  if(siEra){
    const idx = C.masParecida(texto, P.r, i => S.r.rev[i] === 0);
    if(idx < 0) return;
    anunciar("¡Corregido! ✅", "Sí contaba", 1800);
    if(etapaAntes === "juego") responderJuego(texto, false, idx); else responderRobo(texto, false, idx);
  } else {
    anunciar("Corregido ❌", "Esa no contaba", 1800);
    if(etapaAntes === "juego") responderJuego(texto, false, -1); else responderRobo(texto, false, -1);
  }
}

// ---------- DINERO RÁPIDO ----------
function empezarDinero(){
  quitarReloj();
  const g = S.equipos[0].puntos >= S.equipos[1].puntos ? 0 : 1;
  const l = barajar(S.orden[g]);
  const a = l[0] || null, b = l[1] || l[0] || null;
  const preg = barajar(DRP.map((_, i) => i)).slice(0, 5);
  S.fase = "dinero"; S.r = null;
  S.dr = { equipo: g, jug: [a, b], preg, etapa: "intro1", i: 0, resp: [[], []], destapadas: [0, 0], total: 0 };
  anunciar("💰 ¡DINERO RÁPIDO! 💰", "Juegan " + (nombreDe(a) || "uno") + " y " + (nombreDe(b) || "otro") + " de " + S.equipos[g].nombre, 4000, "premio");
  sonido.campana();
}
function drEmpezarTurno(){
  const d = S.dr; if(!d) return;
  if(d.etapa === "intro1"){ d.etapa = "j1"; d.i = 0; poner(DR_SEG[0], "drFin"); }
  else if(d.etapa === "intro2"){ d.etapa = "j2"; d.i = 0; poner(DR_SEG[1], "drFin"); }
  sonido.boton();
}
function drResponder(id, texto, paso){
  const d = S.dr; if(!d || (d.etapa !== "j1" && d.etapa !== "j2")) return { ok: false };
  const k = d.etapa === "j1" ? 0 : 1;
  if(d.jug[k] && id !== d.jug[k] && id !== "teclado") return { ok: false };
  const q = DRP[d.preg[d.i]];
  let m = paso ? { idx: -1 } : C.calificar(texto, q.r);
  if(k === 1 && !paso && m.idx >= 0 && d.resp[0][d.i] && d.resp[0][d.i].idx === m.idx){
    sonido.repetida(); return { repetida: true };
  }
  d.resp[k][d.i] = { t: paso ? "(pasó)" : String(texto).slice(0, 30), idx: m.idx, p: m.idx >= 0 ? q.r[m.idx].p : 0 };
  d.i++;
  if(d.i >= 5) drTerminarTurno();
  return { ok: true };
}
function drTerminarTurno(){
  const d = S.dr; if(!d) return;
  quitarReloj();
  const k = d.etapa === "j1" ? 0 : 1;
  if(d.etapa !== "j1" && d.etapa !== "j2") return;
  for(let i = 0; i < 5; i++) if(!d.resp[k][i]) d.resp[k][i] = { t: "—", idx: -1, p: 0 };
  d.etapa = k === 0 ? "rev1" : "rev2"; d.destapadas[k] = 0;
  sonido.boton();
  poner(1.5, "drRevelar");
}
function drRevelarPaso(){
  const d = S.dr; const k = d.etapa === "rev1" ? 0 : 1;
  if(d.destapadas[k] < 5){
    const r = d.resp[k][d.destapadas[k]];
    d.destapadas[k]++;
    if(r.p > 0) sonido.ding(); else sonido.tache();
    poner(1.6, "drRevelar"); return;
  }
  d.total = d.resp[0].concat(d.resp[1]).reduce((s, r) => s + (r ? r.p : 0), 0);
  if(k === 0){ d.etapa = "intro2"; anunciar("¡Que regrese " + (nombreDe(d.jug[1]) || "el segundo jugador") + "!", "Llevan " + d.total + " puntos", 4000); }
  else {
    d.etapa = "resultado";
    if(d.total >= DR_META){ sonido.final(); anunciar("¡LO LOGRARON! 🎉", d.total + " puntos", 6000, "premio"); }
    else { sonido.tache(); anunciar("¡Casi! 😅", d.total + " de " + DR_META + " puntos", 5000); }
    poner(8, "irFin");
  }
}
VENCE.irFin = function(){ S.fase = "fin"; sonido.final(); };

// ---------- comandos (de la compu, de la conductora y de los jugadores) ----------
function comando(c, d, quien){
  d = d || {};
  const host = quien === "host" || quien === "pantalla";
  switch(c){
    // ---- conductora ----
    case "sortear": if(host && S.fase === "lobby") sortear(); break;
    case "duracion": if(host && DURACIONES.some(x => x.min === Number(d.min))) S.duracion = Number(d.min); break;
    case "nombreEquipo": if(host && (d.t === 0 || d.t === 1) && String(d.nombre || "").trim()) S.equipos[d.t].nombre = String(d.nombre).trim().slice(0, 22); break;
    case "empezar": if(host && S.fase === "lobby") empezarJuego(); break;
    case "pausa":
      if(!host) break;
      if(S.pausa){ if(S.reloj) S.reloj.fin += ahora() - S.pausa; S.pausa = null; }
      else S.pausa = ahora();
      break;
    case "saltar": if(host) saltarPregunta(); break;
    case "siEra": if(host) corregir(true); break;
    case "noEra": if(host) corregir(false); break;
    case "dinero": if(host && (S.fase === "juego" || S.fase === "final")) empezarDinero(); break;
    case "drEmpezar": if(host || (S.dr && ((S.dr.etapa === "intro1" && quien === S.dr.jug[0]) || (S.dr.etapa === "intro2" && quien === S.dr.jug[1])))) drEmpezarTurno(); break;
    case "terminar": if(host){ quitarReloj(); S.fase = "fin"; S.r = null; sonido.final(); } break;
    case "reiniciar": if(host){ quitarReloj(); S = estadoNuevo(S); deshacer = null; S.anuncio = null; anunciar("Juego reiniciado 🔄", "Los equipos se quedan igual", 2500); } break;
    case "borrarTodo": if(host){ quitarReloj(); S = estadoNuevo(); deshacer = null; S.equipos[0].nombre = J.equipos[0]; S.equipos[1].nombre = J.equipos[1]; } break;
    case "quitarJugador": if(host) quitarJugador(d.id); break;
    case "regresar": if(host) regresar(); break;
    case "nombreLider": {
      const t = S.lider ? S.lider.indexOf(quien) : -1;
      if(t >= 0 && String(d.nombre || "").trim()){ S.equipos[t].nombre = String(d.nombre).trim().slice(0, 22); anunciar("¡Nuevo nombre! 👑", S.equipos[t].nombre, 2500); }
      break;
    }
    case "cambiarEquipo":
      if(host && S.jugadores[d.id]){
        const j = S.jugadores[d.id], nuevo = j.equipo === 0 ? 1 : 0;
        S.orden = S.orden.map(l => l.filter(x => x !== d.id)); S.orden[nuevo].push(d.id); j.equipo = nuevo; S.sorteado = true; revisarLideres();
      }
      break;
    // ---- jugadores ----
    case "boton": tocarBoton(quien === "teclado" ? Number(d.t) : equipoDe(quien), quien); break;
    case "responder": {
      if(!S.r && S.fase === "dinero"){ return drResponder(quien, d.texto, d.paso); }
      if(!S.r) break;
      const t = equipoDe(quien);
      if(S.r.etapa === "caraResp" && (S.r.cara.jug[S.r.cara.turno] === quien || quien === "teclado" || (!S.r.cara.jug[S.r.cara.turno] && t === S.r.cara.turno))) responderCara(S.r.cara.turno, d.texto);
      else if(S.r.etapa === "juego" && (S.r.turno === quien || quien === "teclado" || (!S.r.turno && t === S.r.control))) responderJuego(d.texto);
      else if(S.r.etapa === "robo" && (S.r.turno === quien || quien === "teclado" || t === 1 - S.r.control)) responderRobo(d.texto);
      break;
    }
    case "jugamos": if(S.r && S.r.etapa === "decidir" && (quien === S.r.cara.jug[S.r.control] || host || quien === "teclado" || equipoDe(quien) === S.r.control)) decidir(S.r.control, d.si !== false); break;
  }
}
function cambio(){ guardar(); pintar(); enviarTodos(); }
// ---------- "Regresar un paso": guarda cómo estaba todo antes de cada acción ----------
const historial = [];
const SE_GUARDAN = ["boton", "responder", "jugamos", "saltar", "siEra", "noEra", "dinero", "drEmpezar", "terminar", "empezar", "sortear", "quitarJugador", "cambiarEquipo", "reiniciar"];
function regresar(){
  const h = historial.pop();
  if(!h){ anunciar("No hay nada que regresar", "", 1800); return; }
  S = h.s; deshacer = null; tableroDe = null;
  if(S.reloj && !S.pausa) S.reloj.fin += ahora() - h.t;
  anunciar("↩ Regresamos un paso", "", 1800);
}
function ejecutar(c, d, quien){
  if(SE_GUARDAN.indexOf(c) >= 0){ historial.push({ s: JSON.parse(JSON.stringify(S)), t: ahora() }); if(historial.length > 20) historial.shift(); }
  const res = comando(c, d, quien); cambio(); return res;
}

// ---------- lo que ven los celulares (sin respuestas escondidas) ----------
function publico(){
  const pub = {
    fase: S.fase, equipos: S.equipos, duracion: S.duracion, duraciones: DURACIONES, sorteado: S.sorteado,
    jugadores: Object.keys(S.jugadores).map(id => ({ id, nombre: S.jugadores[id].nombre, equipo: S.jugadores[id].equipo, on: conectado(id) })),
    pausa: !!S.pausa, restante: restante(), lider: S.lider || [null, null], anuncio: S.anuncio, ronda: S.ronda, total: S.lista.length
  };
  if(S.r){
    const P = preguntaActual();
    pub.r = { pregunta: P.p, n: P.r.length, mult: S.r.mult, taches: S.r.taches, etapa: S.r.etapa, pozo: pozo(),
      rev: S.r.rev.map((v, i) => v ? { t: P.r[i].t, p: P.r[i].p, v } : null),
      cara: S.r.cara ? { jug: S.r.cara.jug, buzz: S.r.cara.buzz, turno: S.r.cara.turno } : null,
      control: S.r.control, turno: S.r.turno, ganador: S.r.ganador, monto: S.r.monto,
      ultimo: S.r.ultimo ? { id: S.r.ultimo.id, texto: S.r.ultimo.texto, ok: S.r.ultimo.ok, repetida: !!S.r.ultimo.repetida } : null };
  }
  if(S.dr){
    const d = S.dr;
    pub.dr = { equipo: d.equipo, jug: d.jug, etapa: d.etapa, i: d.i, total: d.total, meta: DR_META,
      pregunta: (d.etapa === "j1" || d.etapa === "j2") && d.i < 5 ? DRP[d.preg[d.i]].p : null,
      preguntas: d.preg.map(i => DRP[i].p) };
  }
  return pub;
}

// =====================================================================
//  CONEXIÓN (PeerJS)
// =====================================================================
let peer = null, salaId = null;
const conexiones = new Set();
const conectados = new Set();
let PIN = lsGet(CLAVE_PIN);
if(!PIN){ PIN = String(Math.floor(100000 + Math.random() * 900000)); lsSet(CLAVE_PIN, PIN); }
function estadoConexion(txt){ $("conexion").textContent = txt; }
function salaNueva(){ const l = "abcdefghjkmnpqrstuvwxyz23456789"; let s = "mmi100-"; for(let i = 0; i < 8; i++) s += l[Math.floor(Math.random() * l.length)]; return s; }
function urlBase(){ return location.href.split("#")[0].split("?")[0].replace(/[^\/]*$/, ""); }
function urlJugar(){ return urlBase() + "jugar.html?sala=" + encodeURIComponent(salaId || ""); }
function urlConductora(){ return urlJugar() + "&pin=" + PIN; }
function qrSVG(t){ try{ const q = qrcode(0, "M"); q.addData(t); q.make(); return q.createSvgTag(6, 2); }catch(e){ return '<p style="color:#000;font-size:14px;word-break:break-all">' + t + '</p>'; } }
function pintarQRs(){
  if(!salaId) return;
  const j = qrSVG(urlJugar());
  document.querySelectorAll(".qr-jugar").forEach(el => el.innerHTML = j);
  $("qrConductora").innerHTML = qrSVG(urlConductora());
}
function iniciarPeer(intento){
  intento = intento || 0;
  if(location.protocol === "file:") estadoConexion("⚠️ Abre el juego desde el link de GitHub, no con doble clic.");
  if(typeof Peer === "undefined"){ estadoConexion("⚠️ Sin internet: no se pueden conectar los celulares."); return; }
  const sala = lsGet(CLAVE_SALA) || salaNueva();
  peer = new Peer(sala, { debug: 0 });
  peer.on("open", id => { salaId = id; lsSet(CLAVE_SALA, id); pintarQRs(); estadoConexion("📶 Conectado · sala lista"); });
  peer.on("connection", recibir);
  peer.on("disconnected", () => { if(peer.destroyed) return; estadoConexion("🔄 Reconectando…"); setTimeout(() => { try{ if(!peer.destroyed && peer.disconnected) peer.reconnect(); }catch(e){} }, 2000); });
  peer.on("error", err => {
    if(err.type === "unavailable-id"){
      try{ peer.destroy(); }catch(e){}
      if(intento < 3){ estadoConexion("⏳ Preparando sala…"); setTimeout(() => iniciarPeer(intento + 1), 4000); }
      else { try{ localStorage.removeItem(CLAVE_SALA); }catch(e){} iniciarPeer(0); }
    } else if(["network", "server-error", "socket-error", "socket-closed"].indexOf(err.type) >= 0){
      estadoConexion("⚠️ Problema de internet. Reintentando…");
    }
  });
}
function recibir(conn){
  conn.jugador = null; conn.host = false;
  conn.on("open", () => conexiones.add(conn));
  conn.on("data", d => {
    conexiones.add(conn);
    if(!d || typeof d !== "object") return;
    if(d.tipo === "hola"){
      conn.host = d.pin && String(d.pin) === PIN;
      if(d.id){ conn.jugador = String(d.id).slice(0, 40); conectados.add(conn.jugador); }
      if(d.nombre && conn.jugador && (S.fase === "lobby" || S.jugadores[conn.jugador] || true)) agregarJugador(conn.jugador, d.nombre);
      cambio(); return;
    }
    if(d.tipo === "cmd"){
      const quien = (conn.host && d.comoHost) ? "host" : conn.jugador;
      const res = ejecutar(String(d.cmd), d, quien);
      if(res && conn.open) try{ conn.send({ tipo: "res", res }); }catch(e){}
    }
  });
  const fuera = () => {
    conexiones.delete(conn);
    if(conn.jugador && ![...conexiones].some(c => c.jugador === conn.jugador && c.open)) conectados.delete(conn.jugador);
    pintar(); enviarTodos();
  };
  conn.on("close", fuera); conn.on("error", fuera);
}
function enviarTodos(){
  const pub = publico();
  conexiones.forEach(c => { if(c.open) try{ c.send({ tipo: "estado", s: pub, host: c.host, yo: c.jugador }); }catch(e){} });
}
setInterval(enviarTodos, 3000);   // por si alguien se perdió un mensaje

// =====================================================================
//  SONIDOS (sin archivos)
// =====================================================================
let actx = null;
function audio(){
  if(!actx){ try{ actx = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){ return null; } }
  if(actx.state === "suspended") actx.resume().then(revisarSonido).catch(() => {});
  return actx;
}
function revisarSonido(){ $("avisoSonido").classList.toggle("oculto", !!(actx && actx.state === "running")); }
document.addEventListener("pointerdown", () => { audio(); setTimeout(revisarSonido, 200); });
document.addEventListener("keydown", () => { audio(); setTimeout(revisarSonido, 200); });
function tono(f, ini, dur, tipo, vol){
  const c = audio(); if(!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = tipo || "sine"; o.frequency.value = f;
  const t = c.currentTime + ini;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
}
const sonido = {
  ding(){ tono(880, 0, .35, "sine", .35); tono(1320, .12, .55, "sine", .3); },
  tache(){ tono(98, 0, .8, "sawtooth", .35); tono(104, 0, .8, "square", .18); },
  boton(){ tono(660, 0, .15, "square", .22); tono(990, .15, .35, "square", .22); },
  repetida(){ tono(440, 0, .12, "square", .2); tono(440, .18, .12, "square", .2); },
  premio(){ [523, 659, 784, 1047].forEach((f, i) => tono(f, i * .1, .45, "triangle", .3)); },
  final(){ [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tono(f, i * .16, .3, "triangle", .3)); },
  campana(){ [1568, 1319, 1568, 2093].forEach((f, i) => tono(f, i * .09, .5, "sine", .18)); },
  tic(){ tono(1000, 0, .05, "square", .08); }
};

// =====================================================================
//  PANTALLA
// =====================================================================
function escalar(){ const s = Math.min(innerWidth / 1920, innerHeight / 1080); $("escenario").style.transform = "scale(" + s + ") translate(-50%,-50%)"; }
addEventListener("resize", escalar); escalar();
function esc(t){ return String(t == null ? "" : t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function ajustarTexto(el, max, min){
  let s = max; el.style.whiteSpace = "nowrap"; el.style.fontSize = s + "px";
  while(el.scrollWidth > el.clientWidth && s > min){ s -= 2; el.style.fontSize = s + "px"; }
  if(el.scrollWidth > el.clientWidth){ el.style.whiteSpace = "normal"; s = Math.max(min, Math.round(max * .66)); el.style.fontSize = s + "px";
    while(el.scrollHeight > el.clientHeight + 2 && s > 14){ s -= 2; el.style.fontSize = s + "px"; } }
}
function mostrar(id){ ["pantallaLobby", "pantallaJuego", "pantallaFinal", "pantallaDinero"].forEach(x => $(x).classList.toggle("oculto", x !== id)); }

let tableroDe = null, ultTache = 0;
function flashTache(n){
  const o = $("overlayTache");
  o.innerHTML = '<img src="img/strike-active.png" alt="">'.repeat(Math.max(1, Math.min(3, n)));
  o.classList.remove("oculto"); clearTimeout(ultTache); ultTache = setTimeout(() => o.classList.add("oculto"), 1400);
}
function pintarReloj(){
  const el = $("timer"), r = restante();
  const muestra = S.reloj && ["respCara", "respJuego", "respRobo", "nadieBoton", "decidir", "drFin"].indexOf(S.reloj.accion) >= 0;
  if(!muestra || r === null){ el.textContent = S.pausa ? "⏸" : ":--"; el.className = "timer inactivo"; }
  else { const s = Math.ceil(r / 1000); el.textContent = ":" + String(s).padStart(2, "0"); el.className = "timer" + (s <= 5 ? " urgente" : ""); }
  const dt = $("drTimer"); if(dt){ dt.textContent = (S.reloj && S.reloj.accion === "drFin" && r !== null) ? Math.ceil(r / 1000) + " s" : ""; }
  $("pausaAviso").classList.toggle("oculto", !S.pausa);
}

function pintar(){
  const f = S.fase;
  mostrar(f === "lobby" ? "pantallaLobby" : f === "juego" ? "pantallaJuego" : f === "dinero" ? "pantallaDinero" : "pantallaFinal");
  pintarAnuncio();
  if(f === "lobby") pintarLobby();
  if(f === "juego") pintarJuego();
  if(f === "dinero") pintarDinero();
  if(f === "final" || f === "fin") pintarFinal();
  pintarReloj();
}
let anuncioPintado = null;
function pintarAnuncio(){
  const a = S.anuncio, el = $("anuncio");
  if(!a){ el.classList.add("oculto"); anuncioPintado = null; return; }
  if(anuncioPintado === a.id) return;
  anuncioPintado = a.id;
  el.className = "anuncio " + (a.tipo || "");
  el.innerHTML = '<div class="anuncio-caja"><div class="a-tit"></div><div class="a-sub"></div></div>';
  el.querySelector(".a-tit").textContent = a.titulo; el.querySelector(".a-sub").textContent = a.sub;
}
function pintarLobby(){
  const ids = Object.keys(S.jugadores);
  $("cuantos").textContent = ids.length ? ids.length + (ids.length === 1 ? " persona conectada" : " personas conectadas") : "Todavía no entra nadie";
  const chip = id => '<span class="chip' + (conectado(id) ? "" : " off") + '" data-id="' + esc(id) + '" title="Clic para quitar">' + (S.lider && S.lider.indexOf(id) >= 0 ? "👑 " : "") + esc(S.jugadores[id].nombre) + "</span>";
  if(S.sorteado){
    $("listaJug").innerHTML = [0, 1].map(t => '<div class="col-eq e' + t + '"><h3>' + esc(S.equipos[t].nombre) + " (" + S.orden[t].length + ')</h3><div class="chips">' + S.orden[t].map(chip).join("") + "</div></div>").join("");
  } else {
    $("listaJug").innerHTML = '<div class="col-eq todos"><h3>Ya entraron:</h3><div class="chips">' + (ids.map(chip).join("") || '<span class="vacio">Escaneen el código 👈</span>') + "</div></div>";
  }
  document.querySelectorAll(".dur").forEach(b => b.classList.toggle("activo", Number(b.dataset.min) === S.duracion));
  const d = DURACIONES.find(x => x.min === S.duracion);
  $("durTxt").textContent = d.n + " preguntas (aprox. " + (d.min === 60 ? "1 hora" : d.min + " min") + ") + Dinero Rápido";
  [0, 1].forEach(t => { if(document.activeElement !== $("nom" + t)) $("nom" + t).value = S.equipos[t].nombre; });
  $("btnSortear").textContent = S.sorteado ? "🎲 Volver a sortear" : "🎲 Sortear equipos";
}
function construirTablero(){
  const P = preguntaActual(), tab = $("tablero"); tab.innerHTML = "";
  for(let i = 0; i < 8; i++){
    const a = P.r[i], c = document.createElement("div");
    c.className = "casilla" + (a ? "" : " vacia");
    c.innerHTML = '<div class="interior"><div class="cara frente"><div class="num">' + (a ? i + 1 : "") + "</div></div>" + (a ? '<div class="cara reverso"><div class="txt"></div><div class="pts"></div></div>' : "") + "</div>";
    tab.appendChild(c);
  }
  tableroDe = S.lista[S.ronda] + "-" + S.ronda;
}
function llenarCasillas(){
  const P = preguntaActual(), cas = $("tablero").children;
  for(let i = 0; i < P.r.length; i++){
    const v = S.r.rev[i], c = cas[i];
    const ya = c.classList.contains("revelada");
    if(v && !ya){
      const t = c.querySelector(".txt"); t.textContent = P.r[i].t; c.querySelector(".pts").textContent = P.r[i].p;
      c.classList.add("revelada");
      requestAnimationFrame(() => { t.style.height = "100%"; t.style.display = "block"; t.style.lineHeight = "86px"; ajustarTexto(t, 38, 20);
        if(t.style.whiteSpace === "normal"){ t.style.lineHeight = "1"; t.style.display = "flex"; t.style.alignItems = "center"; t.style.justifyContent = "center"; } });
    }
    c.classList.toggle("sin-puntos", v === 2);
  }
}
function pintarJuego(){
  const P = preguntaActual();
  if(tableroDe !== S.lista[S.ronda] + "-" + S.ronda) construirTablero();
  llenarCasillas();
  [0, 1].forEach(t => {
    const el = $("eq" + t), en = el.querySelector(".eq-nombre");
    en.textContent = S.equipos[t].nombre; ajustarTexto(en, 34, 18);
    const led = el.querySelector(".led"); led.textContent = S.equipos[t].puntos; led.style.fontSize = String(S.equipos[t].puntos).length > 3 ? "88px" : "118px";
    el.classList.toggle("activo", (S.r.etapa === "juego" && S.r.control === t) || (S.r.etapa === "robo" && t === 1 - S.r.control) || (S.r.etapa === "caraResp" && S.r.cara.turno === t));
    // quién juega de este equipo ahora
    let quien = "";
    if(["presentar", "cara", "caraResp"].indexOf(S.r.etapa) >= 0 && S.r.cara) quien = nombreDe(S.r.cara.jug[t]);
    else if(S.r.etapa === "juego" && S.r.control === t) quien = nombreDe(S.r.turno);
    else if(S.r.etapa === "robo" && S.r.control === 1 - t) quien = nombreDe(S.r.turno);
    $("quien" + t).textContent = quien ? "🎤 " + quien : (S.orden[t].length ? S.orden[t].length + " jugadores" : "");
    $("quien" + t).classList.toggle("habla", !!quien);
  });
  $("rondaInfo").textContent = "Pregunta " + (S.ronda + 1) + " de " + S.lista.length;
  const mi = $("multImg");
  if(S.r.mult === 2 || S.r.mult === 3){ mi.src = "img/x" + S.r.mult + ".png"; mi.classList.remove("oculto"); } else mi.classList.add("oculto");
  const mostrarPregunta = S.r.etapa !== "presentar";
  const pq = $("pregunta"); pq.textContent = mostrarPregunta ? P.p : "¿Listos? 👀";
  pq.style.height = "100px"; pq.style.width = "100%"; pq.style.display = "flex"; pq.style.alignItems = "center"; pq.style.justifyContent = "center"; ajustarTexto(pq, 50, 26);
  if(S.r.etapa === "fin"){ $("pozo").textContent = "+" + S.r.monto; $("pozoLabel").textContent = "para " + S.equipos[S.r.ganador].nombre; }
  else { $("pozo").textContent = pozo(); $("pozoLabel").textContent = S.r.mult > 1 ? "en juego · ×" + S.r.mult : "en juego"; }
  let h = ""; for(let i = 0; i < 3; i++) h += '<img src="img/strike-' + (i < S.r.taches ? "active" : "inactive") + '.png" alt="">';
  $("taches").innerHTML = h;
  // buzzer encima del equipo que tocó
  const bi = $("buzzerImg");
  if(S.r.cara && S.r.cara.buzz !== null && ["caraResp", "decidir"].indexOf(S.r.etapa) >= 0){
    const t = S.r.cara.buzz; bi.src = "img/buzzer-" + (t === 0 ? "red" : "blue") + ".png"; bi.className = "buzzer-equipo e" + t;
  } else bi.className = "buzzer-equipo oculto";
  // línea de estado
  $("estado").innerHTML = textoEstado();
  const est = $("estado"); est.className = "estado " + (S.r.ultimo && S.r.ultimo.ok === false && S.r.etapa !== "fin" ? "" : "");
}
function textoEstado(){
  const r = S.r, eq = t => esc(S.equipos[t].nombre), nom = id => esc(nombreDe(id) || "");
  let ult = "";
  if(r.ultimo && r.ultimo.texto !== undefined && ["caraResp", "juego", "robo", "decidir", "fin"].indexOf(r.etapa) >= 0){
    const quien = nom(r.ultimo.id) || eq(r.ultimo.equipo);
    if(r.ultimo.repetida) ult = '<span class="dijo">🔁 ' + quien + ': “' + esc(r.ultimo.texto) + '” ya salió. ¡Otra!</span>';
    else if(r.ultimo.texto) ult = '<span class="dijo ' + (r.ultimo.ok ? "bien" : "mal") + '">' + quien + ' dijo: “' + esc(r.ultimo.texto) + '” ' + (r.ultimo.ok ? "✅" : "❌") + "</span>";
    else if(r.ultimo.ok === false) ult = '<span class="dijo mal">' + quien + ": se acabó el tiempo ⏰</span>";
  }
  switch(r.etapa){
    case "presentar": return "Pasen al frente… 🎤";
    case "cara": return "🔔 ¡" + (nom(r.cara.jug[0]) || eq(0)) + " y " + (nom(r.cara.jug[1]) || eq(1)) + ", toquen el botón en su cel!";
    case "caraResp": return (ult ? ult + " · " : "") + "Contesta <b>" + (nom(r.cara.jug[r.cara.turno]) || eq(r.cara.turno)) + "</b> desde su cel ✍️";
    case "decidir": return (ult ? ult + " · " : "") + "<b>" + eq(r.control) + "</b>: ¿juegan o pasan?";
    case "juego": return (ult ? ult + " · " : "") + "Turno de <b>" + (nom(r.turno) || eq(r.control)) + "</b> ✍️";
    case "robo": return (ult ? ult + " · " : "") + "🦹 ROBO: <b>" + eq(1 - r.control) + "</b>, pónganse de acuerdo. Escribe <b>" + (nom(r.turno) || "uno") + "</b>";
    case "ambosFallaron": return (ult ? ult + " · " : "") + "Ninguno atinó… pasan los siguientes";
    case "fin": return (ult ? ult + " · " : "") + "Siguiente pregunta en un momento…";
  }
  return "";
}
function pintarDinero(){
  const d = S.dr;
  $("drEquipo").textContent = "Juega " + S.equipos[d.equipo].nombre;
  const n0 = nombreDe(d.jug[0]) || "Jugador 1", n1 = nombreDe(d.jug[1]) || "Jugador 2";
  $("drNom0").textContent = n0; $("drNom1").textContent = n1;
  let msg = "";
  if(d.etapa === "intro1") msg = "🙈 " + esc(n1) + ": aléjate y no veas la pantalla.<br>" + esc(n0) + ": cuando estés lista(o), toca <b>¡Empezar!</b> en tu cel.";
  else if(d.etapa === "j1" || d.etapa === "j2") msg = "✍️ " + esc(d.etapa === "j1" ? n0 : n1) + " está contestando: <b>" + esc(DRP[d.preg[Math.min(d.i, 4)]].p) + "</b>";
  else if(d.etapa === "rev1" || d.etapa === "rev2") msg = "Veamos qué dijeron 100 abogados…";
  else if(d.etapa === "intro2") msg = "Que regrese " + esc(n1) + " y toque <b>¡Empezar!</b> en su cel.";
  else if(d.etapa === "resultado") msg = d.total >= DR_META ? "🎉 ¡Ganaron el Dinero Rápido!" : "¡Estuvo cerca!";
  $("drMsg").innerHTML = msg;
  const filas = [];
  for(let i = 0; i < 5; i++){
    const celda = k => {
      const r = d.resp[k][i];
      const tapada = (k === 0 && (d.etapa === "intro2" || d.etapa === "j2")) || !r || (d.etapa === (k === 0 ? "rev1" : "rev2") && i >= d.destapadas[k]) || (k === 0 && d.etapa === "j1") || (k === 1 && (d.etapa === "j2"));
      if(tapada) return '<div class="dr-celda tapada"><span class="t"></span><span class="p"></span></div>';
      return '<div class="dr-celda"><span class="t">' + esc(r.t) + '</span><span class="p">' + r.p + "</span></div>";
    };
    filas.push('<div class="dr-fila">' + celda(0) + celda(1) + "</div>");
  }
  $("drTablero").innerHTML = filas.join("");
  const visibles = (k) => d.resp[k].slice(0, (d.etapa === (k === 0 ? "rev1" : "rev2")) ? d.destapadas[k] : 5);
  let tot = 0;
  if(["rev1", "intro2", "j2", "rev2", "resultado"].indexOf(d.etapa) >= 0) tot += visibles(0).reduce((s, r) => s + (r ? r.p : 0), 0);
  if(["rev2", "resultado"].indexOf(d.etapa) >= 0) tot += visibles(1).reduce((s, r) => s + (r ? r.p : 0), 0);
  $("drTotal").textContent = tot;
  $("drTotalCaja").classList.toggle("meta", tot >= DR_META);
}
function pintarFinal(){
  const [a, b] = S.equipos;
  const tg = $("textoGanador");
  tg.textContent = a.puntos === b.puntos ? "¡EMPATE! 🤝" : "¡GANAN " + (a.puntos > b.puntos ? a.nombre : b.nombre).toUpperCase() + "!";
  tg.style.height = "130px"; ajustarTexto(tg, 110, 50);
  const m = $("marcadorFinal");
  m.innerHTML = S.equipos.map(e => '<div class="equipo-final"><div class="eq-nombre">' + esc(e.nombre) + '</div><div class="eq-panel"><span class="led">' + e.puntos + "</span></div></div>").join("");
  m.querySelectorAll(".eq-nombre").forEach(x => ajustarTexto(x, 34, 18));
  const sub = $("finalSub");
  if(S.fase === "final") sub.textContent = "💰 En unos segundos: ¡Dinero Rápido!";
  else if(S.dr && S.dr.etapa === "resultado") sub.textContent = "Dinero Rápido: " + S.dr.total + " puntos " + (S.dr.total >= DR_META ? "🎉 ¡Lo lograron!" : "");
  else sub.textContent = "¡Gracias por jugar! 🎄";
  const pf = $("pantallaFinal");
  if(!pf.querySelector(".confeti")){
    const colores = ["#FFC000", "#F000B7", "#00D9FF", "#00C638", "#ffffff", "#0750ED", "#F72C58"];
    for(let i = 0; i < 110; i++){ const c = document.createElement("div"); c.className = "confeti"; c.style.left = Math.random() * 1920 + "px"; c.style.background = colores[i % colores.length]; c.style.animationDuration = (3 + Math.random() * 4) + "s"; c.style.animationDelay = (-Math.random() * 6) + "s"; pf.appendChild(c); }
  }
}

// ---------- botones de la compu ----------
function abrirModal(id){ $(id).classList.remove("oculto"); }
document.querySelectorAll("[data-cerrar]").forEach(b => b.addEventListener("click", () => b.closest(".modal").classList.add("oculto")));
document.querySelectorAll(".modal").forEach(m => m.addEventListener("click", e => { if(e.target === m) m.classList.add("oculto"); }));
function pantallaCompleta(){ try{ if(!document.fullscreenElement) document.documentElement.requestFullscreen(); else document.exitFullscreen(); }catch(e){} }
document.querySelectorAll("[data-host]").forEach(b => b.addEventListener("click", () => {
  if(b.dataset.confirmar && !confirm(b.dataset.confirmar)) return;
  const d = {}; if(b.dataset.min) d.min = Number(b.dataset.min);
  ejecutar(b.dataset.host, d, "pantalla");
  const m = b.closest(".modal"); if(m && !b.dataset.quedar) m.classList.add("oculto");
}));
[0, 1].forEach(t => $("nom" + t).addEventListener("change", e => ejecutar("nombreEquipo", { t, nombre: e.target.value }, "pantalla")));
$("btnConductora").addEventListener("click", () => abrirModal("modalConductora"));
$("btnMenu").addEventListener("click", () => abrirModal("modalMenu"));
$("btnMenu2").addEventListener("click", () => abrirModal("modalMenu"));
$("mPantalla").addEventListener("click", pantallaCompleta);
$("avisoSonido").addEventListener("click", () => { audio(); setTimeout(revisarSonido, 200); });
// respuesta escrita en la compu (por si a alguien no le sirve el cel): tecla Enter
$("formTeclado").addEventListener("submit", e => {
  e.preventDefault(); const v = $("inTeclado").value.trim(); $("inTeclado").value = "";
  $("modalTeclado").classList.add("oculto");
  if(!v) return;
  if(S.fase === "dinero"){ ejecutar("responder", { texto: v }, "teclado"); return; }
  ejecutar("responder", { texto: v }, "teclado");
});
document.addEventListener("keydown", e => {
  if(e.target.tagName === "INPUT") return;
  const k = e.key.toLowerCase();
  if(k === "escape"){ document.querySelectorAll(".modal").forEach(m => m.classList.add("oculto")); return; }
  if(k === "h" || k === "m"){ $("modalMenu").classList.toggle("oculto"); return; }
  if(k === "f"){ pantallaCompleta(); return; }
  if(k === "enter"){ abrirModal("modalTeclado"); setTimeout(() => $("inTeclado").focus(), 50); e.preventDefault(); return; }
  if(k === "a"){ ejecutar("boton", { t: 0 }, S.r && S.r.cara && S.r.cara.jug[0] ? S.r.cara.jug[0] : "teclado"); return; }
  if(k === "l"){ ejecutar("boton", { t: 1 }, S.r && S.r.cara && S.r.cara.jug[1] ? S.r.cara.jug[1] : "teclado"); return; }
  if(k === " "){ ejecutar("pausa", {}, "pantalla"); e.preventDefault(); return; }
});
// clic en un nombre del lobby = quitar a esa persona
$("listaJug").addEventListener("click", e => {
  const c = e.target.closest(".chip"); if(!c) return;
  const id = c.dataset.id; if(!S.jugadores[id]) return;
  if(confirm("¿Quitar a " + S.jugadores[id].nombre + " del juego? (Puede volver a entrar escaneando)")) ejecutar("quitarJugador", { id }, "pantalla");
});
// el botón por teclado necesita saber de qué equipo es "teclado"
const _equipoDe = equipoDe;

// ---------- arrancar ----------
S.anuncio = null;
if(S.r && S.r.etapa === "ambosFallaron") { S.r.etapa = "presentar"; poner(2, "abrirBoton"); }
if(S.reloj && !S.pausa && S.reloj.fin < ahora()) S.reloj.fin = ahora() + 3000;   // si se recargó la página
pintar(); iniciarPeer(0); setTimeout(revisarSonido, 800);
if(document.fonts && document.fonts.ready) document.fonts.ready.then(() => { tableroDe = null; pintar(); });
window.__mmi = { get S(){ return S; }, ejecutar, PIN: () => PIN };
void _equipoDe;
})();
