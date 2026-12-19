'use strict';

/* ================= State ================= */
const store = loadLS();
const state = {
  mode: store.mode === 'free' ? 'free' : 'lessons',
  testMode: ['timed','word','custom'].includes(store.testMode) ? store.testMode : 'timed',
  duration: [15,30,60].includes(store.duration) ? store.duration : 30,
  wordTarget: [10,25,50].includes(store.wordTarget) ? store.wordTarget : 25,
  paperTheme: ['bond','legal','tractor'].includes(store.paperTheme) ? store.paperTheme : 'bond',
  muted: !!store.muted,
  volume: typeof store.volume === 'number' ? Math.min(1, Math.max(0, store.volume)) : 0.8,
  currentLesson: (store.currentLesson && LESSON_MAP[store.currentLesson]) ? store.currentLesson : 's1-fj',
  results: Array.isArray(store.results) ? store.results : [],
  progress: (store.progress && typeof store.progress === 'object') ? store.progress : {},
  customText: store.customText || '',
  text: null,
  typed: [],
  index: 0,
  shift: false,
  ended: false,
  started: false,
  startTime: null,
  timer: null,
  timerLeft: 30,
  lastResult: null,
  lastStats: null
};
function persist(){
  saveLS({
    progress: state.progress,
    results: state.results,
    paperTheme: state.paperTheme,
    muted: state.muted,
    volume: state.volume,
    duration: state.duration,
    wordTarget: state.wordTarget,
    testMode: state.testMode,
    mode: state.mode,
    currentLesson: state.currentLesson,
    customText: state.customText,
    name: store.name || ''
  });
}
sound.muted = state.muted;
sound.vol = state.volume;

