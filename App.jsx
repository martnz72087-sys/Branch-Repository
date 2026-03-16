import { useState, useEffect, useRef, useCallback } from "react";

/* ═══════════════════════════════════════════════════════════
   VOICE ENGINE — Spanish primary, English as secondary hint
═══════════════════════════════════════════════════════════ */
let VOICES = [];
const loadV = () => { VOICES = window.speechSynthesis?.getVoices() || []; };
if (typeof window !== "undefined") {
  window.addEventListener("load", () => { loadV(); if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = loadV; });
}
function pickVoice(lang, gender) {
  const all = VOICES.length ? VOICES : (window.speechSynthesis?.getVoices() || []);
  const priority = lang === "es" ? ["es-MX","es-US","es-419","es-ES"] : ["en-US","en-GB","en-AU"];
  const fRx = /samantha|karen|moira|fiona|ava|nora|tessa|allison|victoria|zira|paulina|esperanza|angelica|elena|siri/i;
  const mRx = /daniel|alex|jorge|juan|carlos|diego|oliver|reed|fred|ralph|eddy/i;
  for (const loc of priority) {
    const pool = all.filter(v => v.lang.startsWith(loc.slice(0,5)) || v.lang === loc);
    const hit = pool.find(v => (gender === "female" ? fRx : mRx).test(v.name));
    if (hit) return hit;
    if (pool.length) return pool[0];
  }
  return all.find(v => v.lang.startsWith(lang.slice(0,2))) || null;
}
function sayIt(text, lang, gender, rate = 0.82) {
  if (!window.speechSynthesis) return Promise.resolve();
  window.speechSynthesis.cancel();
  return new Promise(res => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === "es" ? "es-MX" : "en-US"; u.rate = rate;
    const v = pickVoice(lang, gender); if (v) u.voice = v;
    u.onend = res; u.onerror = res;
    window.speechSynthesis.speak(u);
  });
}
const sayEs = (t, g) => sayIt(t, "es", g, 0.80);
const sayEn = (t, g) => sayIt(t, "en", g, 0.82);
async function sayWord(word, gender) {
  await sayEs(word.es, gender);
  await new Promise(r => setTimeout(r, 180));
  await sayEn(word.en, gender);
}

/* ═══════════════════════════════════════════════════════════
   THEME SONG
═══════════════════════════════════════════════════════════ */
class Song {
  constructor() { this.ctx=null; this.out=null; this.on=false; this.t=null; }
  _init() {
    if(this.ctx)return;
    this.ctx=new(window.AudioContext||window.webkitAudioContext)();
    this.out=this.ctx.createGain(); this.out.gain.value=0.20; this.out.connect(this.ctx.destination);
  }
  _tone(freq,start,dur,type="triangle",vol=0.38){
    const g=this.ctx.createGain(),o=this.ctx.createOscillator();
    g.connect(this.out); g.gain.setValueAtTime(0,this.ctx.currentTime+start);
    g.gain.linearRampToValueAtTime(vol,this.ctx.currentTime+start+0.01);
    g.gain.exponentialRampToValueAtTime(0.001,this.ctx.currentTime+start+dur);
    o.type=type; o.frequency.value=freq; o.connect(g);
    o.start(this.ctx.currentTime+start); o.stop(this.ctx.currentTime+start+dur+0.04);
  }
  _clap(t){
    const buf=this.ctx.createBuffer(1,this.ctx.sampleRate*0.08,this.ctx.sampleRate);
    const d=buf.getChannelData(0);
    for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/(this.ctx.sampleRate*0.014));
    const s=this.ctx.createBufferSource(),g=this.ctx.createGain();
    g.gain.value=0.13; s.buffer=buf; s.connect(g); g.connect(this.out); s.start(this.ctx.currentTime+t);
  }
  _bar(off){
    const b=60/116,e=b/2;
    [523,659,784,1047,880,784,659,523,587,784,880,1047,784,659,523,659].forEach((f,i)=>this._tone(f,off+i*e,e*.7,"triangle",.36));
    [131,131,147,131].forEach((f,i)=>this._tone(f,off+i*b,b*.5,"sine",.26));
    [1,3].forEach(i=>this._clap(off+i*b));
  }
  start(){
    if(this.on)return; this._init();
    if(this.ctx.state==="suspended")this.ctx.resume();
    this.on=true;
    const ms=(60/116)*4*1000;
    const loop=()=>{if(!this.on)return;this._bar(0.06);this.t=setTimeout(loop,ms-20);};
    loop();
  }
  stop(){
    this.on=false; clearTimeout(this.t);
    if(this.out){try{this.out.gain.linearRampToValueAtTime(0,this.ctx.currentTime+0.4);}catch(e){}}
    setTimeout(()=>{try{this.ctx?.close();}catch(e){}this.ctx=null;this.out=null;},500);
  }
}
const SONG = new Song();

/* ═══════════════════════════════════════════════════════════
   SOUND EFFECTS
═══════════════════════════════════════════════════════════ */
function sfx(type) {
  try {
    const ctx = new (window.AudioContext||window.webkitAudioContext)();
    const g = ctx.createGain(); g.connect(ctx.destination);
    const o = ctx.createOscillator(); o.connect(g);
    if (type==="correct") {
      g.gain.value=0.28; o.type="sine";
      o.frequency.setValueAtTime(523,ctx.currentTime);
      o.frequency.linearRampToValueAtTime(1047,ctx.currentTime+0.15);
      g.gain.linearRampToValueAtTime(0,ctx.currentTime+0.4);
      o.start(); o.stop(ctx.currentTime+0.4);
    } else if (type==="wrong") {
      g.gain.value=0.18; o.type="sawtooth";
      o.frequency.setValueAtTime(280,ctx.currentTime);
      o.frequency.linearRampToValueAtTime(180,ctx.currentTime+0.22);
      g.gain.linearRampToValueAtTime(0,ctx.currentTime+0.3);
      o.start(); o.stop(ctx.currentTime+0.3);
    } else if (type==="complete") {
      [0,.12,.24,.36].forEach((t,i)=>{
        const o2=ctx.createOscillator(),g2=ctx.createGain();
        o2.connect(g2); g2.connect(ctx.destination);
        g2.gain.setValueAtTime(0.22,ctx.currentTime+t);
        g2.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+t+0.3);
        o2.frequency.value=[523,659,784,1047][i]; o2.type="triangle";
        o2.start(ctx.currentTime+t); o2.stop(ctx.currentTime+t+0.35);
      });
    } else if (type==="jump") {
      g.gain.value=0.2; o.type="sine";
      o.frequency.setValueAtTime(400,ctx.currentTime);
      o.frequency.linearRampToValueAtTime(800,ctx.currentTime+0.12);
      g.gain.linearRampToValueAtTime(0,ctx.currentTime+0.25);
      o.start(); o.stop(ctx.currentTime+0.25);
    } else if (type==="coin") {
      g.gain.value=0.25; o.type="sine";
      o.frequency.setValueAtTime(800,ctx.currentTime);
      o.frequency.linearRampToValueAtTime(1200,ctx.currentTime+0.08);
      g.gain.linearRampToValueAtTime(0,ctx.currentTime+0.2);
      o.start(); o.stop(ctx.currentTime+0.2);
    }
    setTimeout(()=>ctx.close(),1000);
  } catch(e){}
}

/* ═══════════════════════════════════════════════════════════
   THEME & COLORS
═══════════════════════════════════════════════════════════ */
const C = {
  sky:"#87CEEB", grass:"#5DBE6E", grassD:"#3D9B4A",
  coral:"#FF6B6B", purple:"#9B59B6", pink:"#FF69B4",
  peach:"#FF8C42", teal:"#2EC4B6", navy:"#1E3A5F",
  sun:"#FFD700", white:"#FFFFFF", cream:"#FFFDF5",
  dark:"#2C3E50", shadow:"rgba(44,62,80,0.15)",
};

/* ═══════════════════════════════════════════════════════════
   DIFFICULTY CONFIG
═══════════════════════════════════════════════════════════ */
const DIFF_CONFIG = {
  easy:   { label:"Fácil",  emoji:"🌱", desc:"2–3 años", words:4,  rounds:6,  scorePass:0.6 },
  medium: { label:"Medio",  emoji:"🌿", desc:"4–5 años", words:6,  rounds:8,  scorePass:0.7 },
  hard:   { label:"Difícil",emoji:"🌳", desc:"6+ años",  words:12, rounds:12, scorePass:0.8 },
};
const diffForAge = age => age<=3?"easy":age<=5?"medium":"hard";

