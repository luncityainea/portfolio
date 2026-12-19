'use strict';
/* Home page: summary stats + continue button */
function fillHome(){
  const data=loadLS();
  const results=Array.isArray(data.results)?data.results:[];
  const progress=data.progress||{};
  const passed=countPassed(progress);
  document.getElementById('homePassed').textContent=passed+' / '+LESSONS.length;
  document.getElementById('homeTests').textContent=String(results.length);
  if(results.length){
    const avg=Math.round(results.reduce((a,r)=>a+r.netWpm,0)/results.length*10)/10;
    const peak=Math.max(...results.map(r=>r.netWpm));
    const acc=Math.round(results.reduce((a,r)=>a+r.accuracy,0)/results.length);
    document.getElementById('homeAvgWpm').textContent=String(avg);
    document.getElementById('homePeakWpm').textContent=String(peak);
    document.getElementById('homeAcc').textContent=acc+'%';
    const last=results[results.length-1];
    document.getElementById('homeLast').textContent=last.netWpm+' WPM · '+Math.round(last.accuracy)+'% · '+last.date;
  } else {
    document.getElementById('homeAvgWpm').textContent='--';
    document.getElementById('homePeakWpm').textContent='--';
    document.getElementById('homeAcc').textContent='--';
    document.getElementById('homeLast').textContent='No tests yet';
  }
  const next=LESSON_MAP[nextLessonId(progress)];
  const label=document.getElementById('continueLabel');
  if(label) label.textContent = next ? ('Continue: '+next.name) : 'Open Trainer';
}
fillHome();
const continueBtn=document.getElementById('continueBtn');
if(continueBtn){
  continueBtn.addEventListener('click', ()=>{
    const progress=loadLS().progress||{};
    updateStore({currentLesson:nextLessonId(progress), mode:'lessons'});
    window.location.href='trainer.html';
  });
}
