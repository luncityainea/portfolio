'use strict';
/* Lessons page: stage tabs + lesson cards */
const lessonsStore = loadLS();
let binderStage = (lessonsStore.currentLesson && LESSON_MAP[lessonsStore.currentLesson])
  ? LESSON_MAP[lessonsStore.currentLesson].stage : 1;

function allStages(){
  return [...new Set(LESSONS.map(l=>l.stage))];
}
function selectLesson(id){
  updateStore({currentLesson:id, mode:'lessons'});
  window.location.href='trainer.html';
}
function buildBinder(){
  const tabsEl=document.getElementById('binderTabs');
  const cardsEl=document.getElementById('binderCards');
  const progress=(loadLS().progress||{});
  tabsEl.innerHTML='';
  allStages().forEach(st=>{
    const tab=document.createElement('button');
    tab.className='binder-tab'+(st===binderStage?' active':'');
    tab.textContent='Stage '+st;
    tab.addEventListener('click', ()=>{ binderStage=st; buildBinder(); });
    tabsEl.appendChild(tab);
  });
  cardsEl.innerHTML='';
  LESSONS.filter(l=>l.stage===binderStage).forEach(l=>{
    const passed=!!(progress[l.id] && progress[l.id].passed);
    const card=document.createElement('div');
    card.className='lesson-card'+(passed?' passed':'');
    const keys=[...new Set(l.keys)].filter(k=>k!=='shift');
    const h=document.createElement('h3');
    h.textContent=l.name;
    const meta=document.createElement('div');
    meta.className='keys';
    meta.textContent='Stage '+l.stage+' · '+(keys.length?keys.join(' '):'all keys');
    card.appendChild(h);
    card.appendChild(meta);
    if(passed){
      const stamp=document.createElement('div');
      stamp.className='stamp';
      stamp.textContent='Certified';
      card.appendChild(stamp);
    }
    const btn=document.createElement('button');
    btn.className='chip-btn';
    btn.textContent = passed ? 'Retake' : 'Practice';
    btn.addEventListener('click', ev=>{ ev.stopPropagation(); selectLesson(l.id); });
    card.appendChild(btn);
    card.addEventListener('click', ()=>selectLesson(l.id));
    cardsEl.appendChild(card);
  });
}
buildBinder();