/* ═══════════════════════════════════════════════════════════
   LEVEL DATA
═══════════════════════════════════════════════════════════ */
const LEVELS = [
  { id:1,  name:"Animales",    es:"Animales",   emoji:"🐾", color:"#FF6B6B", grad:["#FF6B6B","#FF8E53"], bg:"#FFF0EE",
    img:"https://images.unsplash.com/photo-1474511320723-9a56873867b5?w=420&q=70",
    words:[
      {en:"Dog",   es:"Perro",  emoji:"🐶"},{en:"Cat",   es:"Gato",   emoji:"🐱"},
      {en:"Bird",  es:"Pájaro", emoji:"🐦"},{en:"Fish",  es:"Pez",    emoji:"🐟"},
      {en:"Rabbit",es:"Conejo", emoji:"🐰"},{en:"Horse", es:"Caballo", emoji:"🐴"},
      {en:"Duck",  es:"Pato",   emoji:"🦆"},{en:"Frog",  es:"Rana",   emoji:"🐸"},
      {en:"Cow",   es:"Vaca",   emoji:"🐮"},{en:"Pig",   es:"Cerdo",  emoji:"🐷"},
      {en:"Sheep", es:"Oveja",  emoji:"🐑"},{en:"Lion",  es:"León",   emoji:"🦁"},
    ]},
  { id:2,  name:"Colores",     es:"Colores",    emoji:"🎨", color:"#9B59B6", grad:["#9B59B6","#6C3483"], bg:"#F5EEFF",
    img:"https://images.unsplash.com/photo-1502252430442-aac78f397426?w=420&q=70",
    words:[{en:"Red",es:"Rojo",emoji:"🔴"},{en:"Blue",es:"Azul",emoji:"🔵"},{en:"Green",es:"Verde",emoji:"🟢"},{en:"Yellow",es:"Amarillo",emoji:"🟡"},{en:"Pink",es:"Rosa",emoji:"🩷"},{en:"Orange",es:"Naranja",emoji:"🟠"}]},
  { id:3,  name:"Números",     es:"Números",    emoji:"🔢", color:"#FF8C42", grad:["#FF8C42","#FF6B35"], bg:"#FFF4E6",
    img:"https://images.unsplash.com/photo-1509228468518-180dd4864904?w=420&q=70",
    words:[{en:"One",es:"Uno",emoji:"1️⃣"},{en:"Two",es:"Dos",emoji:"2️⃣"},{en:"Three",es:"Tres",emoji:"3️⃣"},{en:"Four",es:"Cuatro",emoji:"4️⃣"},{en:"Five",es:"Cinco",emoji:"5️⃣"},{en:"Six",es:"Seis",emoji:"6️⃣"}]},
  { id:4,  name:"Comida",      es:"Comida",     emoji:"🍎", color:"#5DBE6E", grad:["#5DBE6E","#27AE60"], bg:"#EDFFF4",
    img:"https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=420&q=70",
    words:[{en:"Apple",es:"Manzana",emoji:"🍎"},{en:"Banana",es:"Plátano",emoji:"🍌"},{en:"Milk",es:"Leche",emoji:"🥛"},{en:"Bread",es:"Pan",emoji:"🍞"},{en:"Egg",es:"Huevo",emoji:"🥚"},{en:"Rice",es:"Arroz",emoji:"🍚"}]},
  { id:5,  name:"Cuerpo",      es:"Cuerpo",     emoji:"💪", color:"#FF69B4", grad:["#FF69B4","#C0392B"], bg:"#FFF0F7",
    img:"https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=420&q=70",
    words:[{en:"Head",es:"Cabeza",emoji:"🤕"},{en:"Hand",es:"Mano",emoji:"✋"},{en:"Foot",es:"Pie",emoji:"🦶"},{en:"Eye",es:"Ojo",emoji:"👁️"},{en:"Nose",es:"Nariz",emoji:"👃"},{en:"Ear",es:"Oreja",emoji:"👂"}]},
  { id:6,  name:"Familia",     es:"Familia",    emoji:"👨‍👩‍👧", color:"#F39C12", grad:["#F39C12","#E67E22"], bg:"#FFFBEA",
    img:"https://images.unsplash.com/photo-1511895426328-dc8714191011?w=420&q=70",
    words:[{en:"Mom",es:"Mamá",emoji:"👩"},{en:"Dad",es:"Papá",emoji:"👨"},{en:"Baby",es:"Bebé",emoji:"👶"},{en:"Sister",es:"Hermana",emoji:"👧"},{en:"Brother",es:"Hermano",emoji:"👦"},{en:"Grandma",es:"Abuela",emoji:"👵"}]},
  { id:7,  name:"Tiempo",      es:"Tiempo",     emoji:"🌤️", color:"#4A90D9", grad:["#4A90D9","#1A5276"], bg:"#EFF9FF",
    img:"https://images.unsplash.com/photo-1516912481808-3406841bd33c?w=420&q=70",
    words:[{en:"Sun",es:"Sol",emoji:"☀️"},{en:"Rain",es:"Lluvia",emoji:"🌧️"},{en:"Snow",es:"Nieve",emoji:"❄️"},{en:"Wind",es:"Viento",emoji:"💨"},{en:"Cloud",es:"Nube",emoji:"☁️"},{en:"Rainbow",es:"Arcoíris",emoji:"🌈"}]},
  { id:8,  name:"Transporte",  es:"Transporte", emoji:"🚗", color:"#2980B9", grad:["#2980B9","#1E3A5F"], bg:"#EEF4FF",
    img:"https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=420&q=70",
    words:[{en:"Car",es:"Carro",emoji:"🚗"},{en:"Bus",es:"Autobús",emoji:"🚌"},{en:"Plane",es:"Avión",emoji:"✈️"},{en:"Boat",es:"Barco",emoji:"⛵"},{en:"Train",es:"Tren",emoji:"🚂"},{en:"Bike",es:"Bicicleta",emoji:"🚲"}]},
  { id:9,  name:"Ropa",        es:"Ropa",       emoji:"👕", color:"#E74C3C", grad:["#E74C3C","#922B21"], bg:"#FFF3EE",
    img:"https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=420&q=70",
    words:[{en:"Shirt",es:"Camisa",emoji:"👕"},{en:"Pants",es:"Pantalón",emoji:"👖"},{en:"Shoes",es:"Zapatos",emoji:"👟"},{en:"Hat",es:"Sombrero",emoji:"🎩"},{en:"Dress",es:"Vestido",emoji:"👗"},{en:"Socks",es:"Calcetines",emoji:"🧦"}]},
  { id:10, name:"Hogar",       es:"Hogar",      emoji:"🏠", color:"#2EC4B6", grad:["#2EC4B6","#1A7A74"], bg:"#EDFFFE",
    img:"https://images.unsplash.com/photo-1484154218962-a197022b5858?w=420&q=70",
    words:[{en:"Door",es:"Puerta",emoji:"🚪"},{en:"Bed",es:"Cama",emoji:"🛏️"},{en:"Table",es:"Mesa",emoji:"🪑"},{en:"Window",es:"Ventana",emoji:"🪟"},{en:"Kitchen",es:"Cocina",emoji:"🍳"},{en:"Bath",es:"Baño",emoji:"🛁"}]},
  { id:11, name:"Escuela",     es:"Escuela",    emoji:"✏️", color:"#8E44AD", grad:["#8E44AD","#6C3483"], bg:"#F3EEFF",
    img:"https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=420&q=70",
    words:[{en:"Book",es:"Libro",emoji:"📚"},{en:"Pen",es:"Pluma",emoji:"✏️"},{en:"Desk",es:"Escritorio",emoji:"🪑"},{en:"Teacher",es:"Maestro",emoji:"👩‍🏫"},{en:"Friend",es:"Amigo",emoji:"🤝"},{en:"Bag",es:"Mochila",emoji:"🎒"}]},
  { id:12, name:"Naturaleza",  es:"Naturaleza", emoji:"🌿", color:"#27AE60", grad:["#27AE60","#1E8449"], bg:"#EFFFEF",
    img:"https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=420&q=70",
    words:[{en:"Tree",es:"Árbol",emoji:"🌳"},{en:"Flower",es:"Flor",emoji:"🌸"},{en:"River",es:"Río",emoji:"🏞️"},{en:"Mountain",es:"Montaña",emoji:"⛰️"},{en:"Ocean",es:"Océano",emoji:"🌊"},{en:"Star",es:"Estrella",emoji:"⭐"}]},
];

const GAME_POOLS = [
  ["runner","bubble","video"], ["snap","runner","trace"], ["bubble","drag","video"],
  ["runner","snap","bubble"],  ["trace","runner","snap"], ["drag","video","runner"],
  ["snap","bubble","runner"],  ["runner","trace","drag"], ["video","snap","runner"],
  ["bubble","drag","video"],   ["trace","runner","snap"], ["runner","bubble","video"],
];

const shuffle = a => [...a].sort(()=>Math.random()-.5);
const rnd = n => Math.floor(Math.random()*n);

