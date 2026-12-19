'use strict';
/* Custom text page */
const customArea=document.getElementById('customTextArea');
const customCount=document.getElementById('customCount');
const existing=(loadLS().customText||'');
if(existing && customArea) customArea.value=existing;

function updateCount(){
  const text=customArea?customArea.value:'';
  const words=text.trim()?text.trim().split(/\s+/).filter(Boolean).length:0;
  if(customCount) customCount.textContent=text.length+' characters · '+words+' words';
}
if(customArea){
  customArea.addEventListener('input', updateCount);
  customArea.focus();
}
updateCount();

const sampleBtn=document.getElementById('customSampleBtn');
if(sampleBtn){
  sampleBtn.addEventListener('click', ()=>{
    if(customArea){
      customArea.value='The Luntyping Institute builds precision machines for people who make words with their hands. Rhythm, release, and repetition turn ten fingers into a single instrument.';
      updateCount();
      customArea.focus();
    }
  });
}
const loadBtn=document.getElementById('customLoadBtn');
if(loadBtn){
  loadBtn.addEventListener('click', ()=>{
    const text=customArea?customArea.value.trim():'';
    if(!text){ if(customArea) customArea.focus(); return; }
    updateStore({customText:text, mode:'free', testMode:'custom'});
    window.location.href='trainer.html';
  });
}
const cancelBtn=document.getElementById('customCancelBtn');
if(cancelBtn){
  cancelBtn.addEventListener('click', ()=>{
    const data=loadLS();
    if(!(data.customText||'').trim()){
      updateStore({testMode:'timed', mode:'free'});
    }
    window.location.href='trainer.html';
  });
}