/* ================= Keyboard map (e.code based) ================= */
const KEY_ROWS = [
 ['Backquote','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0','Minus','Equal','Backspace'],
 ['Tab','KeyQ','KeyW','KeyE','KeyR','KeyT','KeyY','KeyU','KeyI','KeyO','KeyP','BracketLeft','BracketRight','Backslash'],
 ['CapsLock','KeyA','KeyS','KeyD','KeyF','KeyG','KeyH','KeyJ','KeyK','KeyL','Semicolon','Quote','Enter'],
 ['ShiftLeft','KeyZ','KeyX','KeyC','KeyV','KeyB','KeyN','KeyM','Comma','Period','Slash','ShiftRight','Space']
];
const KEY_LABEL = {Backquote:'`',Minus:'-',Equal:'=',Tab:'Tab',CapsLock:'Caps',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',BracketLeft:'[',BracketRight:']',Backslash:'\\',ShiftLeft:'Shift',ShiftRight:'Shift',Enter:'Enter',Backspace:'⌫',Space:'Space'};
for(let i=1;i<=9;i++) KEY_LABEL['Digit'+i]=String(i);
KEY_LABEL['Digit0']='0';

const KEY_CHAR = {Backquote:'`',Minus:'-',Equal:'='};
for(let i=1;i<=9;i++) KEY_CHAR['Digit'+i]=String(i);
KEY_CHAR['Digit0']='0';
'QWERTYUIOP'.split('').forEach(c=>{ KEY_CHAR['Key'+c]=c.toLowerCase(); });
'ASDFGHJKL'.split('').forEach(c=>{ KEY_CHAR['Key'+c]=c.toLowerCase(); });
['Semicolon','Quote','Comma','Period','Slash','Backslash','BracketLeft','BracketRight'].forEach((k,i)=>{
  KEY_CHAR[k]=[';',"'",',','.','/','\\','[',']'][i];
});

const SHIFTED_CHARS = {"!":"1","@":"2","#":"3","$":"4","%":"5","^":"6","&":"7","*":"8","(":"9",")":"0","_":"-","+":"=","{":"[","}":"]","|":"\\",":":";","\"":"'",'<':',','>':'.','?':'/','~':'`'};
const UNSHIFTED_TO_SHIFTED = {};
Object.keys(SHIFTED_CHARS).forEach(ch=>{ UNSHIFTED_TO_SHIFTED[SHIFTED_CHARS[ch]] = ch; });

const CHAR_TO_CODE = {};
Object.keys(KEY_CHAR).forEach(code=>{ CHAR_TO_CODE[KEY_CHAR[code]] = code; });
Object.keys(SHIFTED_CHARS).forEach(ch=>{ const b=SHIFTED_CHARS[ch]; if(CHAR_TO_CODE[b]) CHAR_TO_CODE[ch]=CHAR_TO_CODE[b]; });
'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach(ch=>{ CHAR_TO_CODE[ch]='Key'+ch; });
CHAR_TO_CODE[' ']='Space';
CHAR_TO_CODE['\n']='Enter';
CHAR_TO_CODE['\t']='Tab';

function codeForChar(c){
  if(!c) return null;
  if(CHAR_TO_CODE[c]) return CHAR_TO_CODE[c];
  if(c>='A' && c<='Z') return 'Key'+c;
  const low=c.toLowerCase();
  if(CHAR_TO_CODE[low]) return CHAR_TO_CODE[low];
  const base=SHIFTED_CHARS[c];
  if(base && CHAR_TO_CODE[base]) return CHAR_TO_CODE[base];
  return null;
}
function needsShift(c){
  return (c>='A' && c<='Z') || SHIFTED_CHARS[c] !== undefined;
}

const ZONE_BY_CODE = {
  Digit1:'lp',KeyQ:'lp',KeyA:'lp',KeyZ:'lp',
  Digit2:'lr',KeyW:'lr',KeyS:'lr',KeyX:'lr',
  Digit3:'lm',KeyE:'lm',KeyD:'lm',KeyC:'lm',
  Digit4:'li',Digit5:'li',KeyR:'li',KeyF:'li',KeyT:'li',KeyG:'li',KeyV:'li',KeyB:'li',
  Digit6:'ri',Digit7:'ri',KeyY:'ri',KeyU:'ri',KeyH:'ri',KeyJ:'ri',KeyN:'ri',KeyM:'ri',
  Digit8:'rm',KeyI:'rm',KeyK:'rm',Comma:'rm',
  Digit9:'rr',KeyO:'rr',KeyL:'rr',Period:'rr',
  Digit0:'rp',Minus:'rp',Equal:'rp',KeyP:'rp',Semicolon:'rp',Quote:'rp',BracketLeft:'rp',BracketRight:'rp',Backslash:'rp',Slash:'rp',Enter:'rp',ShiftRight:'rp',
  Space:'thumb',Tab:'other',CapsLock:'other',ShiftLeft:'other',Backspace:'other'
};

const FINGERS = {
  a:'Left Pinky',s:'Left Ring',d:'Left Middle',f:'Left Index',g:'Left Index',
  q:'Left Pinky',w:'Left Ring',e:'Left Middle',r:'Left Index',t:'Left Index',
  z:'Left Pinky',x:'Left Ring',c:'Left Middle',v:'Left Index',b:'Left Index',
  h:'Right Index',j:'Right Index',n:'Right Index',u:'Right Index',y:'Right Index',
  k:'Right Middle',m:'Right Middle',i:'Right Middle',',':'Right Middle',
  l:'Right Ring',o:'Right Ring','.':'Right Ring',
  ';':'Right Pinky',p:'Right Pinky','/':'Right Pinky',"'":'Right Pinky','[':'Right Pinky',']':'Right Pinky','\\':'Right Pinky','-':'Right Pinky','=':'Right Pinky','`':'Right Pinky',
  '1':'Left Pinky','2':'Left Ring','3':'Left Middle','4':'Left Index','5':'Left Index',
  '6':'Right Index','7':'Right Index','8':'Right Middle','9':'Right Ring','0':'Right Pinky',
  ' ':'Thumb','\n':'Right Pinky'
};
function fingerForChar(c){
  if(!c) return '—';
  if(FINGERS[c]) return FINGERS[c];
  const low=c.toLowerCase();
  if(FINGERS[low]) return FINGERS[low];
  const base=SHIFTED_CHARS[c];
  if(base && FINGERS[base]) return FINGERS[base];
  return '—';
}

/* ================= DOM refs ================= */
const $ = id => document.getElementById(id);
const paperEl = $('paper');
const paperCharsEl = $('paperChars');
const wpmOut = $('wpmOut');
const timerOut = $('timerOut');
const accOut = $('accOut');
const fingerHintEl = $('fingerHint');
const keyboardDeck = document.querySelector('.keyboard-deck');
const receipt = $('receipt');
const zoneToggle = $('zoneToggle');
const lessonBanner = $('lessonBanner');
const lessonBannerText = $('lessonBannerText');

const keyEls = {};
function expectedChar(){
  return (state.text && state.index < state.text.length) ? state.text[state.index] : null;
}
function flashKeyForInput(code, ok){
  const el = keyEls[code];
  if(!el) return;
  const cls = ok===false ? 'key--miss' : 'key--hit';
  el.classList.add(cls);
  setTimeout(()=>el.classList.remove(cls), 160);
}
function onVirtualKey(k){
  if(k==='Backspace'){ flashKeyForInput(k,null); backspace(); return; }
  if(k==='Space'){ flashKeyForInput(k, expectedChar()===' '); typeChar(' '); return; }
  if(k==='ShiftLeft' || k==='ShiftRight'){ state.shift=true; flashKeyForInput(k,null); return; }
  if(k==='Enter'){
    flashKeyForInput(k, expectedChar()==='\n');
    if(expectedChar()==='\n') typeChar('\n');
    else if(state.ended) handleEject();
    return;
  }
  if(k==='Tab' || k==='CapsLock'){ flashKeyForInput(k,null); return; }
  const base = KEY_CHAR[k];
  if(!base) return;
  let ch = base;
  if(state.shift){
    if(UNSHIFTED_TO_SHIFTED[base]) ch = UNSHIFTED_TO_SHIFTED[base];
    else if(/[a-z]/.test(base)) ch = base.toUpperCase();
  }
  flashKeyForInput(k, ch===expectedChar());
  typeChar(ch);
}
function buildKeyboard2(){
  const host = document.querySelector('.keyboard-deck');
  host.innerHTML='';
  const wide = ['Tab','CapsLock','ShiftLeft','ShiftRight','Enter','Backspace'];
  KEY_ROWS.forEach(row=>{
    const div=document.createElement('div');
    div.className='key-row';
    row.forEach(k=>{
      const el=document.createElement('span');
      el.className='key';
      el.dataset.key=k;
      if(ZONE_BY_CODE[k]) el.dataset.zone=ZONE_BY_CODE[k];
      el.textContent = KEY_LABEL[k]!==undefined ? KEY_LABEL[k] : k.replace(/^Key/,'');
      if(k==='KeyF' || k==='KeyJ') el.classList.add('homing');
      if(wide.includes(k)) el.classList.add('wide');
      if(k==='Space') el.classList.add('space-key');
      el.addEventListener('pointerdown', e=>{ e.preventDefault(); onVirtualKey(k); });
      if(k==='ShiftLeft' || k==='ShiftRight'){
        el.addEventListener('pointerup', ()=>{ state.shift=false; });
        el.addEventListener('pointerleave', ()=>{ state.shift=false; });
      }
      div.appendChild(el);
      keyEls[k]=el;
    });
    host.appendChild(div);
  });
}

/* ================= Typing state ================= */
function wordEndOffset(text, n){
  const re=/\S+/g;
  let m, c=0;
  while((m=re.exec(text))!==null){ c++; if(c===n) return m.index + m[0].length; }
  return null;
}
function checkWordCount(){
  if(state.testMode!=='word' || state.mode!=='free') return;
  const end = wordEndOffset(state.text, state.wordTarget);
  if(end!==null && state.index>=end){ finishTest(); }
}
function stopTimer(){
  if(state.timer){ clearInterval(state.timer); state.timer=null; }
}
function tickTimer(){
  if(state.testMode!=='timed' || state.mode!=='free') return;
  state.timerLeft--;
  if(state.timerLeft<=0){
    state.timerLeft=0;
    timerOut.textContent='0';
    stopTimer();
    finishTest();
    return;
  }
  timerOut.textContent=String(state.timerLeft);
  updateReadouts();
}
function ensureStarted(){
  if(state.started || state.ended) return;
  state.started=true;
  state.startTime=performance.now();
  if(state.mode==='free' && state.testMode==='timed' && state.duration>0){
    stopTimer();
    state.timerLeft=state.duration;
    timerOut.textContent=String(state.timerLeft);
    state.timer=setInterval(tickTimer,1000);
  }
}
function startTest(text){
  stopTimer();
  state.text=text;
  state.typed=[];
  state.index=0;
  state.ended=false;
  state.started=false;
  state.startTime=null;
  state.timerLeft=state.duration;
  receipt.classList.add('hidden');
  timerOut.textContent = (state.mode==='free' && state.testMode==='timed') ? String(state.timerLeft) : '--';
  renderPaper();
  updateActiveKey();
  updateFingerHint();
  updateReadouts();
}
function loadCurrentText(){
  let t=null;
  if(state.mode==='lessons'){
    t = LESSON_MAP[state.currentLesson] ? LESSON_MAP[state.currentLesson].text : LESSONS[0].text;
  } else if(state.testMode==='timed'){
    t = PASSAGES[Math.floor(Math.random()*PASSAGES.length)];
  } else if(state.testMode==='word'){
    const n=state.wordTarget;
    const words=[];
    for(let i=0;i<n;i++) words.push(WORD_POOL[Math.floor(Math.random()*WORD_POOL.length)]);
    t=words.join(' ');
  } else {
    t=(state.customText||'').trim();
    if(!t){ window.location.href='custom.html'; return; }
  }
  if(!t){ return; }
  startTest(t);
}
function typeChar(c){
  if(state.ended || state.text===null) return;
  ensureStarted();
  const expected=state.text[state.index];
  const correct = c===expected;
  state.typed.push(c);
  state.index++;
  if(!correct){ sfx.error(); }
  else if(c==='\n'){ sfx.ding(); }
  else if(c===' '){ sfx.space(); }
  else { sfx.clack(); }
  renderPaper();
  updateActiveKey();
  updateFingerHint();
  updateReadouts();
  if(state.index>=state.text.length){ finishTest(); return; }
  checkWordCount();
}
function backspace(){
  if(state.ended || state.index===0) return;
  state.typed.pop();
  state.index--;
  renderPaper();
  updateActiveKey();
  updateFingerHint();
  updateReadouts();
}
function renderPaper(){
  let html='';
  const len=state.text?state.text.length:0;
  for(let i=0;i<len;i++){
    let cls='t-upcoming';
    if(i<state.typed.length){
      if(state.typed[i]===state.text[i]){ cls='t-correct'; }
      else{
        cls='t-incorrect';
        if(state.text[i]===' '||state.typed[i]===' ') cls+=' t-space-err';
      }
    } else if(i===state.typed.length){
      cls='t-active';
    }
    html+='<span class="'+cls+'">'+escapeHtml(state.text[i])+'</span>';
  }
  paperCharsEl.innerHTML=html;
}
function escapeHtml(s){ return s.replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
function displayChar(c){
  if(c===' ') return '␣';
  if(c==='\n') return '⏎';
  if(c==='\t') return '⇥';
  return c;
}

/* ================= Stats / receipt ================= */
function computeStats(){
  const totalChars=state.text?state.text.length:0;
  const typedCount=state.typed.length;
  let correct=0,incorrect=0;
  const keyErr={};
  for(let i=0;i<typedCount;i++){
    if(state.typed[i]===state.text[i]){ correct++; }
    else{
      incorrect++;
      const k=state.text[i]!==undefined?state.text[i]:state.typed[i];
      keyErr[k]=(keyErr[k]||0)+1;
    }
  }
  const missed=totalChars-typedCount;
  const accuracy=typedCount? (correct/typedCount*100) : 100;
  let elapsed=1;
  if(state.startTime){ elapsed=Math.max(0.1,(performance.now()-state.startTime)/1000); }
  else if(state.mode==='free' && state.testMode==='timed'){ elapsed=Math.max(0.1,state.duration); }
  const minutes=elapsed/60;
  const netWpm=Math.max(0,(correct/5)/minutes);
  const rawWpm=Math.max(0,(typedCount/5)/minutes);
  const weakKeys=Object.keys(keyErr).sort((a,b)=>keyErr[b]-keyErr[a]).slice(0,3);
  return {totalChars,correct,incorrect,missed,accuracy,netWpm,rawWpm,weakKeys,elapsed};
}
function recordResult(){
  const s=computeStats();
  state.lastStats=s;
  const res={netWpm:Math.round(s.netWpm*10)/10, rawWpm:Math.round(s.rawWpm*10)/10, accuracy:Math.round(s.accuracy*100)/100, date:new Date().toISOString().slice(0,10)};
  state.results.push(res);
  state.lastResult=res;
  if(state.mode==='lessons'){
    const lesson=LESSON_MAP[state.currentLesson];
    if(lesson && s.accuracy>=PASS_THRESHOLD){
      const prev=state.progress[lesson.id];
      state.progress[lesson.id]={passed:true, bestWpm:Math.max(prev&&prev.bestWpm?prev.bestWpm:0, res.rawWpm)};
    }
  }
  persist();
  showReceipt(res,s);
}
function showReceipt(res,s){
  $('rNetWpm').textContent=res.netWpm;
  $('rRawWpm').textContent=res.rawWpm;
  $('rAccuracy').textContent=Math.round(res.accuracy)+'%';
  $('rCorrect').textContent=s.correct;
  $('rIncorrect').textContent=s.incorrect;
  $('rMissed').textContent=s.missed;
  $('rWeak1').textContent=s.weakKeys[0]!==undefined?displayChar(s.weakKeys[0]):'-';
  $('rWeak2').textContent=s.weakKeys[1]!==undefined?displayChar(s.weakKeys[1]):'-';
  $('rWeak3').textContent=s.weakKeys[2]!==undefined?displayChar(s.weakKeys[2]):'-';
  receipt.classList.remove('hidden');
}
function finishTest(){
  if(state.ended) return;
  stopTimer();
  state.ended=true;
  recordResult();
  if(state.mode==='lessons' && state.lastStats && state.lastStats.accuracy>=PASS_THRESHOLD){
    sfx.stamp();
  }
  updateReadouts();
}
function practiceWeak(){
  const weak=(state.lastStats && state.lastStats.weakKeys) || [];
  let chars=weak.filter(c=>c!==' ' && c!=='\n' && c!=='\t');
  if(!chars.length) chars=['f','j'];
  const seq=chars.join(' ');
  const reps=Math.max(3, Math.ceil(18/Math.max(1,seq.length)));
  state.customText=Array(reps).fill(seq).join(' ');
  receipt.classList.add('hidden');
  setMode('free','custom');
}

/* ================= Active key / finger / readouts ================= */
function updateActiveKey(){
  document.querySelectorAll('.key.key--active').forEach(k=>k.classList.remove('key--active'));
  if(!state.text || state.index>=state.text.length) return;
  const c=state.text[state.index];
  const code=codeForChar(c);
  if(code && keyEls[code]) keyEls[code].classList.add('key--active');
  if(needsShift(c) && code){
    const zone=ZONE_BY_CODE[code]||'';
    const shiftCode = zone.charAt(0)==='r' ? 'ShiftLeft' : 'ShiftRight';
    if(keyEls[shiftCode]) keyEls[shiftCode].classList.add('key--active');
  }
}
function updateFingerHint(){
  if(!fingerHintEl) return;
  const c=expectedChar();
  fingerHintEl.textContent = c===null ? '—' : fingerForChar(c);
}
function updateReadouts(){
  if(state.ended && state.lastResult){
    wpmOut.textContent=String(Math.round(state.lastResult.netWpm));
    accOut.textContent=Math.round(state.lastResult.accuracy)+'%';
  } else if(state.started){
    const s=computeStats();
    wpmOut.textContent=String(Math.round(s.netWpm));
    accOut.textContent=Math.round(s.accuracy)+'%';
  } else {
    wpmOut.textContent='--';
    accOut.textContent='--';
  }
  if(state.mode==='free' && state.testMode==='timed'){
    timerOut.textContent=String(Math.max(0,state.timerLeft));
  } else {
    timerOut.textContent='--';
  }
}

/* ================= Mode handling ================= */
function syncModeUI(){
  document.querySelectorAll('.mode-group .chip-btn').forEach(b=>{
    b.classList.toggle('active',
      (b.id==='modeTimed' && state.testMode==='timed') ||
      (b.id==='modeWord' && state.testMode==='word') ||
      (b.id==='modeCustom' && state.testMode==='custom'));
  });
  if(lessonBanner){
    const isLesson = state.mode==='lessons';
    lessonBanner.classList.toggle('hidden', !isLesson);
    if(isLesson && lessonBannerText){
      const l=LESSON_MAP[state.currentLesson];
      lessonBannerText.textContent = l ? ('Lesson: '+l.name+' — Stage '+l.stage) : '';
    }
  }
}
function setMode(mode, testMode, shouldLoad){
  if(mode) state.mode=mode;
  if(testMode) state.testMode=testMode;
  syncModeUI();
  persist();
  if(shouldLoad!==false) loadCurrentText();
}

/* ================= Volume knob ================= */
function setVolumeUI(v, persistIt){
  v=Math.min(1, Math.max(0, v));
  state.volume=v;
  sound.setVolume(v);
  const knob=$('volumeKnob');
  if(knob){
    knob.style.transform='rotate('+(-135+v*270)+'deg)';
    knob.setAttribute('aria-valuenow', String(Math.round(v*100)));
  }
  if(persistIt!==false) persist();
}
function bindVolumeKnob(){
  const knob=$('volumeKnob');
  if(!knob) return;
  let dragging=false, startY=0, startV=0;
  knob.addEventListener('pointerdown', e=>{
    dragging=true; startY=e.clientY; startV=state.volume;
    try{ knob.setPointerCapture(e.pointerId); }catch(err){}
    e.preventDefault();
  });
  knob.addEventListener('pointermove', e=>{
    if(!dragging) return;
    setVolumeUI(startV + (startY-e.clientY)/150, false);
  });
  const endDrag=()=>{ if(dragging){ dragging=false; persist(); } };
  knob.addEventListener('pointerup', endDrag);
  knob.addEventListener('pointercancel', endDrag);
  knob.addEventListener('wheel', e=>{
    e.preventDefault();
    setVolumeUI(state.volume + (e.deltaY<0?0.05:-0.05));
  }, {passive:false});
  knob.addEventListener('keydown', e=>{
    if(e.key==='ArrowUp'||e.key==='ArrowRight'){ e.preventDefault(); setVolumeUI(state.volume+0.05); }
    else if(e.key==='ArrowDown'||e.key==='ArrowLeft'){ e.preventDefault(); setVolumeUI(state.volume-0.05); }
    else if(e.key==='Home'){ e.preventDefault(); setVolumeUI(0); }
    else if(e.key==='End'){ e.preventDefault(); setVolumeUI(1); }
  });
}

/* ================= Events ================= */
function handleEject(){
  receipt.classList.add('hidden');
  if(state.mode==='lessons'){
    const idx=LESSONS.findIndex(l=>l.id===state.currentLesson);
    if(idx>=0 && idx<LESSONS.length-1){
      state.currentLesson=LESSONS[idx+1].id;
      persist();
      syncModeUI();
    }
  }
  loadCurrentText();
}
function bindEvents(){
  document.getElementById('modeTimed').addEventListener('click', ()=>setMode('free','timed'));
  document.getElementById('modeWord').addEventListener('click', ()=>setMode('free','word'));
  document.getElementById('modeCustom').addEventListener('click', ()=>{
    updateStore({mode:'free', testMode:'custom'});
    window.location.href='custom.html';
  });
  document.getElementById('timedDur').addEventListener('change', e=>{
    state.duration=parseInt(e.target.value,10)||30;
    persist();
    if(state.mode==='free' && state.testMode==='timed') loadCurrentText();
  });
  document.getElementById('wordCount').addEventListener('change', e=>{
    state.wordTarget=parseInt(e.target.value,10)||25;
    persist();
    if(state.mode==='free' && state.testMode==='word') loadCurrentText();
  });
  document.querySelectorAll('.paper-group .paper-chip').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      document.querySelectorAll('.paper-group .paper-chip').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      state.paperTheme=btn.dataset.theme;
      paperEl.className='paper paper--'+state.paperTheme;
      persist();
    });
  });
  $('muteSwitch').addEventListener('click', ()=>{
    sound.toggleMute();
    state.muted=sound.muted;
    $('muteSwitch').classList.toggle('active', state.muted);
    persist();
  });
  $('ejectBtn').addEventListener('click', handleEject);
  zoneToggle.addEventListener('click', ()=>{
    const on=!keyboardDeck.classList.contains('zone-on');
    keyboardDeck.classList.toggle('zone-on', on);
    zoneToggle.textContent=on?'Zone Accents ON':'Zone Accents OFF';
  });
  const practiceWeakBtn=$('practiceWeakBtn');
  if(practiceWeakBtn) practiceWeakBtn.addEventListener('click', practiceWeak);
  const receiptCloseBtn=$('receiptCloseBtn');
  if(receiptCloseBtn) receiptCloseBtn.addEventListener('click', ()=>receipt.classList.add('hidden'));
  document.addEventListener('click', e=>{
    const b = e.target && e.target.closest ? e.target.closest('button') : null;
    if(b) b.blur();
  });
  bindVolumeKnob();
  document.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp);
}
function onKeyDown(e){
  const target=e.target;
  const tag=target && target.tagName;
  if(tag==='INPUT' || tag==='TEXTAREA' || tag==='SELECT' || (target && target.isContentEditable)) return;
  const code=e.code||'';
  const expected=expectedChar();
  if(e.key==='Tab'){ e.preventDefault(); flashKeyForInput('Tab',null); handleEject(); return; }
  if(code==='Backspace' || e.key==='Backspace'){
    e.preventDefault();
    flashKeyForInput('Backspace',null);
    backspace();
    return;
  }
  if(e.key==='Enter' || code==='Enter' || code==='NumpadEnter'){
    e.preventDefault();
    flashKeyForInput('Enter', expected==='\n');
    if(expected==='\n') typeChar('\n');
    else if(state.ended) handleEject();
    return;
  }
  if(e.key==='Escape'){ receipt.classList.add('hidden'); return; }
  if(code==='ShiftLeft' || code==='ShiftRight' || e.key==='Shift'){
    state.shift=true;
    flashKeyForInput((code==='ShiftLeft'||code==='ShiftRight')?code:'ShiftLeft', null);
    return;
  }
  if(e.repeat) return;
  if(e.ctrlKey || e.metaKey || e.altKey) return;
  if(code==='Space' || e.key===' '){
    e.preventDefault();
    flashKeyForInput('Space', expected===' ');
    typeChar(' ');
    return;
  }
  if(e.key && e.key.length===1){
    e.preventDefault();
    flashKeyForInput(code, e.key===expected);
    typeChar(e.key);
    return;
  }
  if(keyEls[code]) flashKeyForInput(code,null);
}
function onKeyUp(e){
  if(e.key==='Shift' || e.code==='ShiftLeft' || e.code==='ShiftRight') state.shift=false;
}

/* ================= Init ================= */
buildKeyboard2();
paperEl.className='paper paper--'+state.paperTheme;
document.querySelectorAll('.paper-group .paper-chip').forEach(b=>{
  b.classList.toggle('active', b.dataset.theme===state.paperTheme);
});
$('timedDur').value=String(state.duration);
$('wordCount').value=String(state.wordTarget);
$('muteSwitch').classList.toggle('active', state.muted);
keyboardDeck.classList.add('zone-on');
zoneToggle.textContent='Zone Accents ON';
if(!LESSON_MAP[state.currentLesson]) state.currentLesson=LESSONS[0].id;
syncModeUI();
loadCurrentText();
bindEvents();
setVolumeUI(state.volume, false);
updateReadouts();