/* ═══════════════════════════════════════════════════════════
   ZAP — Animated SVG robot/alien mascot
   Chunky friendly robot with LED eyes, antenna, and
   expressive pixel-panel mouth. Named "Zap" (¡Zap!)
   Expressions: idle, happy, sad, talk, dance, jump, wow
═══════════════════════════════════════════════════════════ */
function Luna({ expr="idle", size=80, style={} }) {
  // reuse name "Luna" so no other code changes needed
  const bounce = ["happy","dance","wow"].includes(expr);
  const tilt   = expr==="talk" ? -6 : expr==="sad" ? 8 : expr==="dance" ? -12 : 0;
  const jumpY  = expr==="jump" ? -18 : 0;

  // Eye glow color per expression
  const eyeColor = expr==="sad"   ? "#6C8EBF" :
                   expr==="happy" || expr==="dance" || expr==="wow" ? "#00FF88" :
                   expr==="talk"  ? "#FFD700" : "#00CFFF";

  // Eye shape: round LEDs normally, X when sad, stars when wow
  const isSad  = expr==="sad";
  const isWow  = expr==="wow";
  const isHappy= ["happy","dance"].includes(expr);

  // Mouth pixel display
  const mouthPath = expr==="sad"    ? "M30,68 L35,72 L45,68 L55,72 L60,68" :
                    expr==="happy"||expr==="dance"||expr==="wow"
                                    ? "M30,66 L35,70 L45,74 L55,70 L60,66" :
                    expr==="talk"   ? "M32,68 L38,72 L45,70 L52,72 L58,68 L52,66 L45,64 L38,66 Z" :
                                      "M33,69 L45,69 L57,69";

  const bodyColor  = "#4FC3F7";
  const bodyDark   = "#0288D1";
  const metalLight = "#B3E5FC";
  const metalDark  = "#0277BD";
  const screenBg   = "#0D1B2A";

  return (
    <div style={{
      display:"inline-block",
      transition:"transform .35s cubic-bezier(.4,2,.6,1)",
      transform:`translateY(${jumpY}px) rotate(${tilt}deg)`,
      animation: bounce ? "zapBounce .55s ease-in-out infinite alternate" : "none",
      ...style
    }}>
      <svg width={size} height={size} viewBox="0 0 90 105" fill="none">

        {/* ── Antenna ── */}
        <line x1="45" y1="6" x2="45" y2="18" stroke={metalDark} strokeWidth="3" strokeLinecap="round"/>
        <circle cx="45" cy="5" r="5" fill={expr==="wow"||expr==="happy"||expr==="dance"?"#FFD700":"#FF5252"}
          style={{filter:`drop-shadow(0 0 ${isWow||isHappy?6:2}px ${isWow||isHappy?"#FFD700":"#FF5252"})`}}/>
        {/* Antenna wiggle arms when dancing */}
        {expr==="dance" && <>
          <line x1="45" y1="12" x2="36" y2="8" stroke={metalDark} strokeWidth="2" strokeLinecap="round"/>
          <circle cx="35" cy="7" r="3" fill="#FF69B4"/>
          <line x1="45" y1="12" x2="54" y2="8" stroke={metalDark} strokeWidth="2" strokeLinecap="round"/>
          <circle cx="55" cy="7" r="3" fill="#69F0AE"/>
        </>}

        {/* ── Head (rounded rectangle) ── */}
        <rect x="12" y="16" width="66" height="58" rx="14" ry="14"
          fill={bodyColor} stroke={bodyDark} strokeWidth="2.5"/>
        {/* Head highlight */}
        <rect x="16" y="19" width="28" height="10" rx="5"
          fill="rgba(255,255,255,.22)"/>

        {/* ── Screen face panel ── */}
        <rect x="18" y="22" width="54" height="44" rx="10"
          fill={screenBg} stroke="#00CFFF" strokeWidth="1.5"
          style={{filter:"drop-shadow(0 0 4px #00CFFF66)"}}/>

        {/* ── Eyes ── */}
        {isSad ? <>
          {/* X eyes when sad */}
          <line x1="27" y1="32" x2="37" y2="42" stroke={eyeColor} strokeWidth="3" strokeLinecap="round"/>
          <line x1="37" y1="32" x2="27" y2="42" stroke={eyeColor} strokeWidth="3" strokeLinecap="round"/>
          <line x1="53" y1="32" x2="63" y2="42" stroke={eyeColor} strokeWidth="3" strokeLinecap="round"/>
          <line x1="63" y1="32" x2="53" y2="42" stroke={eyeColor} strokeWidth="3" strokeLinecap="round"/>
        </> : isWow ? <>
          {/* Star eyes when wow */}
          <text x="24" y="44" fontSize="14" fill={eyeColor}
            style={{filter:`drop-shadow(0 0 4px ${eyeColor})`}}>★</text>
          <text x="50" y="44" fontSize="14" fill={eyeColor}
            style={{filter:`drop-shadow(0 0 4px ${eyeColor})`}}>★</text>
        </> : <>
          {/* Normal LED eyes */}
          <rect x="24" y="30" width="16" height="14" rx="4"
            fill={eyeColor} style={{filter:`drop-shadow(0 0 5px ${eyeColor})`}}/>
          <rect x="27" y="32" width="6" height="5" rx="2" fill="rgba(255,255,255,.6)"/>
          <rect x="50" y="30" width="16" height="14" rx="4"
            fill={eyeColor} style={{filter:`drop-shadow(0 0 5px ${eyeColor})`}}/>
          <rect x="53" y="32" width="6" height="5" rx="2" fill="rgba(255,255,255,.6)"/>
          {/* Happy: eyebrows up */}
          {isHappy && <>
            <line x1="24" y1="27" x2="40" y2="24" stroke={eyeColor} strokeWidth="2.5" strokeLinecap="round"/>
            <line x1="50" y1="24" x2="66" y2="27" stroke={eyeColor} strokeWidth="2.5" strokeLinecap="round"/>
          </>}
        </>}

        {/* ── Mouth LED strip ── */}
        <polyline points={mouthPath} stroke={
          expr==="sad"?"#6C8EBF":expr==="talk"?"#FFD700":expr==="wow"?"#00FF88":"#00CFFF"
        } strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none"
          style={{filter:`drop-shadow(0 0 3px ${expr==="sad"?"#6C8EBF":expr==="talk"?"#FFD700":"#00CFFF"})`}}/>

        {/* ── Cheek status lights ── */}
        <circle cx="19" cy="52" r="4"
          fill={expr==="happy"||expr==="dance"||expr==="wow"?"#FF69B4":"#333"}
          style={{filter:["happy","dance","wow"].includes(expr)?"drop-shadow(0 0 4px #FF69B4)":"none"}}/>
        <circle cx="71" cy="52" r="4"
          fill={expr==="happy"||expr==="dance"||expr==="wow"?"#FF69B4":"#333"}
          style={{filter:["happy","dance","wow"].includes(expr)?"drop-shadow(0 0 4px #FF69B4)":"none"}}/>

        {/* ── Neck ── */}
        <rect x="35" y="74" width="20" height="8" rx="4" fill={bodyDark}/>

        {/* ── Body ── */}
        <rect x="18" y="80" width="54" height="22" rx="10"
          fill={bodyColor} stroke={bodyDark} strokeWidth="2"/>
        {/* Chest panel */}
        <rect x="28" y="84" width="34" height="14" rx="6"
          fill={screenBg} stroke="#00CFFF" strokeWidth="1.2"
          style={{filter:"drop-shadow(0 0 3px #00CFFF44)"}}/>
        {/* Chest indicator lights */}
        {[36,45,54].map((x,i)=>(
          <circle key={i} cx={x} cy="91" r="3"
            fill={["#00FF88","#FFD700","#FF5252"][i]}
            style={{filter:`drop-shadow(0 0 ${bounce?4:2}px ${["#00FF88","#FFD700","#FF5252"][i]})`}}/>
        ))}

        {/* ── Arms ── */}
        <rect x="4"  y="82" width="14" height="10" rx="5"
          fill={bodyColor} stroke={bodyDark} strokeWidth="2"
          style={{transformOrigin:"14px 87px", transform:expr==="dance"?"rotate(-40deg)":expr==="talk"?"rotate(-20deg)":"rotate(0)"}}/>
        <rect x="72" y="82" width="14" height="10" rx="5"
          fill={bodyColor} stroke={bodyDark} strokeWidth="2"
          style={{transformOrigin:"72px 87px", transform:expr==="dance"?"rotate(40deg)":expr==="talk"?"rotate(20deg)":"rotate(0)"}}/>

        {/* ── Sparkles when wow / dance ── */}
        {(expr==="wow"||expr==="dance") && <>
          <text x="72" y="18" fontSize="12">✨</text>
          <text x="4"  y="22" fontSize="10">⭐</text>
          <text x="76" y="72" fontSize="10">💫</text>
        </>}
      </svg>
      <style>{`@keyframes zapBounce{from{transform:translateY(0)}to{transform:translateY(-9px)}}`}</style>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   SHARED UI
═══════════════════════════════════════════════════════════ */
function Confetti({ active }) {
  if (!active) return null;
  const icons = ["⭐","🌟","✨","🎉","🎊","🌈","💫","🎈","🍬","🦋"];
  return (
    <div style={{position:"fixed",inset:0,pointerEvents:"none",zIndex:9999,overflow:"hidden"}}>
      {[...Array(30)].map((_,i) => (
        <div key={i} style={{
          position:"absolute",left:`${rnd(100)}%`,top:"-60px",
          fontSize:`${16+rnd(20)}px`,
          animation:`cffall ${1.2+rnd(12)/10}s ease-in ${rnd(8)/10}s forwards`,
        }}>{icons[i%icons.length]}</div>
      ))}
      <style>{`@keyframes cffall{to{top:110vh;transform:rotate(720deg) scale(.5)}}`}</style>
    </div>
  );
}

function StarBar({ count=0, max=3 }) {
  return (
    <span>{[...Array(max)].map((_,i)=><span key={i} style={{fontSize:18,filter:i<count?"":"saturate(0) opacity(.3)"}}>⭐</span>)}</span>
  );
}

/* ═══════════════════════════════════════════════════════════
   GAME 1: RUNNER — platformer where Zap runs and jumps
   over emoji obstacles that match the spoken Spanish word
═══════════════════════════════════════════════════════════ */
function RunnerGame({ level, voice, diff, onDone }) {
  const words = level.words.slice(0, diff?.words||6);
  const queue = useRef(shuffle([...words])).current;
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState("learn"); // learn → run → result
  const [jumping, setJumping] = useState(false);
  const [obstacleX, setObstacleX] = useState(110);
  const [score, setScore] = useState(0);
  const [fb, setFb] = useState(null);
  const [lunaExpr, setLunaExpr] = useState("idle");
  const [coins, setCoins] = useState([]); // [{id,x,y}]
  const animRef = useRef(null);
  const obsRef = useRef(110);
  const word = queue[idx];

  // Learn phase: show word and speak it
  useEffect(() => {
    if (phase === "learn" && word) {
      setLunaExpr("talk");
      sayWord(word, voice);
      setTimeout(() => { setLunaExpr("idle"); setPhase("run"); }, 2400);
    }
  }, [idx, phase]);

  // Run phase: animate obstacle sliding in
  useEffect(() => {
    if (phase !== "run") return;
    setObstacleX(360); obsRef.current = 360;
    const speed = diff?.label==="Difícil" ? 2.2 : diff?.label==="Fácil" ? 1.4 : 1.8;
    const frame = () => {
      obsRef.current -= speed;
      setObstacleX(obsRef.current);
      if (obsRef.current < -60) {
        // Missed — didn't jump (or wrong word)
        setPhase("learn");
        const nr = idx + 1;
        if (nr >= queue.length) { sfx("complete"); onDone(score >= Math.ceil(queue.length*.8)?3:score>=Math.ceil(queue.length*.5)?2:1); }
        else setIdx(nr);
        return;
      }
      animRef.current = requestAnimationFrame(frame);
    };
    animRef.current = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animRef.current);
  }, [phase, idx]);

  function doJump() {
    if (jumping || phase !== "run") return;
    sfx("jump");
    setJumping(true);
    setLunaExpr("jump");
    // Spawn coins
    setCoins(c => [...c, { id: Date.now(), x: 60, y: rnd(3)*12 }]);
    sfx("coin");
    setScore(s => s + 1);
    setTimeout(() => { setJumping(false); setLunaExpr("happy"); setFb("¡Bravo! 🌟"); sfx("correct"); }, 300);
    setTimeout(() => { setFb(null); setLunaExpr("idle"); }, 1000);
  }

  // Touch/click anywhere to jump
  const handleTap = (e) => { e.preventDefault(); doJump(); };

  return (
    <div style={{minHeight:400, background:`linear-gradient(180deg,#87CEEB 0%,#B0E2FF 55%,#5DBE6E 55%,#3D9B4A 100%)`, borderRadius:24, overflow:"hidden", position:"relative", userSelect:"none"}}
      onClick={handleTap} onTouchStart={handleTap}>

      {/* Clouds */}
      {[12,45,72].map((l,i) => <div key={i} style={{position:"absolute",top:8+i*18,left:`${l}%`,fontSize:22+i*4,opacity:.7,pointerEvents:"none"}}>☁️</div>)}

      {/* Score + word reminder */}
      <div style={{position:"absolute",top:10,left:0,right:0,textAlign:"center",pointerEvents:"none"}}>
        <div style={{display:"inline-block",background:"rgba(0,0,0,.35)",borderRadius:20,padding:"4px 16px"}}>
          <span style={{fontFamily:"'Fredoka One',cursive",fontSize:16,color:"white"}}>
            ⭐ {score} &nbsp;·&nbsp; {idx+1}/{queue.length}
          </span>
        </div>
      </div>

      {/* Learn phase card */}
      {phase === "learn" && word && (
        <div style={{
          position:"absolute",inset:0,display:"flex",flexDirection:"column",
          alignItems:"center",justifyContent:"center",
          background:"rgba(0,0,0,.45)",backdropFilter:"blur(3px)",zIndex:10,
        }}>
          <div style={{background:"white",borderRadius:28,padding:"22px 32px",textAlign:"center",
            animation:"popIn .4s cubic-bezier(.4,2,.6,1)",boxShadow:"0 8px 32px rgba(0,0,0,.3)"}}>
            <div style={{fontSize:64,marginBottom:4}}>{word.emoji}</div>
            <div style={{fontFamily:"'Fredoka One',cursive",fontSize:32,color:C.dark}}>{word.es}</div>
            <div style={{fontFamily:"'Fredoka One',cursive",fontSize:14,color:"#aaa",marginTop:2}}>{word.en}</div>
          </div>
          <Luna expr="talk" size={70} style={{marginTop:12}}/>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:14,color:"white",marginTop:6,opacity:.85}}>
            ¡Prepárate para saltar!
          </div>
        </div>
      )}

      {/* Game scene */}
      {phase === "run" && (
        <>
          {/* Ground line */}
          <div style={{position:"absolute",bottom:48,left:0,right:0,height:3,background:"rgba(255,255,255,.3)",pointerEvents:"none"}}/>

          {/* Obstacle */}
          <div style={{
            position:"absolute",bottom:52,
            left:obsRef.current,
            fontSize:44,transition:"none",
            filter:"drop-shadow(0 4px 8px rgba(0,0,0,.3))",
            pointerEvents:"none",
          }}>{word?.emoji}</div>

          {/* Word label on obstacle */}
          <div style={{
            position:"absolute",bottom:92,
            left:obsRef.current-10,
            background:"rgba(0,0,0,.6)",borderRadius:10,padding:"2px 8px",
            fontFamily:"'Fredoka One',cursive",fontSize:12,color:"white",
            pointerEvents:"none",whiteSpace:"nowrap",
          }}>{word?.es}</div>

          {/* Coins */}
          {coins.map(coin => (
            <div key={coin.id} style={{
              position:"absolute",bottom:110+coin.y,left:coin.x,
              fontSize:18,animation:"coinFloat .8s ease-out forwards",
              pointerEvents:"none",
            }}>🪙</div>
          ))}

          {/* Luna */}
          <div style={{
            position:"absolute",bottom:jumping?95:50,left:40,
            transition:"bottom .3s cubic-bezier(.4,2.5,.6,1)",
          }}>
            <Luna expr={lunaExpr} size={68}/>
          </div>

          {/* Feedback */}
          {fb && <div style={{
            position:"absolute",top:"30%",left:0,right:0,textAlign:"center",
            fontFamily:"'Fredoka One',cursive",fontSize:26,color:"#FFD700",
            textShadow:"0 2px 8px rgba(0,0,0,.5)",
            animation:"popIn .3s cubic-bezier(.4,2,.6,1)",pointerEvents:"none",
          }}>{fb}</div>}

          {/* Tap hint */}
          <div style={{
            position:"absolute",bottom:8,left:0,right:0,textAlign:"center",
            fontFamily:"'Fredoka One',cursive",fontSize:13,color:"rgba(255,255,255,.7)",
            pointerEvents:"none",
          }}>¡Toca para saltar! / Tap to jump!</div>
        </>
      )}

      <style>{`
        @keyframes popIn{from{transform:scale(.5);opacity:0}to{transform:scale(1);opacity:1}}
        @keyframes coinFloat{0%{transform:translateY(0);opacity:1}100%{transform:translateY(-50px);opacity:0}}
      `}</style>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   GAME 2: BUBBLE POP — Zap floats among bubbles
═══════════════════════════════════════════════════════════ */
function BubbleGame({ level, voice, diff, onDone }) {
  const words = level.words.slice(0, diff?.words||6);
  const queue = useRef(shuffle([...words])).current;
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [popped, setPopped] = useState(null);
  const [wrong, setWrong] = useState(null);
  const [lunaExpr, setLunaExpr] = useState("idle");
  const [showIntro, setShowIntro] = useState(true);
  const bubbleColors = ["#FF6B6B","#4A90D9","#5DBE6E","#F39C12","#9B59B6","#FF69B4"];
  const target = queue[idx];

  // Distractor options
  const opts = useRef([]);
  function buildOpts(t) {
    const pool = words.filter(w => w.en !== t.en);
    opts.current = shuffle([t, ...shuffle(pool).slice(0, Math.min(3, pool.length))]);
  }

  useEffect(() => {
    if (target) { buildOpts(target); setShowIntro(true); setPopped(null); setWrong(null); }
    sayWord(target, voice);
    setLunaExpr("talk");
    setTimeout(() => { setLunaExpr("idle"); setShowIntro(false); }, 2000);
  }, [idx]);

  function pop(w) {
    if (popped || wrong) return;
    if (w.en === target.en) {
      sfx("correct"); setPopped(w.en); setScore(s=>s+1);
      setLunaExpr("wow");
      setTimeout(() => {
        setLunaExpr("idle");
        const nr = idx+1;
        if (nr >= queue.length) { sfx("complete"); onDone(score+1>=Math.ceil(queue.length*.85)?3:score+1>=Math.ceil(queue.length*.6)?2:1); }
        else setIdx(nr);
      }, 900);
    } else {
      sfx("wrong"); setWrong(w.en); setLunaExpr("sad");
      setTimeout(() => { setWrong(null); setLunaExpr("idle"); }, 700);
    }
  }

  return (
    <div style={{minHeight:400, background:`linear-gradient(180deg,#1a1a4e,#2d1b69,#0f3460)`, borderRadius:24, position:"relative", overflow:"hidden", padding:16}}>
      {/* Stars bg */}
      {[...Array(20)].map((_,i)=>(
        <div key={i} style={{position:"absolute",left:`${rnd(100)}%`,top:`${rnd(90)}%`,
          fontSize:`${6+rnd(8)}px`,opacity:.2+rnd(4)/10,
          animation:`twinkle ${2+rnd(20)/10}s ease-in-out infinite alternate`,pointerEvents:"none"}}>✦</div>
      ))}

      {/* Luna floating */}
      <div style={{display:"flex",justifyContent:"center",marginBottom:8,marginTop:4}}>
        <Luna expr={lunaExpr} size={72} style={{animation:"lunaFloat 3s ease-in-out infinite"}}/>
      </div>

      {/* Word bubble / intro */}
      {(showIntro || !target) ? (
        <div style={{textAlign:"center",marginBottom:12}}>
          <div style={{display:"inline-block",background:"rgba(255,255,255,.15)",backdropFilter:"blur(4px)",
            borderRadius:20,padding:"8px 20px",border:"2px solid rgba(255,255,255,.25)"}}>
            <div style={{fontSize:36}}>{target?.emoji}</div>
            <div style={{fontFamily:"'Fredoka One',cursive",fontSize:22,color:"white"}}>{target?.es}</div>
            <div style={{fontFamily:"'Fredoka One',cursive",fontSize:12,color:"rgba(255,255,255,.5)"}}>{target?.en}</div>
          </div>
        </div>
      ) : (
        <div style={{textAlign:"center",marginBottom:12}}>
          <button onClick={()=>sayWord(target,voice)} style={{
            background:"rgba(255,255,255,.15)",border:"2px solid rgba(255,255,255,.3)",
            borderRadius:20,padding:"6px 18px",fontFamily:"'Fredoka One',cursive",
            fontSize:16,color:"white",cursor:"pointer"}}>
            🔊 {target?.es}
            <span style={{fontSize:11,color:"rgba(255,255,255,.5)",marginLeft:6}}>{target?.en}</span>
          </button>
        </div>
      )}

      {/* Score */}
      <div style={{textAlign:"center",marginBottom:10}}>
        <span style={{fontFamily:"'Fredoka One',cursive",fontSize:12,color:"rgba(255,255,255,.5)"}}>
          {idx+1}/{queue.length} · ⭐ {score}
        </span>
      </div>

      {/* Bubbles */}
      <div style={{display:"flex",flexWrap:"wrap",gap:12,justifyContent:"center"}}>
        {opts.current.map((w,i) => {
          const isPopped = popped===w.en, isWrong = wrong===w.en;
          return (
            <button key={w.en} onClick={()=>pop(w)} style={{
              width:95,height:95,borderRadius:"50%",border:"none",cursor:"pointer",
              background: isPopped ? "linear-gradient(135deg,#FFD700,#FF8C00)" :
                isWrong  ? "linear-gradient(135deg,#FF4444,#CC0000)" :
                `radial-gradient(circle at 35% 30%, ${bubbleColors[i]}ee, ${bubbleColors[i]}88)`,
              boxShadow: isPopped ? "0 0 22px #FFD70088" :
                isWrong ? "0 0 14px #FF444488" :
                `0 6px 20px ${bubbleColors[i]}55,inset 0 -4px 8px rgba(0,0,0,.2),inset 0 6px 10px rgba(255,255,255,.35)`,
              transform: isPopped?"scale(1.4)":isWrong?"scale(.85)":"scale(1)",
              transition:"all .25s cubic-bezier(.4,2,.6,1)",
              display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",
            }}>
              <span style={{fontSize:30}}>{w.emoji}</span>
              <span style={{fontFamily:"'Fredoka One',cursive",fontSize:11,color:"white",
                textShadow:"0 1px 3px rgba(0,0,0,.5)",marginTop:2}}>{w.es}</span>
            </button>
          );
        })}
      </div>

      <style>{`
        @keyframes lunaFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
        @keyframes twinkle{from{opacity:.1}to{opacity:.7}}
      `}</style>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   GAME 3: SNAP — fast-tap Spanish word cards
═══════════════════════════════════════════════════════════ */
function SnapGame({ level, voice, diff, onDone }) {
  const words = level.words.slice(0, diff?.words||6);
  const qArr = useRef(shuffle([...words]).map(w=>({word:w,lang:"es"}))).current;
  const qTotal = qArr.length;
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [target, setTarget] = useState(null);
  const [choices, setChoices] = useState([]);
  const [answered, setAnswered] = useState(null);
  const [lunaExpr, setLunaExpr] = useState("idle");

  function next(r) {
    const { word: t } = qArr[r];
    const pool = words.filter(w=>w.en!==t.en);
    setTarget(t); setAnswered(null);
    setChoices(shuffle([t, ...shuffle(pool).slice(0,3)]));
    setTimeout(() => sayEs(t.es, voice), 300);
  }
  useEffect(()=>{ next(0); },[]);

  function pick(w) {
    if (answered) return;
    const ok = w.en === target.en;
    setAnswered(w.en); sfx(ok?"correct":"wrong");
    setLunaExpr(ok?"wow":"sad");
    if (ok) setScore(s=>s+1);
    setTimeout(()=>{
      setLunaExpr("idle");
      const nr=round+1;
      if(nr>=qTotal) onDone(score+(ok?1:0)>=Math.ceil(qTotal*.85)?3:score+(ok?1:0)>=Math.ceil(qTotal*.6)?2:1);
      else { setRound(nr); next(nr); }
    },900);
  }

  return (
    <div style={{minHeight:400, background:`linear-gradient(180deg,${level.grad[0]}22,white)`, padding:16}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
        <Luna expr={lunaExpr} size={60}/>
        <div style={{textAlign:"center",flex:1}}>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:12,color:"#aaa"}}>{round+1}/{qTotal} · ⭐ {score}</div>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:13,color:level.color,marginTop:2}}>🇲🇽 ¡Escucha en Español!</div>
        </div>
        <div style={{width:60}}/>
      </div>

      {/* Big card */}
      {target && (
        <div onClick={()=>sayEs(target.es,voice)} style={{
          width:160,height:160,margin:"0 auto 18px",
          background:`radial-gradient(circle at 40% 35%,${level.color}cc,${level.color}ff)`,
          borderRadius:32,display:"flex",flexDirection:"column",
          alignItems:"center",justifyContent:"center",
          boxShadow:`0 8px 28px ${level.color}55,inset 0 3px 8px rgba(255,255,255,.3)`,
          cursor:"pointer",animation:"cardBounce .5s ease",
        }}>
          <div style={{fontSize:64}}>{target.emoji}</div>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:13,color:"white",
            background:"rgba(0,0,0,.2)",borderRadius:10,padding:"2px 10px",marginTop:4}}>
            🔊 {target.es}
          </div>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:11,color:"rgba(255,255,255,.6)",marginTop:2}}>
            {target.en}
          </div>
        </div>
      )}

      {/* Choices */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,maxWidth:300,margin:"0 auto"}}>
        {choices.map(w => {
          const ok=w.en===target?.en, isAns=answered===w.en;
          return (
            <button key={w.en} onClick={()=>pick(w)} style={{
              padding:"14px 8px",borderRadius:20,
              background:isAns?(ok?"#D4EDDA":"#FFD6D6"):C.white,
              border:`3px solid ${isAns?(ok?"#27AE60":"#E74C3C"):"#e8e8e8"}`,
              boxShadow:isAns&&ok?"0 0 16px #27AE6055":"0 3px 10px rgba(0,0,0,.07)",
              fontFamily:"'Fredoka One',cursive",fontSize:14,cursor:answered?"default":"pointer",
              transform:isAns&&ok?"scale(1.05)":"scale(1)",transition:"all .2s",
            }}>
              <div style={{fontSize:26}}>{w.emoji}</div>
              <div style={{fontWeight:700,color:C.dark}}>{w.es}</div>
              <div style={{fontSize:10,color:"#bbb"}}>{w.en}</div>
            </button>
          );
        })}
      </div>
      <style>{`@keyframes cardBounce{0%{transform:scale(.8)rotate(-5deg)}60%{transform:scale(1.05)}100%{transform:scale(1)}}`}</style>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   GAME 4: DRAG & DROP
