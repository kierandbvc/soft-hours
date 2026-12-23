// The new UI calls the preserved Soft Hours audio engines in audio-engine.js.
const cards = [...document.querySelectorAll('.card[data-sound]')];
const statusEl = document.getElementById('status');
const masterSlider = document.getElementById('master-vol');
const pauseAllBtn = document.getElementById('pause-all-btn');
const transportIcon = document.getElementById('transport-icon');
const synthMap = { brown: makeBrownNoise, thunder: makeThunder, train: makeTrain, rain: makeRain, fire: makeFire };
const localSounds = new Set(['rain','fire','train','thunder']);
const labels = {rain:'Rain',thunder:'Thunderstorm',fire:'Crackling Fire',brown:'Brown Noise',train:'Railroad'};
const VOLUME_STORAGE_PREFIX = 'softHoursVolume:';
const ATMOSPHERE_STORAGE = {season:'softHoursAtmosphereSeason',decor:'softHoursAtmosphereDecor'};
const SEASON_LABELS = {spring:'Spring',summer:'Summer',autumn:'Autumn',winter:'Winter'};
const CELEBRATION_LABELS = {samhain:'Samhain',yule:'Midwinter',imbolc:'Imbolc',ostara:'Spring Equinox',beltane:'Beltane',litha:'Midsummer',lughnasadh:'Lughnasadh',mabon:'Harvest Home'};
let isPaused = false;
function syncSliderFill(input){
 const ratio=Number(input.value)/100;input.style.setProperty('--fill',input.value+'%');
 input.parentElement.style.setProperty('--fill-ratio',String(ratio));
}
function restoreStoredVolume(sound,slider){
 try{const saved=localStorage.getItem(VOLUME_STORAGE_PREFIX+sound);if(saved!==null){const value=Number(saved);if(Number.isFinite(value)&&value>=0&&value<=100)slider.value=String(value)}}catch(e){}
}
function saveStoredVolume(sound,slider){try{localStorage.setItem(VOLUME_STORAGE_PREFIX+sound,slider.value)}catch(e){}}
function storedAtmosphereChoice(key,allowed,fallback){try{const value=localStorage.getItem(key);return allowed.includes(value)?value:fallback}catch(e){return fallback}}
let seasonChoice=storedAtmosphereChoice(ATMOSPHERE_STORAGE.season,['auto','spring','summer','autumn','winter'],'auto');
let decorChoice=storedAtmosphereChoice(ATMOSPHERE_STORAGE.decor,['auto','none'],'auto');
function automaticAtmosphere(now){
 const month=now.getMonth(),day=now.getDate(),md=month*100+day;
 const season=month>=2&&month<=4?'spring':month>=5&&month<=7?'summer':month>=8&&month<=10?'autumn':'winter';
 // Preserve the existing date windows without reinterpretation.
 const sabbat=md>=917&&md<=1001?'samhain':md>=1107&&md<=1122?'yule':md>=19&&md<=103?'imbolc':
 md>=207&&md<=221?'ostara':md>=317&&md<=402?'beltane':md>=507&&md<=522?'litha':
 md>=618&&md<=702?'lughnasadh':md>=808&&md<=823?'mabon':null;
 return {season,sabbat};
}
function currentAtmosphere(now){
 const auto=automaticAtmosphere(now||new Date());
 return {season:seasonChoice==='auto'?auto.season:seasonChoice,sabbat:decorChoice==='none'?null:auto.sabbat};
}
const atmospherePanel=document.getElementById('atmosphere-panel'),atmosphereTrigger=document.getElementById('atmosphere-trigger');
const atmosphereControls=document.getElementById('atmosphere-controls'),seasonSelect=document.getElementById('season-override'),decorSelect=document.getElementById('decor-override');
const seasonLabel=document.getElementById('season-label'),seasonBranch=document.getElementById('season-branch'),seasonSprig=document.getElementById('season-sprig'),bottomBranch=document.getElementById('bottom-branch');
function applyAtmosphere(){
 const {season,sabbat}=currentAtmosphere();
 document.body.dataset.season=season;document.body.dataset.decor=decorChoice;
 seasonLabel.textContent=SEASON_LABELS[season];
 atmosphereTrigger.setAttribute('aria-label','Atmosphere, '+SEASON_LABELS[season]);
 atmosphereTrigger.title=sabbat?CELEBRATION_LABELS[sabbat]:'Choose season and decorations';
 const src='assets/reverie/'+season+'.png';
 if(seasonBranch.getAttribute('src')!==src)seasonBranch.setAttribute('src',src);
 if(seasonSprig.getAttribute('src')!==src)seasonSprig.setAttribute('src',src);
 if(bottomBranch.getAttribute('src')!==src)bottomBranch.setAttribute('src',src);
 seasonSelect.querySelectorAll('input').forEach(input=>{input.checked=input.value===seasonChoice});
 decorSelect.value=decorChoice;
}
function setAtmosphereOpen(open,focus=false){atmosphereControls.hidden=!open;atmosphereTrigger.setAttribute('aria-expanded',String(open));if(focus)atmosphereTrigger.focus()}
atmosphereTrigger.addEventListener('click',()=>setAtmosphereOpen(atmosphereControls.hidden));
seasonSelect.addEventListener('change',e=>{seasonChoice=e.target.value;try{localStorage.setItem(ATMOSPHERE_STORAGE.season,seasonChoice)}catch(e){}applyAtmosphere()});
decorSelect.addEventListener('change',()=>{decorChoice=decorSelect.value;try{localStorage.setItem(ATMOSPHERE_STORAGE.decor,decorChoice)}catch(e){}applyAtmosphere()});
document.addEventListener('click',e=>{if(!atmosphereControls.hidden&&!atmospherePanel.contains(e.target))setAtmosphereOpen(false,atmosphereControls.contains(document.activeElement))});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!atmosphereControls.hidden){e.preventDefault();setAtmosphereOpen(false,true)}});
atmospherePanel.addEventListener('focusout',e=>{if(e.relatedTarget&&!atmospherePanel.contains(e.relatedTarget))setAtmosphereOpen(false)});
applyAtmosphere();
setInterval(applyAtmosphere,60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)applyAtmosphere()});
function activeSounds(){return cards.filter(c=>c.classList.contains('active'))}
function setMasterGain(target){if(_masterGain&&ctx)_masterGain.gain.setTargetAtTime(target,ctx.currentTime,.05)}
function refreshUI(){
 const active=activeSounds();
 if(!active.length){isPaused=false;setMasterGain(masterVol)}
 for(const card of cards){
  const sound=card.dataset.sound,selected=card.classList.contains('active'),btn=card.querySelector('.card-hit'),slider=card.querySelector('input');
  btn.setAttribute('aria-pressed',String(selected));btn.setAttribute('aria-label','Turn '+labels[sound]+(selected?' off':' on'));
  card.classList.toggle('art-paused',selected&&isPaused);
  card.classList.toggle('art-muted',selected&&(Number(slider.value)===0||masterVol===0));
 }
 pauseAllBtn.disabled=active.length===0;
 pauseAllBtn.title=!active.length?'Activate a sound first':isPaused?'Resume all sounds':'Pause all sounds';
 pauseAllBtn.setAttribute('aria-label',pauseAllBtn.title);
 transportIcon.className='transport-icon '+(active.length&&!isPaused?'pause':'play');
 masterSlider.parentElement.classList.toggle('is-playing',active.length>0&&!isPaused&&masterVol>0);
 const names=active.map(c=>labels[c.dataset.sound]);
 statusEl.textContent=!names.length?'No sounds playing':isPaused?'Paused · '+names.join(' · '):masterVol===0?'Muted · '+names.join(' · '):names.join(' · ');
 const audible=sound=>active.some(c=>c.dataset.sound===sound&&Number(c.querySelector('input').value)>0)&&!isPaused&&masterVol>0;
 document.body.dataset.weather=audible('thunder')?'thunder':audible('rain')?'rain':'clear';
}
restoreStoredVolume('master',masterSlider);
masterVol=Number(masterSlider.value)/100;syncSliderFill(masterSlider);
masterSlider.addEventListener('input',()=>{syncSliderFill(masterSlider);saveStoredVolume('master',masterSlider);masterVol=Number(masterSlider.value)/100;if(!isPaused){setMasterGain(masterVol);updateAudioElVolumes()}refreshUI()});
pauseAllBtn.addEventListener('click',()=>{
 if(!activeSounds().length)return;
 isPaused=!isPaused;
 if(isPaused){setMasterGain(0);for(const engine of Object.values(engines))if(engine.isAudioEl)engine.el.pause()}
 else{ensureCtx();setMasterGain(masterVol);updateAudioElVolumes();for(const engine of Object.values(engines))if(engine.isAudioEl)engine.el.play().catch(()=>{})}
 refreshUI();
});
for(const card of cards){
 const sound=card.dataset.sound,btn=card.querySelector('.card-hit'),slider=card.querySelector('input');
 restoreStoredVolume(sound,slider);syncSliderFill(slider);
 btn.addEventListener('click',()=>{
  try{
   if(card.classList.contains('active')){
    if(engines[sound]){engines[sound].stop();delete engines[sound]}
    card.classList.remove('active');
   }else{
    ensureCtx();if(isPaused)setMasterGain(0);
    const vol=Number(slider.value)/100;
    engines[sound]=localSounds.has(sound)?makeLocalAudio(sound,vol):synthMap[sound](vol);
    card.classList.add('active');
    if(isPaused&&engines[sound].isAudioEl)engines[sound].el.pause();
   }
   refreshUI();
  }catch(e){console.error('Soft Hours: unable to start '+sound,e);statusEl.textContent='Unable to start '+labels[sound]+'. Try selecting it again.'}
 });
 slider.addEventListener('input',()=>{
  syncSliderFill(slider);saveStoredVolume(sound,slider);
  const eng=engines[sound],v=Number(slider.value)/100;
  if(eng){if(eng.isAudioEl)eng.gain.gain.setTargetAtTime(v);else eng.gain.gain.setTargetAtTime(v,ctx.currentTime,.1)}
  refreshUI();
 });
}
refreshUI();
