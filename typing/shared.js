'use strict';

/* ================= Shared curriculum ================= */
const LESSONS = [
 {id:'s1-fj',stage:1,name:'F & J',text:'f j f j f j f j f j f j',keys:['f','j']},
 {id:'s1-dk',stage:1,name:'D & K',text:'d k d k d k d k d k d k',keys:['d','k']},
 {id:'s1-sl',stage:1,name:'S & L',text:'s l s l s l s l s l s l',keys:['s','l']},
 {id:'s1-as',stage:1,name:'A & ;',text:'a ; a ; a ; a ; a ; a ;',keys:['a',';']},
 {id:'s1-home',stage:1,name:'Home Row Combinations',text:'asdf jkl; asdf jkl; asdf jkl;',keys:['a','s','d','f','j','k','l',';']},
 {id:'s1-gh',stage:1,name:'G & H Reach',text:'g h g h g h g h g h g h',keys:['g','h']},
 {id:'s2-ei',stage:2,name:'E & I',text:'e i e i e i e i e i e i',keys:['e','i']},
 {id:'s2-ru',stage:2,name:'R & U',text:'r u r u r u r u r u r u',keys:['r','u']},
 {id:'s2-ty',stage:2,name:'T & Y',text:'t y t y t y t y t y t y',keys:['t','y']},
 {id:'s2-wo',stage:2,name:'W & O',text:'w o w o w o w o w o w o',keys:['w','o']},
 {id:'s2-qp',stage:2,name:'Q & P',text:'q p q p q p q p q p q p',keys:['q','p']},
 {id:'s2-top',stage:2,name:'Home + Top Row',text:'asdf jkl; qwerty asdf jkl; qwerty',keys:['a','s','d','f','j','k','l',';','q','w','e','r','t','y']},
 {id:'s3-cm',stage:3,name:'C & ,',text:'c , c , c , c , c , c ,',keys:['c',',']},
 {id:'s3-vm',stage:3,name:'V & M',text:'v m v m v m v m v m v m',keys:['v','m']},
 {id:'s3-bn',stage:3,name:'B & N',text:'b n b n b n b n b n b n',keys:['b','n']},
 {id:'s3-xp',stage:3,name:'X & .',text:'x . x . x . x . x . x .',keys:['x','.']},
 {id:'s3-zs',stage:3,name:'Z & /',text:'z / z / z / z / z / z /',keys:['z','/']},
 {id:'s3-alpha',stage:3,name:'Full Alphabet Drill',text:'the quick brown fox jumps over the lazy dog tabby cat',keys:['t','h','e','q','u','i','c','k','b','r','o','w','n','f','x','j','m','p','v','s','l','z','d','g','y','a']},
 {id:'s4-shl',stage:4,name:'Left-Shift + Right-Hand',text:'F G H F G H F G H',keys:['f','g','h']},
 {id:'s4-shr',stage:4,name:'Right-Shift + Left-Hand',text:'A S D A S D A S D',keys:['a','s','d']},
 {id:'s4-nouns',stage:4,name:'Proper Nouns',text:'The Luntyping Institute builds precision machines',keys:['t','h','e','l','u','n','y','p','i','n','g']},
 {id:'s5-num',stage:5,name:'Number Row 1-0',text:'1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0',keys:['1','2','3','4','5','6','7','8','9','0']},
 {id:'s5-sym',stage:5,name:'Symbols',text:'! @ # $ % ( ) { } [ ] ; : \' " ! @ # $ %',keys:['!','@','#','$','%','(',')','{','}','[',']',';',':',"'",'"']}
];
const LESSON_MAP = {};
LESSONS.forEach(l => { LESSON_MAP[l.id] = l; });
const PASS_THRESHOLD = 92;
const PASSAGES = [
 'The quick brown fox jumps over the lazy dog near the walnut desk.',
 'Precision typing is a mechanical art of rhythm and release.',
 'Type the keys in order and let the machine learn your fingers.',
 'A heavy console on a warm desk hums with possibility.',
 'Practice makes permanent, so press each key with purpose.'
];
const WORD_POOL = 'the quick brown fox jumps over lazy dog a an and is are was with from have this that for not but you all can will would could should'.split(' ');

/* ================= Storage (single key, merge-safe) ================= */
const LS = 'luntyping_';
function loadLS(){ try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch(e){ return {}; } }
function saveLS(obj){ try { localStorage.setItem(LS, JSON.stringify(obj)); } catch(e){} }
function updateStore(patch){
  const next = Object.assign({}, loadLS(), patch || {});
  saveLS(next);
  return next;
}
function countPassed(progress){
  return LESSONS.filter(l => progress && progress[l.id] && progress[l.id].passed).length;
}
function allLessonsPassed(progress){
  return countPassed(progress) === LESSONS.length;
}
function nextLessonId(progress){
  const next = LESSONS.find(l => !(progress && progress[l.id] && progress[l.id].passed));
  return next ? next.id : LESSONS[LESSONS.length-1].id;
}