═══════════════════════════════════════════════════════════ */
function DragGame({ level, voice, diff, onDone }) {
  const words = level.words.slice(0, Math.min(diff?.words||6, 4));
  const [placed, setPlaced] = useState({});
  const [dragging, setDragging] = useState(null);
  const [wrongDrop, setWrongDrop] = useState(null);
  const [touchEmoji, setTouchEmoji] = useState(null);
  const [touchPos, setTouchPos] = useState({x:0,y:0});
  const [lunaExpr, setLunaExpr] = useState("idle");
  const emojis = useRef(shuffle(words.map(w=>w.emoji))).current;
  const zoneRefs = useRef({});

  useEffect(()=>{ sayEs("¡Arrastra cada foto a su palabra!",voice); },[]);

  function drop(word) {
    const drag = dragging||touchEmoji; if(!drag)return;
    if(word.emoji===drag){
      sfx("correct"); setLunaExpr("wow");
      sayEs(word.es, voice);
      const np={...placed,[word.en]:drag}; setPlaced(np);
      setTimeout(()=>setLunaExpr("idle"),800);
      if(Object.keys(np).length===words.length) setTimeout(()=>{sfx("complete");onDone(3);},600);
    } else { sfx("wrong"); setWrongDrop(word.en); setLunaExpr("sad"); setTimeout(()=>{setWrongDrop(null);setLunaExpr("idle");},600); }
    setDragging(null);
  }

  return (
    <div style={{padding:"14px 12px",background:`linear-gradient(180deg,${level.grad[0]}11,white)`,minHeight:400}}>
      <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
        <Luna expr={lunaExpr} size={56}/>
        <div>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:16,color:C.dark}}>¡Arrastra cada foto!</div>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:12,color:"#aaa"}}>Drag each picture to its word</div>
        </div>
      </div>

      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:18}}>
        {words.map(w=>(
          <div key={w.en} ref={el=>zoneRefs.current[w.en]=el}
            onDragOver={e=>e.preventDefault()} onDrop={()=>drop(w)}
            style={{minHeight:80,borderRadius:20,
              border:`3px dashed ${placed[w.en]?"#27AE60":wrongDrop===w.en?"#E74C3C":level.color}`,
              background:placed[w.en]?"linear-gradient(135deg,#D4EDDA,#A8D8B0)":wrongDrop===w.en?"#FFD6D6":level.bg||"#f5f5f5",
              display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",
              padding:8,transition:"all .2s",boxShadow:placed[w.en]?"0 4px 12px #27AE6033":"none",
            }}>
            {placed[w.en]
              ?<span style={{fontSize:38,animation:"popIn .3s cubic-bezier(.4,2,.6,1)"}}>{placed[w.en]}</span>
              :<span style={{fontSize:26,opacity:.3}}>❓</span>}
            <button onClick={()=>sayEs(w.es,voice)}
              style={{fontFamily:"'Fredoka One',cursive",fontSize:14,fontWeight:700,background:"none",border:"none",cursor:"pointer",color:C.dark,marginTop:4,textAlign:"center"}}>
              {w.es}
              <span style={{fontSize:10,color:"#aaa",marginLeft:4}}>{w.en}</span> 🔊
            </button>
          </div>
        ))}
      </div>

      <div style={{display:"flex",gap:14,justifyContent:"center",flexWrap:"wrap"}}>
        {emojis.map(e=>{
          const isPlaced=Object.values(placed).includes(e);
          return(
            <div key={e} draggable={!isPlaced} onDragStart={()=>setDragging(e)}
              onTouchStart={ev=>{if(isPlaced)return;ev.preventDefault();setTouchEmoji(e);setTouchPos({x:ev.touches[0].clientX,y:ev.touches[0].clientY});}}
              onTouchMove={ev=>{ev.preventDefault();setTouchPos({x:ev.touches[0].clientX,y:ev.touches[0].clientY});}}
              onTouchEnd={ev=>{
                ev.preventDefault();if(!touchEmoji)return;
                for(const[en,ref]of Object.entries(zoneRefs.current)){
                  if(!ref)continue;const r=ref.getBoundingClientRect();
                  if(touchPos.x>=r.left&&touchPos.x<=r.right&&touchPos.y>=r.top&&touchPos.y<=r.bottom){
                    const w=words.find(w=>w.en===en);if(w)drop(w);break;
                  }
                }
                setTouchEmoji(null);
              }}
              style={{fontSize:46,cursor:isPlaced?"default":"grab",touchAction:"none",
                opacity:isPlaced?.15:touchEmoji===e?.5:1,
                filter:`drop-shadow(0 4px 10px ${level.color}44)`,transition:"opacity .2s"}}>
              {e}
            </div>
          );
        })}
      </div>
      {touchEmoji&&<div style={{position:"fixed",left:touchPos.x-28,top:touchPos.y-28,fontSize:54,pointerEvents:"none",zIndex:9999,filter:`drop-shadow(0 6px 14px ${level.color}66)`}}>{touchEmoji}</div>}
      <style>{`@keyframes popIn{from{transform:scale(0)rotate(-20deg)}to{transform:scale(1)}}`}</style>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   GAME 5: TRACE
