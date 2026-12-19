'use strict';
/* Progress page: stats, history, certificate */
function fillProgress(){
  const data=loadLS();
  const results=Array.isArray(data.results)?data.results:[];
  const progress=data.progress||{};
  const passed=countPassed(progress);
  const unlocked=allLessonsPassed(progress);

  document.getElementById('statPassed').textContent=passed+' / '+LESSONS.length;
  document.getElementById('statTests').textContent=String(results.length);
  const bar=document.getElementById('progressBarFill');
  if(bar) bar.style.width=Math.round(passed/LESSONS.length*100)+'%';

  if(results.length){
    const avg=Math.round(results.reduce((a,r)=>a+r.netWpm,0)/results.length*10)/10;
    const peak=Math.max(...results.map(r=>r.netWpm));
    const acc=Math.round(results.reduce((a,r)=>a+r.accuracy,0)/results.length);
    document.getElementById('statAvgWpm').textContent=String(avg);
    document.getElementById('statPeakWpm').textContent=String(peak);
    document.getElementById('statAcc').textContent=acc+'%';
    document.getElementById('certAvgWpm').textContent=String(avg);
    document.getElementById('certPeakWpm').textContent=String(peak);
    document.getElementById('certAcc').textContent=acc+'%';
  } else {
    document.getElementById('statAvgWpm').textContent='--';
    document.getElementById('statPeakWpm').textContent='--';
    document.getElementById('statAcc').textContent='--';
    document.getElementById('certAvgWpm').textContent='--';
    document.getElementById('certPeakWpm').textContent='--';
    document.getElementById('certAcc').textContent='--';
  }
  const dates=results.map(r=>r.date).sort();
  document.getElementById('certDate').textContent=dates.length?dates[dates.length-1]:new Date().toISOString().slice(0,10);

  const tbody=document.getElementById('historyBody');
  if(tbody){
    tbody.innerHTML='';
    results.slice().reverse().slice(0,50).forEach(r=>{
      const tr=document.createElement('tr');
      [r.date, String(r.netWpm), String(r.rawWpm), Math.round(r.accuracy)+'%'].forEach(v=>{
        const td=document.createElement('td');
        td.textContent=v;
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    if(!results.length){
      const tr=document.createElement('tr');
      const td=document.createElement('td');
      td.colSpan=4;
      td.textContent='No tests recorded yet.';
      tr.appendChild(td);
      tbody.appendChild(tr);
    }
  }

  const cert=document.getElementById('certificateWrap');
  const locked=document.getElementById('certLocked');
  if(cert) cert.classList.toggle('hidden', !unlocked);
  if(locked) locked.classList.toggle('hidden', unlocked);
  return unlocked;
}
fillProgress();

const nameInput=document.getElementById('certName');
if(nameInput){
  nameInput.value=loadLS().name||'';
  nameInput.addEventListener('input', ()=>updateStore({name:nameInput.value}));
}
const printBtn=document.getElementById('printCertBtn');
if(printBtn) printBtn.addEventListener('click', ()=>window.print());
const demoBtn=document.getElementById('demoUnlockBtn');
if(demoBtn){
  demoBtn.addEventListener('click', ()=>{
    const data=loadLS();
    const progress=data.progress||{};
    LESSONS.forEach(l=>{
      const prev=progress[l.id];
      progress[l.id]={passed:true, bestWpm:(prev && prev.bestWpm)?prev.bestWpm:0};
    });
    updateStore({progress:progress});
    fillProgress();
  });
}