/* ================= Sound engine ================= */
class SoundEngine {
  constructor(){ this.ctx=null; this.muted=false; this.vol=0.8; this._master=null; }
  ac(){ if(!this.ctx){ const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return null; this.ctx=new AC(); } if(this.ctx.state==='suspended') this.ctx.resume(); return this.ctx; }
  master(){
    if(this._master) return this._master;
    const ctx=this.ac(); if(!ctx) return null;
    const g=ctx.createGain(); g.gain.value=this.muted?0:this.vol; g.connect(ctx.destination); this._master=g; return g;
  }
  _noise(dur, filterFreq, q, gain, when){
    const ctx=this.ac(); if(!ctx) return;
    const len=Math.max(1,Math.floor(ctx.sampleRate*dur));
    const buf=ctx.createBuffer(1,len,ctx.sampleRate);
    const d=buf.getChannelData(0);
    for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*(1-i/len);
    const src=ctx.createBufferSource(); src.buffer=buf;
    const f=ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=filterFreq; f.Q.value=q;
    const g=ctx.createGain(); g.gain.setValueAtTime(gain,ctx.currentTime+when); g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+when+dur);
    src.connect(f); f.connect(g); g.connect(this.master());
    src.start(); src.stop(ctx.currentTime+dur+0.02);
  }
  clack(){
    const ctx=this.ac(); if(!ctx) return;
    this._noise(0.045, 1600, 1.2, 0.5, 0);
    const o=ctx.createOscillator(); o.type='square'; o.frequency.setValueAtTime(220,ctx.currentTime); o.frequency.exponentialRampToValueAtTime(60,ctx.currentTime+0.045);
    const g=ctx.createGain(); g.gain.setValueAtTime(0.25,ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.05);
    o.connect(g); g.connect(this.master()); o.start(); o.stop(ctx.currentTime+0.06);
  }
  space(){
    const ctx=this.ac(); if(!ctx) return;
    const o=ctx.createOscillator(); o.type='sine'; o.frequency.setValueAtTime(320,ctx.currentTime); o.frequency.exponentialRampToValueAtTime(55,ctx.currentTime+0.14);
    const g=ctx.createGain(); g.gain.setValueAtTime(0.7,ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.16);
    o.connect(g); g.connect(this.master()); o.start(); o.stop(ctx.currentTime+0.2);
    this._noise(0.08, 400, 0.8, 0.4, 0);
  }
  error(){
    const ctx=this.ac(); if(!ctx) return;
    const o=ctx.createOscillator(); o.type='sawtooth'; o.frequency.setValueAtTime(210,ctx.currentTime);
    const g=ctx.createGain(); g.gain.setValueAtTime(0.22,ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.18);
    o.connect(g); g.connect(this.master()); o.start(); o.stop(ctx.currentTime+0.2);
  }
  ding(){
    const ctx=this.ac(); if(!ctx) return;
    [1318.5, 1760, 2093].forEach((f,i)=>{
      const o=ctx.createOscillator(); o.type='sine'; o.frequency.value=f;
      const g=ctx.createGain(); const t=ctx.currentTime+i*0.09;
      g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.3,t+0.02); g.gain.exponentialRampToValueAtTime(0.001,t+0.7);
      o.connect(g); g.connect(this.master()); o.start(); o.stop(t+0.8);
    });
  }
  stamp(){
    const ctx=this.ac(); if(!ctx) return;
    this._noise(0.5, 900, 0.7, 0.5, 0);
    const o=ctx.createOscillator(); o.type='sine'; o.frequency.setValueAtTime(120,ctx.currentTime); o.frequency.exponentialRampToValueAtTime(40,ctx.currentTime+0.45);
    const g=ctx.createGain(); g.gain.setValueAtTime(0.8,ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.5);
    o.connect(g); g.connect(this.master()); o.start(); o.stop(ctx.currentTime+0.55);
  }
  setVolume(v){ this.vol=v; if(this._master && !this.muted) this._master.gain.value=v; }
  toggleMute(){ this.muted = !this.muted; if(this._master) this._master.gain.value = this.muted?0:this.vol; }
}
const sound = new SoundEngine();
const sfx = { clack:()=>sound.clack(), space:()=>sound.space(), error:()=>sound.error(), ding:()=>sound.ding(), stamp:()=>sound.stamp() };

/* ================= PWA service worker ================= */
if('serviceWorker' in navigator){
  window.addEventListener('load', ()=>{
    navigator.serviceWorker.register('sw.js').catch(()=>{});
  });
}