═══════════════════════════════════════════════════════════ */
function TraceGame({ level, voice, diff, onDone }) {
  const words = level.words.slice(0,diff?.words||6);
  const [wIdx,setWIdx]=useState(0);
  const [drawn,setDrawn]=useState(false);
  const [score,setScore]=useState(0);
  const [showCheck,setShowCheck]=useState(false);
  const [lunaExpr,setLunaExpr]=useState("idle");
  const canvasRef=useRef();
  const drawing=useRef(false);
  const word=words[wIdx];

  useEffect(()=>{
    clearCanvas();setDrawn(false);setShowCheck(false);setLunaExpr("talk");
    sayEs(`¡Traza la letra! ${word.es}`,voice);
    setTimeout(()=>setLunaExpr("idle"),1800);
  },[wIdx]);

  function clearCanvas(){
    const c=canvasRef.current;if(!c)return;
    const ctx=c.getContext("2d");ctx.clearRect(0,0,c.width,c.height);
    ctx.font="bold 148px 'Fredoka One',cursive";ctx.fillStyle="rgba(0,0,0,0.06)";
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText(word.es[0].toUpperCase(),100,106);
    ctx.setLineDash([4,4]);ctx.strokeStyle=`${level.color}44`;ctx.lineWidth=2;
    ctx.strokeRect(8,8,184,184);ctx.setLineDash([]);
  }
  const getPos=(e,c)=>{const r=c.getBoundingClientRect(),src=e.touches?e.touches[0]:e;return{x:(src.clientX-r.left)*(c.width/r.width),y:(src.clientY-r.top)*(c.height/r.height)};};
  function startDraw(e){e.preventDefault();drawing.current=true;const p=getPos(e,canvasRef.current);const ctx=canvasRef.current.getContext("2d");ctx.beginPath();ctx.moveTo(p.x,p.y);}
  function doDraw(e){e.preventDefault();if(!drawing.current)return;const p=getPos(e,canvasRef.current);const ctx=canvasRef.current.getContext("2d");ctx.lineWidth=9;ctx.lineCap="round";ctx.lineJoin="round";ctx.strokeStyle=level.color;ctx.lineTo(p.x,p.y);ctx.stroke();setDrawn(true);}
  function endDraw(){drawing.current=false;if(drawn){setShowCheck(true);sfx("correct");setLunaExpr("happy");}}

  function handleNext(){
    const ns=score+1;setScore(ns);setLunaExpr("wow");
    sayEs(`¡Excelente! ${word.es}`,voice);
    setTimeout(()=>setLunaExpr("idle"),1000);
    if(wIdx+1>=words.length){sfx("complete");onDone(ns>=Math.ceil(words.length*.85)?3:2);}else setWIdx(i=>i+1);
  }

  return(
    <div style={{padding:"14px 12px",textAlign:"center",background:`linear-gradient(180deg,${level.grad[0]}11,white)`,minHeight:400}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:12,marginBottom:10}}>
        <Luna expr={lunaExpr} size={60}/>
        <div>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:18,color:C.dark}}>¡Traza la letra!</div>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:12,color:"#aaa"}}>Trace the letter</div>
        </div>
      </div>
      <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:10,marginBottom:12}}>
        <span style={{fontSize:40}}>{word.emoji}</span>
        <button onClick={()=>sayEs(word.es,voice)}
          style={{fontFamily:"'Fredoka One',cursive",fontSize:22,fontWeight:700,color:C.dark,background:"none",border:"none",cursor:"pointer"}}>
          {word.es} 🔊
          <div style={{fontSize:11,color:"#aaa"}}>{word.en}</div>
        </button>
      </div>
      <div style={{position:"relative",margin:"0 auto",width:200,height:200}}>
        <canvas ref={canvasRef} width={200} height={200}
          onMouseDown={startDraw} onMouseMove={doDraw} onMouseUp={endDraw} onMouseLeave={endDraw}
          onTouchStart={startDraw} onTouchMove={doDraw} onTouchEnd={endDraw}
          style={{borderRadius:24,touchAction:"none",cursor:"crosshair",
            background:`radial-gradient(circle at 40%35%,white,${level.bg||"#f9f9f9"})`,
            boxShadow:`0 6px 22px ${level.color}44`,border:`3px solid ${level.color}66`}}/>
        {showCheck&&<div style={{position:"absolute",top:-10,right:-10,fontSize:32,animation:"popIn .3s cubic-bezier(.4,2,.6,1)"}}>✅</div>}
      </div>
      <p style={{fontFamily:"'Fredoka One',cursive",fontSize:11,color:"#ccc",marginTop:6}}>{wIdx+1}/{words.length}</p>
      <div style={{display:"flex",gap:12,justifyContent:"center",marginTop:10}}>
        <button onClick={clearCanvas} style={{padding:"10px 20px",borderRadius:20,background:"#f5f5f5",border:"2px solid #ddd",fontFamily:"'Fredoka One',cursive",fontSize:14,cursor:"pointer"}}>🗑 Borrar</button>
        {drawn&&<button onClick={handleNext} style={{padding:"10px 22px",borderRadius:20,background:`linear-gradient(135deg,${level.color},${level.grad[1]})`,color:"white",border:"none",fontFamily:"'Fredoka One',cursive",fontSize:15,fontWeight:700,cursor:"pointer",boxShadow:`0 4px 14px ${level.color}44`}}>
          ✓ ¡Listo! {wIdx+1<words.length?"Siguiente →":"¡Terminar! 🎉"}
        </button>}
      </div>
      <style>{`@keyframes popIn{from{transform:scale(0)rotate(-20deg)}to{transform:scale(1)}}`}</style>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   GAME 6: VIDEO SHOW — Zap teaches with animated scenes
═══════════════════════════════════════════════════════════ */
function VideoGame({ level, voice, diff, onDone }) {
  const words = level.words.slice(0,diff?.words||6);
  const [step,setStep]=useState(0);
  const [phase,setPhase]=useState("intro"); // intro → show → ask → result
  const [choice,setChoice]=useState(null);
  const [score,setScore]=useState(0);
  const [lunaExpr,setLunaExpr]=useState("idle");
  const [bubble,setBubble]=useState("");
  const [bgBurst,setBgBurst]=useState(false);
  const [sceneAnim,setSceneAnim]=useState(false);
  const choicesRef=useRef(null);
  const item=words[step];

  function lunaAnim(expr,d=1200){setLunaExpr(expr);setTimeout(()=>setLunaExpr("idle"),d);}

  useEffect(()=>{
    if(phase==="intro"){
      setBubble(`¡Hola! ¡Soy Zap! ¡Vamos a aprender ${level.es}!`);
      sayEs(`¡Hola! ¡Soy Zap! ¡Vamos a aprender ${level.es}!`,voice);
      lunaAnim("happy",2000);
      setTimeout(()=>setPhase("show"),3200);
    }
  },[]);

  useEffect(()=>{
    if(phase==="show"&&item){
      choicesRef.current=null;
      setBubble(`¡Mira! ¡Es un ${item.es}!`);
      sayEs(`¡Mira! ¡Es un ${item.es}!`,voice);
      lunaAnim("wow",1400);
      setBgBurst(true); setSceneAnim(true);
      setTimeout(()=>{setBgBurst(false);},700);
      setTimeout(()=>setPhase("ask"),3000);
    }
  },[phase,step]);

  if(phase==="ask"&&!choicesRef.current)
    choicesRef.current=shuffle([item,...words.filter(w=>w.en!==item.en).slice(0,2)]);

  function handleChoice(w){
    if(choice)return;setChoice(w.en);
    const ok=w.en===item.en;
    sfx(ok?"correct":"wrong");
    if(ok){setScore(s=>s+1);lunaAnim("dance",1400);setBubble("¡Correcto! ¡Muy bien! 🌟");sayEs("¡Correcto! ¡Muy bien!",voice);}
    else{lunaAnim("sad",800);setBubble(`Era ${item.es}! ¡Inténtalo de nuevo!`);sayEs(`Era ${item.es}`,voice);}
    setTimeout(()=>{
      setChoice(null);choicesRef.current=null;setSceneAnim(false);
      if(step+1>=words.length){sfx("complete");onDone(score+(ok?1:0)>=Math.ceil(words.length*.8)?3:score+(ok?1:0)>=Math.ceil(words.length*.5)?2:1);}
      else{setStep(s=>s+1);setPhase("show");}
    },2000);
  }

  return(
    <div style={{padding:"10px"}}>
      {/* TV Screen */}
      <div style={{
        background:"linear-gradient(135deg,#1a1a2e,#2d1b69,#1a3a4a)",
        borderRadius:28,padding:"16px 14px 14px",marginBottom:12,
        boxShadow:"0 10px 36px rgba(0,0,0,.5)",minHeight:240,
        position:"relative",overflow:"hidden",border:"4px solid #333",
      }}>
        {/* TV dots */}
        <div style={{position:"absolute",top:8,left:14,display:"flex",gap:5}}>
          {["#FF5F57","#FEBC2E","#28C840"].map((c,i)=><div key={i} style={{width:8,height:8,borderRadius:"50%",background:c}}/>)}
        </div>
        <div style={{position:"absolute",top:8,right:14,fontFamily:"'Fredoka One',cursive",fontSize:10,color:"rgba(255,255,255,.4)"}}>
          🔊 Zap
        </div>

        {/* Burst particles */}
        {bgBurst&&[...Array(10)].map((_,i)=>(
          <div key={i} style={{position:"absolute",borderRadius:"50%",
            width:6+rnd(12),height:6+rnd(12),background:level.color,opacity:.5,
            left:`${rnd(100)}%`,top:`${rnd(100)}%`,animation:"burst .7s ease-out forwards"}}/>
        ))}

        {/* Luna in scene */}
        <div style={{display:"flex",justifyContent:"center",marginTop:8,marginBottom:8}}>
          <Luna expr={lunaExpr} size={80}/>
        </div>

        {/* Speech bubble */}
        {bubble&&(
          <div style={{background:"rgba(255,255,255,.93)",borderRadius:18,padding:"10px 14px",
            fontFamily:"'Fredoka One',cursive",fontSize:15,color:C.dark,textAlign:"center",
            margin:"0 6px",boxShadow:"0 4px 16px rgba(0,0,0,.2)",lineHeight:1.4}}>
            {bubble}
          </div>
        )}

        {/* Big emoji word display */}
        {(phase==="show"||phase==="ask")&&item&&(
          <div style={{textAlign:"center",marginTop:10,
            animation:sceneAnim?"itemPop .5s cubic-bezier(.4,2,.6,1)":"none"}}>
            <div style={{fontSize:56}}>{item.emoji}</div>
            <div style={{fontFamily:"'Fredoka One',cursive",fontSize:18,color:"white",marginTop:2}}>{item.es}</div>
            <div style={{fontFamily:"'Fredoka One',cursive",fontSize:11,color:"rgba(255,255,255,.4)"}}>{item.en}</div>
          </div>
        )}
        {phase==="intro"&&(
          <div style={{textAlign:"center",padding:"8px 0",fontFamily:"'Fredoka One',cursive",fontSize:14,color:"rgba(255,255,255,.5)"}}>
            🎬 ¡Prepárate! / Get ready!
          </div>
        )}
      </div>

      {/* Quiz */}
      {phase==="ask"&&choicesRef.current&&(
        <div>
          <p style={{fontFamily:"'Fredoka One',cursive",fontSize:15,color:"#888",textAlign:"center",marginBottom:10}}>
            ¿Cuál es? / Which one?
          </p>
          <div style={{display:"flex",flexDirection:"column",gap:10,maxWidth:300,margin:"0 auto"}}>
            {choicesRef.current.map(ch=>(
              <button key={ch.en} onClick={()=>handleChoice(ch)} style={{
                padding:"12px 18px",borderRadius:18,border:"3px solid",
                borderColor:choice?(ch.en===item.en?"#27AE60":ch.en===choice?"#E74C3C":"#eee"):"#eee",
                background:choice?(ch.en===item.en?"#D4EDDA":ch.en===choice?"#FFD6D6":C.white):C.white,
                fontFamily:"'Fredoka One',cursive",fontSize:17,cursor:"pointer",
                transition:"all .2s",textAlign:"left",
                boxShadow:choice&&ch.en===item.en?"0 4px 14px #27AE6033":"none",
                transform:choice&&ch.en===item.en?"scale(1.03)":"scale(1)",
              }}>
                {ch.emoji} {ch.es}
                <span style={{fontSize:11,color:"#bbb",marginLeft:6}}>{ch.en}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <style>{`
        @keyframes burst{to{transform:scale(4);opacity:0}}
        @keyframes itemPop{0%{transform:scale(.3)rotate(-10deg)}60%{transform:scale(1.15)}100%{transform:scale(1)}}
      `}</style>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   GAME 7: LISTEN — hear Spanish, tap the picture
═══════════════════════════════════════════════════════════ */
function ListenGame({ level, voice, diff, onDone }) {
  const words = level.words.slice(0,diff?.words||6);
  const listenArr = useRef(shuffle([...words]).map(w=>({word:w}))).current;
  const total = listenArr.length;
  const [round,setRound]=useState(0);
  const [score,setScore]=useState(0);
  const [target,setTarget]=useState(null);
  const [fb,setFb]=useState(null);
  const [choices,setChoices]=useState([]);
  const [answered,setAnswered]=useState(false);
  const [lunaExpr,setLunaExpr]=useState("idle");

  function next(r){
    const {word:t}=listenArr[r];
    const pool=words.filter(w=>w.en!==t.en);
    setTarget(t);setChoices(shuffle([t,...shuffle(pool).slice(0,3)]));
    setAnswered(false);setFb(null);
    setTimeout(()=>sayEs(t.es,voice),400);
  }
  useEffect(()=>{sayEs("¡Toca lo que escuchas!",voice);setTimeout(()=>next(0),1400);},[]);

  function pick(w){
    if(answered)return;setAnswered(true);
    const ok=w.en===target.en;
    sfx(ok?"correct":"wrong");setLunaExpr(ok?"wow":"sad");
    if(ok){setScore(s=>s+1);setFb("🌟 ¡Sí!");}else setFb(`❌ ${target.es}`);
    setTimeout(()=>{
      setLunaExpr("idle");
      const nr=round+1;
      if(nr>=total)onDone(score+(ok?1:0)>=Math.ceil(total*.85)?3:score+(ok?1:0)>=Math.ceil(total*.6)?2:1);
      else{setRound(nr);next(nr);}
    },1100);
  }

  return(
    <div style={{padding:"14px 12px",textAlign:"center",background:`linear-gradient(180deg,${level.grad[0]}11,white)`,minHeight:400}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:10,marginBottom:10}}>
        <Luna expr={lunaExpr} size={60}/>
        <div style={{textAlign:"left"}}>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:16,color:C.dark}}>¡Escucha!</div>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:11,color:"#aaa"}}>Tap what you hear</div>
        </div>
      </div>
      <p style={{fontFamily:"'Fredoka One',cursive",fontSize:12,color:"#bbb",marginBottom:12}}>
        {round+1}/{total} · ⭐ {score}
      </p>

      <div style={{display:"flex",gap:12,justifyContent:"center",alignItems:"center",marginBottom:16}}>
        <button onClick={()=>target&&sayEs(target.es,voice)}
          style={{fontSize:42,background:`radial-gradient(circle at 35%35%,${level.color}cc,${level.color}ff)`,
            border:"none",borderRadius:"50%",width:80,height:80,cursor:"pointer",
            boxShadow:`0 6px 20px ${level.color}66,inset 0 3px 8px rgba(255,255,255,.25)`,
            animation:"pulse 1.5s infinite"}}>🔊</button>
        <div style={{textAlign:"left"}}>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:11,color:"#aaa"}}>¿Cuál es?</div>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:15,fontWeight:700,color:level.color}}>🇲🇽 Español</div>
        </div>
      </div>

      {fb&&<div style={{fontFamily:"'Fredoka One',cursive",fontSize:22,marginBottom:10,animation:"pop .3s"}}>{fb}</div>}

      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,maxWidth:300,margin:"0 auto"}}>
        {choices.map(w=>(
          <button key={w.en} onClick={()=>pick(w)} style={{
            padding:"14px 8px",borderRadius:20,
            border:`3px solid ${answered&&w.en===target?.en?"#27AE60":"#eee"}`,
            background:answered&&w.en===target?.en?"#D4EDDA":C.white,
            fontFamily:"'Fredoka One',cursive",fontSize:14,cursor:answered?"default":"pointer",
            transition:"all .2s",boxShadow:"0 3px 10px rgba(0,0,0,.07)",
          }}>
            <div style={{fontSize:32}}>{w.emoji}</div>
            <div style={{fontWeight:700,color:C.dark}}>{w.es}</div>
            <div style={{fontSize:10,color:"#bbb"}}>{w.en}</div>
          </button>
        ))}
      </div>
      <style>{`
        @keyframes pulse{0%,100%{box-shadow:0 6px 20px ${level.color}66,0 0 0 0 ${level.color}44}50%{box-shadow:0 6px 20px ${level.color}66,0 0 0 14px transparent}}
        @keyframes pop{0%{transform:scale(.5)}60%{transform:scale(1.3)}100%{transform:scale(1)}}
      `}</style>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   GAME REGISTRY
═══════════════════════════════════════════════════════════ */
const GAMES = {
  runner:{ label:"¡Corre y Salta!", es:"¡Corre!",   icon:"🏃", comp:RunnerGame },
  bubble:{ label:"¡Burbujas!",      es:"Burbujas",   icon:"🫧", comp:BubbleGame },
  snap:  { label:"¡Rápido!",        es:"¡Rápido!",   icon:"⚡", comp:SnapGame   },
  drag:  { label:"¡Arrastra!",      es:"Arrastra",   icon:"🫳", comp:DragGame   },
  trace: { label:"¡Traza!",         es:"¡Traza!",    icon:"✏️", comp:TraceGame  },
  video: { label:"¡Con Zap!",      es:"Con Zap",   icon:"🎬", comp:VideoGame  },
  listen:{ label:"¡Escucha!",       es:"¡Escucha!",  icon:"🎧", comp:ListenGame },
};

/* ═══════════════════════════════════════════════════════════
   LEVEL WIN SPLASH
═══════════════════════════════════════════════════════════ */
function LevelWin({ level, stars, onContinue }) {
  useEffect(()=>{
    sfx("complete");
    sayEs(`¡Increíble! ¡Terminaste ${level.es}!`,voice=>"female");
  },[]);
  return(
    <div style={{position:"fixed",inset:0,zIndex:9000,
      background:"linear-gradient(135deg,#1a1a2e,#2d1b69)",
      display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}}>
      <Confetti active={true}/>
      <div style={{textAlign:"center",animation:"wowPop .6s cubic-bezier(.4,2,.6,1)"}}>
        <Luna expr="dance" size={120}/>
        <div style={{fontFamily:"'Fredoka One',cursive",fontSize:32,color:"#FFD700",
          textShadow:"0 2px 12px #FFD70088",marginTop:8}}>¡Nivel Completo!</div>
        <div style={{fontFamily:"'Fredoka One',cursive",fontSize:18,color:"rgba(255,255,255,.8)",marginTop:4}}>
          Level Complete! {level.emoji} {level.es}
        </div>
        <div style={{display:"flex",gap:8,justifyContent:"center",marginTop:14}}>
          {[...Array(3)].map((_,i)=>(
            <div key={i} style={{fontSize:42,animation:`starSpin .5s ${i*.15}s ease-out both`,
              filter:i<stars?"saturate(1)":"saturate(0) opacity(.3)"}}>⭐</div>
          ))}
        </div>
        <button onClick={onContinue} style={{
          marginTop:28,padding:"16px 48px",
          background:"linear-gradient(135deg,#FFD700,#FF8C00)",color:C.dark,
          border:"none",borderRadius:32,fontFamily:"'Fredoka One',cursive",
          fontSize:22,fontWeight:700,cursor:"pointer",
          boxShadow:"0 8px 24px rgba(255,200,0,.5)",
        }}>🗺️ ¡Seguir! / Keep Going!</button>
      </div>
      <style>{`
        @keyframes wowPop{from{transform:scale(0)rotate(-10deg)}to{transform:scale(1)rotate(0)}}
        @keyframes starSpin{from{transform:scale(0)rotate(-180deg);opacity:0}to{transform:scale(1)rotate(0);opacity:1}}
      `}</style>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   LEVEL SCREEN
═══════════════════════════════════════════════════════════ */
function LevelScreen({ level, voice, difficulty, onBack, onComplete }) {
  const diff = DIFF_CONFIG[difficulty]||DIFF_CONFIG.medium;
  const gameIds = GAME_POOLS[(level.id-1)%GAME_POOLS.length];
  const [active, setActive] = useState(null);
  const doneRef = useRef({});
  const [doneState, setDoneState] = useState({});
  const [conf, setConf] = useState(false);
  const [showWin, setShowWin] = useState(false);
  const [winStars, setWinStars] = useState(0);

  function finishGame(gid, stars) {
    doneRef.current = {...doneRef.current,[gid]:stars};
    setDoneState({...doneRef.current});
    sfx("complete"); setConf(true); setTimeout(()=>setConf(false),2200); setActive(null);
    if (gameIds.every(g=>doneRef.current[g]!==undefined)) {
      const best = Math.max(...Object.values(doneRef.current));
      setTimeout(()=>{setWinStars(best);setShowWin(true);},400);
    }
  }

  if (showWin) return <LevelWin level={level} stars={winStars} onContinue={()=>{setShowWin(false);onComplete(doneRef.current);}}/>;

  if (active) {
    const g=GAMES[active]; const Comp=g.comp;
    return(
      <div style={SS.screen}>
        <div style={SS.bar(level.color)}>
          <button onClick={()=>setActive(null)} style={SS.backBtn}>←</button>
          <span style={SS.barTitle}>{g.icon} {g.label}</span>
          <span style={{fontFamily:"'Fredoka One',cursive",fontSize:13,color:"rgba(255,255,255,.7)"}}>{level.emoji}</span>
        </div>
        <div style={{flex:1,overflowY:"auto",background:C.cream}}>
          <Comp level={level} voice={voice} diff={diff} onDone={st=>finishGame(active,st)}/>
        </div>
        <Confetti active={conf}/>
      </div>
    );
  }

  return(
    <div style={SS.screen}>
      <div style={SS.bar(level.color)}>
        <button onClick={onBack} style={SS.backBtn}>←</button>
        <span style={SS.barTitle}>{level.emoji} {level.es}</span>
        <span/>
      </div>
      <div style={{flex:1,overflowY:"auto"}}>
        {level.img&&(
          <div style={{position:"relative",width:"100%",height:170,overflow:"hidden",flexShrink:0}}>
            <img src={level.img} alt={level.es} style={{width:"100%",height:"100%",objectFit:"cover"}}/>
            <div style={{position:"absolute",inset:0,background:`linear-gradient(to bottom,${level.color}22,${level.color}ee)`}}/>
            <div style={{position:"absolute",bottom:14,left:18,color:"white",fontFamily:"'Fredoka One',cursive"}}>
              <div style={{fontSize:26,fontWeight:700,textShadow:"0 2px 8px rgba(0,0,0,.5)"}}>{level.emoji} {level.es}</div>
            </div>
            <div style={{position:"absolute",bottom:14,right:14,display:"flex",gap:6}}>
              {gameIds.map(gid=>(
                <div key={gid} style={{width:14,height:14,borderRadius:"50%",
                  background:doneState[gid]?"#FFD700":"rgba(255,255,255,.4)",
                  border:"2px solid white",transition:"background .3s"}}/>
              ))}
            </div>
          </div>
        )}
        <div style={{padding:"14px 12px"}}>
          {/* Diff badge */}
          <div style={{textAlign:"center",marginBottom:12}}>
            <span style={{display:"inline-block",padding:"5px 16px",borderRadius:20,
              background:diff.emoji==="🌱"?"#D4EDDA":diff.emoji==="🌿"?"#FFF3CD":"#FFD6D6",
              border:`2px solid ${diff.emoji==="🌱"?"#27AE60":diff.emoji==="🌿"?"#F39C12":"#E74C3C"}`,
              fontFamily:"'Fredoka One',cursive",fontSize:13,color:C.dark}}>
              {diff.emoji} {diff.label} · {Math.min(diff.words,level.words.length)} palabras · {diff.rounds} rondas
            </span>
          </div>
          {/* Word chips — Spanish first */}
          <div style={{display:"flex",gap:8,flexWrap:"wrap",justifyContent:"center",marginBottom:16}}>
            {level.words.slice(0,diff.words).map(w=>(
              <button key={w.en} onClick={()=>sayWord(w,voice)}
                style={{padding:"6px 14px",borderRadius:30,
                  background:`linear-gradient(135deg,${level.color}22,${level.color}44)`,
                  border:`2px solid ${level.color}55`,fontFamily:"'Fredoka One',cursive",
                  fontSize:13,cursor:"pointer",color:C.dark}}>
                {w.emoji} {w.es}
              </button>
            ))}
          </div>
          {/* Game cards */}
          {gameIds.map(gid=>{
            const g=GAMES[gid]; const isDone=doneState[gid]!==undefined;
            return(
              <button key={gid} onClick={()=>setActive(gid)} style={{
                display:"flex",alignItems:"center",gap:14,
                width:"100%",padding:"16px 18px",marginBottom:12,
                background:isDone?"linear-gradient(135deg,#D4EDDA,#A8D8B0)":C.white,
                border:`3px solid ${isDone?"#27AE60":level.color+"44"}`,
                borderRadius:22,cursor:"pointer",
                boxShadow:isDone?"0 4px 14px #27AE6022":"0 4px 14px rgba(0,0,0,.07)",
                transition:"all .2s",textAlign:"left",
              }}>
                <div style={{width:56,height:56,borderRadius:16,
                  background:isDone?"#27AE60":`linear-gradient(135deg,${level.color},${level.grad[1]})`,
                  display:"flex",alignItems:"center",justifyContent:"center",fontSize:28,flexShrink:0,
                  boxShadow:`0 4px 10px ${level.color}44`}}>{g.icon}</div>
                <div style={{flex:1}}>
                  <div style={{fontFamily:"'Fredoka One',cursive",fontSize:17,fontWeight:700,color:C.dark}}>{g.label}</div>
                  <div style={{fontFamily:"'Fredoka One',cursive",fontSize:13,color:"#aaa"}}>{g.es}</div>
                </div>
                {isDone
                  ?<div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:2}}>
                    <span style={{fontSize:22}}>✅</span>
                    <StarBar count={doneState[gid]} max={3}/>
                  </div>
                  :<div style={{width:36,height:36,borderRadius:"50%",background:`${level.color}22`,
                    display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,color:level.color}}>▶</div>
                }
              </button>
            );
          })}
          {gameIds.every(g=>doneState[g]!==undefined)&&(
            <div style={{textAlign:"center",padding:16,fontFamily:"'Fredoka One',cursive",fontSize:15,color:"#27AE60"}}>
              🎉 ¡Todo listo! / All done!
            </div>
          )}
        </div>
      </div>
      <Confetti active={conf}/>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   ADVENTURE MAP
═══════════════════════════════════════════════════════════ */
function AdventureMap({ levels, completed, onLevel, onSettings, onSwitch, profile, voice, difficulty }) {
  const [musicOn,setMusicOn]=useState(false);
  const [hovered,setHovered]=useState(null);
  const scrollRef=useRef();

  useEffect(()=>{
    const t=setTimeout(()=>{SONG.start();setMusicOn(true);},500);
    return()=>{clearTimeout(t);SONG.stop();setMusicOn(false);};
  },[]);

  useEffect(()=>{
    if(scrollRef.current)setTimeout(()=>{if(scrollRef.current)scrollRef.current.scrollTop=scrollRef.current.scrollHeight;},300);
  },[]);

  function toggleMusic(){if(musicOn){SONG.stop();setMusicOn(false);}else{SONG.start();setMusicOn(true);}}

  const diff = DIFF_CONFIG[difficulty]||DIFF_CONFIG.medium;
  const cols=[0.5,0.78,0.5,0.22];
  const rowGap=108,W=340,nodeR=38;
  const H=levels.length*rowGap+130;
  const currentIdx=levels.findIndex(l=>l.unlocked&&!completed[l.id]);

  return(
    <div style={{...SS.screen,background:"linear-gradient(180deg,#060818 0%,#0d1630 50%,#091220 100%)"}}>
      <div style={{padding:"12px 16px",display:"flex",alignItems:"center",justifyContent:"space-between",
        background:"rgba(0,0,0,.5)",backdropFilter:"blur(12px)",flexShrink:0}}>
        <button onClick={onSwitch} style={{...SS.backBtn,background:"rgba(255,255,255,.1)",fontSize:22}}>
          {profile.emoji}
        </button>
        <div style={{textAlign:"center"}}>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:22,fontWeight:700,color:"white",
            textShadow:"0 0 20px rgba(255,200,0,.4)"}}>🌎 LinguaKids</div>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:11,color:"rgba(255,255,255,.45)"}}>
            ¡Hola, {profile.name}! 👋
          </div>
        </div>
        <div style={{display:"flex",gap:8}}>
          <button onClick={toggleMusic}
            style={{...SS.backBtn,background:"rgba(255,255,255,.1)",fontSize:18,position:"relative"}}>
            {musicOn?"🔊":"🔇"}
            {musicOn&&<span style={{position:"absolute",top:-4,right:-4,fontSize:8,background:"#FFD700",
              borderRadius:20,padding:"1px 4px",color:"#333",fontFamily:"'Fredoka One',cursive"}}>♪</span>}
          </button>
          <button onClick={onSettings} style={{...SS.backBtn,background:"rgba(255,255,255,.1)"}}>⚙️</button>
        </div>
      </div>
      <div style={{padding:"4px 0 5px",background:"rgba(0,0,0,.25)",textAlign:"center",flexShrink:0}}>
        <span style={{fontFamily:"'Fredoka One',cursive",fontSize:11,color:"rgba(255,255,255,.4)"}}>
          {diff.emoji} {diff.label} · {Object.keys(completed).length}/{levels.length} niveles
        </span>
      </div>

      {hovered?.img&&(
        <div style={{position:"absolute",inset:0,pointerEvents:"none",zIndex:0,
          backgroundImage:`url(${hovered.img})`,backgroundSize:"cover",backgroundPosition:"center",
          opacity:.08,transition:"opacity .5s"}}/>
      )}

      <div ref={scrollRef} style={{flex:1,overflowY:"auto",overflowX:"hidden",position:"relative"}}>
        <div style={{position:"absolute",inset:0,pointerEvents:"none",overflow:"hidden"}}>
          {[...Array(55)].map((_,i)=>(
            <div key={i} style={{position:"absolute",borderRadius:"50%",
              width:`${1+rnd(2)}px`,height:`${1+rnd(2)}px`,
              background:"white",opacity:.12+rnd(6)/10,
              left:`${rnd(100)}%`,top:`${rnd(100)}%`,
              animation:`twinkle ${2+rnd(30)/10}s ease-in-out ${rnd(20)/10}s infinite alternate`}}/>
          ))}
        </div>

        <svg width={W} height={H} style={{display:"block",margin:"0 auto",overflow:"visible",position:"relative",zIndex:1}}>
          {levels.map((lv,i)=>{
            if(i===0)return null;
            const px=cols[(i-1)%4]*W,py=(i-1)*rowGap+64;
            const cx=cols[i%4]*W,cy=i*rowGap+64;
            const done=!!completed[levels[i-1].id];
            return(
              <g key={i}>
                {done&&<line x1={px} y1={py} x2={cx} y2={cy} stroke={levels[i-1].color} strokeWidth={4} opacity={.5}/>}
                <line x1={px} y1={py} x2={cx} y2={cy}
                  stroke={levels[i-1].unlocked?"rgba(255,255,255,.2)":"rgba(255,255,255,.05)"}
                  strokeWidth={4} strokeDasharray={levels[i-1].unlocked?"none":"8,7"}/>
              </g>
            );
          })}
          {levels.map((lv,i)=>{
            const cx=cols[i%4]*W,cy=i*rowGap+64;
            const isComp=!!completed[lv.id],isCurr=i===currentIdx;
            const clipId=`c${lv.id}`;
            return(
              <g key={lv.id}
                onClick={()=>lv.unlocked&&onLevel(lv)}
                onMouseEnter={()=>setHovered(lv.unlocked?lv:null)}
                onMouseLeave={()=>setHovered(null)}
                style={{cursor:lv.unlocked?"pointer":"default"}}>
                <defs><clipPath id={clipId}><circle cx={cx} cy={cy} r={nodeR}/></clipPath></defs>
                {(isCurr||isComp)&&<circle cx={cx} cy={cy} r={nodeR+14} fill={lv.color} opacity={isCurr?.22:.1}
                  style={{animation:isCurr?"glow 2s ease-in-out infinite alternate":""}}/>}
                {lv.unlocked&&lv.img
                  ?<image href={lv.img} x={cx-nodeR} y={cy-nodeR} width={nodeR*2} height={nodeR*2}
                      clipPath={`url(#${clipId})`} preserveAspectRatio="xMidYMid slice"/>
                  :<circle cx={cx} cy={cy} r={nodeR} fill="rgba(255,255,255,.04)"/>
                }
                <circle cx={cx} cy={cy} r={nodeR}
                  fill={isComp?lv.color+"cc":lv.unlocked?lv.color+"55":"rgba(0,0,0,.5)"}
                  stroke={lv.unlocked?lv.color:"rgba(255,255,255,.08)"}
                  strokeWidth={isCurr?4:2.5}/>
                <text x={cx} y={cy+1} textAnchor="middle" dominantBaseline="middle"
                  fontSize={lv.unlocked?24:20} style={{userSelect:"none"}}>
                  {lv.unlocked?lv.emoji:"🔒"}
                </text>
                <text x={cx} y={cy+nodeR+15} textAnchor="middle"
                  fontFamily="'Fredoka One',cursive" fontSize={10} fontWeight={700}
                  fill={lv.unlocked?"rgba(255,255,255,.85)":"rgba(255,255,255,.25)"}>
                  {lv.id}. {lv.es}
                </text>
                {isComp&&<text x={cx} y={cy+nodeR+27} textAnchor="middle" fontSize={10}>
                  {"⭐".repeat(completed[lv.id]||1)}
                </text>}
                {isCurr&&<circle cx={cx} cy={cy} r={nodeR+9} fill="none"
                  stroke={lv.color} strokeWidth={2.5} opacity={.6}
                  style={{animation:"ring 2s ease-in-out infinite"}}/>}
              </g>
            );
          })}
        </svg>
        <style>{`
          @keyframes glow{from{opacity:.1}to{opacity:.28}}
          @keyframes ring{0%,100%{opacity:.6}50%{opacity:.2}}
          @keyframes twinkle{from{opacity:.06}to{opacity:.7}}
        `}</style>
        <div style={{height:80}}/>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   PARENT SETTINGS
═══════════════════════════════════════════════════════════ */
const DEFAULT_PROFILES=[
  {id:1,name:"Sofía",emoji:"👧",age:4,color:C.coral},
  {id:2,name:"Mateo",emoji:"👦",age:6,color:C.sky},
];

function ParentSettings({ voice, setVoice, difficulty, setDifficulty, diffOverridden, onClose }) {
  const [pin,setPin]=useState(""),  [ok,setOk]=useState(false), [err,setErr]=useState(false);
  const pinRef=useRef("");

  function handleKey(k){
    if(k==="⌫"){const n=pinRef.current.slice(0,-1);pinRef.current=n;setPin(n);}
    else if(k==="✓"){if(pinRef.current==="1234")setOk(true);else{setErr(true);setTimeout(()=>setErr(false),700);}}
    else{
      if(pinRef.current.length<4){
        const n=pinRef.current+k;pinRef.current=n;setPin(n);
        if(n.length===4)setTimeout(()=>{if(n==="1234")setOk(true);else{setErr(true);setTimeout(()=>{setErr(false);pinRef.current="";setPin("");},700);}},100);
      }
    }
  }

  if(!ok)return(
    <div style={SS.screen}>
      <div style={SS.bar("#444")}><button onClick={onClose} style={SS.backBtn}>←</button><span style={SS.barTitle}>🔒 Zona de Padres</span><span/></div>
      <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:28,background:C.cream}}>
        <Luna expr={err?"sad":"idle"} size={80}/>
        <p style={{fontFamily:"'Fredoka One',cursive",fontSize:22,color:C.dark,marginBottom:4,marginTop:12,textAlign:"center"}}>Ingresar PIN de Padre</p>
        <p style={{fontFamily:"'Fredoka One',cursive",fontSize:14,color:"#aaa",marginBottom:24,textAlign:"center"}}>PIN demo: 1234</p>
        <div style={{display:"flex",gap:14,marginBottom:24}}>
          {[...Array(4)].map((_,i)=>(
            <div key={i} style={{width:22,height:22,borderRadius:"50%",
              background:i<pin.length?(err?"#E74C3C":"#9B59B6"):"#ddd",
              transition:"background .2s",boxShadow:i<pin.length&&!err?"0 0 8px #9B59B644":"none"}}/>
          ))}
        </div>
        {err&&<p style={{fontFamily:"'Fredoka One',cursive",fontSize:14,color:"#E74C3C",marginBottom:12,animation:"shake .4s"}}>
          ¡PIN incorrecto! / Wrong PIN 🔒
        </p>}
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:12,maxWidth:260}}>
          {[1,2,3,4,5,6,7,8,9,"⌫",0,"✓"].map(k=>(
            <button key={k} onClick={()=>handleKey(k==="✓"?"✓":String(k))} style={{
              padding:"18px 0",borderRadius:18,
              border:`3px solid ${err&&k==="✓"?"#E74C3C":k==="✓"?"#27AE60":"#e0e0e0"}`,
              background:k==="✓"?(err?"#FFE0E0":"linear-gradient(135deg,#27AE60,#1E8449)"):k==="⌫"?"#f5f5f5":C.white,
              color:k==="✓"?"white":C.dark,fontFamily:"'Fredoka One',cursive",fontSize:22,cursor:"pointer",
              boxShadow:k==="✓"?"0 4px 14px rgba(39,174,96,.35)":"0 2px 6px rgba(0,0,0,.06)",
              transition:"all .15s",WebkitTapHighlightColor:"transparent",
            }}>{k}</button>
          ))}
        </div>
        <style>{`@keyframes shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-8px)}75%{transform:translateX(8px)}}`}</style>
      </div>
    </div>
  );

  return(
    <div style={SS.screen}>
      <div style={SS.bar("#444")}><button onClick={onClose} style={SS.backBtn}>←</button><span style={SS.barTitle}>⚙️ Ajustes de Padre</span><span/></div>
      <div style={{flex:1,overflowY:"auto",padding:16,background:C.cream}}>
        <div style={SS.box}>
          <h3 style={SS.boxTitle}>🔊 Voz del Narrador</h3>
          <p style={{fontFamily:"'Fredoka One',cursive",fontSize:12,color:"#999",margin:"0 0 10px"}}>
            Español usa voz es-MX · Inglés usa voz en-US
          </p>
          <div style={{display:"flex",gap:12}}>
            {["female","male"].map(v=>(
              <button key={v} onClick={()=>setVoice(v)} style={{
                flex:1,padding:"14px 8px",borderRadius:18,
                border:`3px solid ${voice===v?"#9B59B6":"#ddd"}`,
                background:voice===v?"#F5EEFF":C.white,
                fontFamily:"'Fredoka One',cursive",fontSize:15,cursor:"pointer",transition:"all .2s"}}>
                {v==="female"?"👩‍🏫 Zap (femenino)":"👨‍🏫 Sol (masculino)"}
              </button>
            ))}
          </div>
        </div>
        <div style={SS.box}>
          <h3 style={SS.boxTitle}>🎯 Dificultad</h3>
          <p style={{fontFamily:"'Fredoka One',cursive",fontSize:12,color:"#999",margin:"0 0 12px",lineHeight:1.5}}>
            {diffOverridden?"✅ El padre eligió — la edad es ignorada":"Se establece automáticamente según la edad del niño."}
          </p>
          <div style={{display:"flex",flexDirection:"column",gap:10}}>
            {Object.entries(DIFF_CONFIG).map(([key,d])=>{
              const isActive=difficulty===key;
              return(
                <button key={key} onClick={()=>setDifficulty(key)} style={{
                  display:"flex",alignItems:"center",gap:14,padding:"14px 16px",borderRadius:18,
                  border:`3px solid ${isActive?d.emoji==="🌱"?"#27AE60":d.emoji==="🌿"?"#F39C12":"#E74C3C":"#e8e8e8"}`,
                  background:isActive?d.emoji==="🌱"?"linear-gradient(135deg,#D4EDDA,#A8D8B0)":d.emoji==="🌿"?"linear-gradient(135deg,#FFF3CD,#FFE082)":"linear-gradient(135deg,#FFD6D6,#FFAAAA)":C.white,
                  cursor:"pointer",transition:"all .2s",
                  boxShadow:isActive?"0 4px 14px rgba(0,0,0,.1)":"0 2px 6px rgba(0,0,0,.05)",
                }}>
                  <span style={{fontSize:32}}>{d.emoji}</span>
                  <div style={{flex:1,textAlign:"left"}}>
                    <div style={{fontFamily:"'Fredoka One',cursive",fontSize:17,fontWeight:700,color:C.dark}}>
                      {d.label}{isActive&&<span style={{fontSize:12,color:"#888",marginLeft:8}}>← activo</span>}
                    </div>
                    <div style={{fontFamily:"'Fredoka One',cursive",fontSize:12,color:"#888"}}>
                      {d.desc} · {d.words} palabras · {d.rounds} rondas
                    </div>
                  </div>
                  {isActive&&<span style={{fontSize:22}}>✅</span>}
                </button>
              );
            })}
          </div>
          {diffOverridden&&<button onClick={()=>setDifficulty("medium")} style={{
            marginTop:10,width:"100%",padding:"10px",borderRadius:14,border:"2px dashed #aaa",
            background:"transparent",fontFamily:"'Fredoka One',cursive",fontSize:13,color:"#aaa",cursor:"pointer",
          }}>↩ Restablecer automático / Reset to auto</button>}
        </div>
        <div style={SS.box}>
          <h3 style={SS.boxTitle}>👶 Perfiles de Niños</h3>
          {DEFAULT_PROFILES.map(p=>(
            <div key={p.id} style={{display:"flex",alignItems:"center",gap:12,padding:"12px 14px",
              background:C.white,borderRadius:16,marginBottom:8,boxShadow:`0 2px 8px ${C.shadow}`}}>
              <span style={{fontSize:32}}>{p.emoji}</span>
              <div style={{flex:1}}>
                <div style={{fontFamily:"'Fredoka One',cursive",fontSize:17,fontWeight:700}}>{p.name}</div>
                <div style={{fontSize:11,color:"#aaa"}}>{p.age} años · {p.age<=3?"Fácil 🌱":p.age<=5?"Medio 🌿":"Difícil 🌳"}</div>
              </div>
            </div>
          ))}
          <button style={{width:"100%",padding:"12px",borderRadius:16,border:"2px dashed #9B59B6",
            background:"transparent",fontFamily:"'Fredoka One',cursive",fontSize:15,color:"#9B59B6",cursor:"pointer"}}>
            + Agregar Perfil / Add Profile
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   PROFILE SELECT
═══════════════════════════════════════════════════════════ */
function ProfileSelect({ onSelect }) {
  return(
    <div style={{...SS.screen,background:"linear-gradient(160deg,#87CEEB,#9B59B6,#FF6B6B)"}}>
      <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"32px 16px"}}>
        <div style={{animation:"float 3s ease-in-out infinite"}}>
          <Luna expr="happy" size={100}/>
        </div>
        <h1 style={{fontFamily:"'Fredoka One',cursive",fontSize:36,fontWeight:700,color:"white",
          margin:"12px 0 4px",textShadow:"0 3px 14px rgba(0,0,0,.3)",letterSpacing:1}}>
          LinguaKids
        </h1>
        <p style={{fontFamily:"'Fredoka One',cursive",fontSize:16,color:"rgba(255,255,255,.8)",margin:"0 0 36px"}}>
          🇲🇽 Español · 🇺🇸 English
        </p>
        <p style={{fontFamily:"'Fredoka One',cursive",fontSize:20,color:"white",marginBottom:22,fontWeight:700,
          textShadow:"0 2px 8px rgba(0,0,0,.2)"}}>
          ¿Quién aprende hoy? / Who's learning?
        </p>
        <div style={{display:"flex",gap:20,justifyContent:"center",flexWrap:"wrap"}}>
          {DEFAULT_PROFILES.map(p=>(
            <button key={p.id} onClick={()=>onSelect(p)} style={{
              background:"white",border:"none",borderRadius:28,padding:"22px 26px",
              cursor:"pointer",minWidth:120,boxShadow:"0 10px 32px rgba(0,0,0,.25)",transition:"transform .2s",
            }}
              onMouseEnter={e=>{e.currentTarget.style.transform="scale(1.06) translateY(-4px)";}}
              onMouseLeave={e=>{e.currentTarget.style.transform="scale(1)";}}>
              <div style={{fontSize:52}}>{p.emoji}</div>
              <div style={{fontFamily:"'Fredoka One',cursive",fontSize:20,fontWeight:700,color:C.dark,marginTop:8}}>{p.name}</div>
              <div style={{fontSize:12,color:"#aaa"}}>{p.age} años</div>
            </button>
          ))}
        </div>
      </div>
      <style>{`@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-14px)}}`}</style>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   SHARED STYLES
═══════════════════════════════════════════════════════════ */
const SS={
  screen:{display:"flex",flexDirection:"column",height:"100%",background:C.cream,overflow:"hidden"},
  bar:c=>({background:c,padding:"14px 16px",display:"flex",alignItems:"center",
    justifyContent:"space-between",boxShadow:"0 3px 14px rgba(0,0,0,.2)",flexShrink:0}),
  barTitle:{fontFamily:"'Fredoka One',cursive",fontSize:18,fontWeight:700,color:"white",textShadow:"0 1px 4px rgba(0,0,0,.2)"},
  backBtn:{background:"rgba(255,255,255,.2)",border:"none",borderRadius:10,color:"white",
    fontSize:18,width:38,height:38,cursor:"pointer",fontFamily:"'Fredoka One',cursive"},
  box:{background:"#f7f7f7",borderRadius:22,padding:"16px",marginBottom:14},
  boxTitle:{fontFamily:"'Fredoka One',cursive",fontSize:17,fontWeight:700,color:C.dark,margin:"0 0 12px"},
};

/* ═══════════════════════════════════════════════════════════
   APP ROOT
═══════════════════════════════════════════════════════════ */
export default function App() {
  const [screen,setScreen]=useState("profile");
  const [profile,setProfile]=useState(null);
  const [voice,setVoice]=useState("female");
  const [difficulty,setDifficultyState]=useState("medium");
  const [diffOverridden,setDiffOverridden]=useState(false);
  const [completed,setCompleted]=useState({});
  const [activeLevel,setActiveLevel]=useState(null);
  const [conf,setConf]=useState(false);

  useEffect(()=>{ if(window.speechSynthesis){window.speechSynthesis.getVoices();window.speechSynthesis.onvoiceschanged=loadV;} },[]);

  function handleProfileSelect(p){
    setProfile(p);
    if(!diffOverridden)setDifficultyState(diffForAge(p.age));
    setScreen("map");
  }
  function handleSetDifficulty(d){setDifficultyState(d);setDiffOverridden(true);}

  const levels=LEVELS.map(lv=>({...lv,unlocked:true}));

  function handleLevelComplete(gameStars){
    const best=Math.max(1,...Object.values(gameStars));
    setCompleted(prev=>({...prev,[activeLevel.id]:best}));
    setConf(true);setTimeout(()=>setConf(false),2500);
    setScreen("map");
  }

  return(
    <div style={{width:"100%",maxWidth:430,height:"100svh",margin:"0 auto",
      position:"relative",background:C.cream,overflow:"hidden",fontFamily:"'Fredoka One',cursive"}}>
      <link href="https://fonts.googleapis.com/css2?family=Fredoka+One&display=swap" rel="stylesheet"/>
      {screen==="profile"&&<ProfileSelect onSelect={handleProfileSelect}/>}
      {screen==="map"&&profile&&(
        <AdventureMap levels={levels} completed={completed} voice={voice} profile={profile}
          difficulty={difficulty}
          onLevel={lv=>{setActiveLevel(lv);setScreen("level");}}
          onSettings={()=>setScreen("settings")}
          onSwitch={()=>setScreen("profile")}/>
      )}
      {screen==="level"&&activeLevel&&(
        <LevelScreen level={levels.find(l=>l.id===activeLevel.id)||activeLevel}
          voice={voice} difficulty={difficulty}
          onBack={()=>setScreen("map")} onComplete={handleLevelComplete}/>
      )}
      {screen==="settings"&&(
        <ParentSettings voice={voice} setVoice={setVoice}
          difficulty={difficulty} setDifficulty={handleSetDifficulty}
          diffOverridden={diffOverridden} onClose={()=>setScreen("map")}/>
      )}
      <Confetti active={conf}/>
    </div>
  );
}
