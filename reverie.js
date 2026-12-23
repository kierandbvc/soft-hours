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
// Northern Hemisphere astronomical seasons. Published UTC minute boundaries
// (https://www.timeanddate.com/calendar/seasons.html?lang=en&n=1440).
// Beyond the table, Meeus' chapter 27 calculation estimates the instants offline.
const seasonTimes={
 2025:['03-20T09:01','06-21T02:42','09-22T18:19','12-21T15:03'],
 2026:['03-20T14:46','06-21T08:24','09-23T00:05','12-21T20:50'],
 2027:['03-20T20:24','06-21T14:10','09-23T06:01','12-22T02:42'],
 2028:['03-20T02:17','06-20T20:02','09-22T11:45','12-21T08:19'],
 2029:['03-20T08:02','06-21T01:48','09-22T17:38','12-21T14:14'],
 2030:['03-20T13:51','06-21T07:31','09-22T23:26','12-21T20:09'],
 2031:['03-20T19:41','06-21T13:17','09-23T05:15','12-22T01:55'],
 2032:['03-20T01:21','06-20T19:08','09-22T11:10','12-21T07:55'],
 2033:['03-20T07:22','06-21T01:01','09-22T16:51','12-21T13:45'],
 2034:['03-20T13:17','06-21T06:44','09-22T22:39','12-21T19:33'],
 2035:['03-20T19:02','06-21T12:33','09-23T04:39','12-22T01:30']
};
const solsticePolynomials=[
 [2451623.80984,365242.37404,.05169,-.00411,-.00057],
 [2451716.56767,365241.62603,.00325,.00888,-.00030],
 [2451810.21715,365242.01767,-.11575,.00337,.00078],
 [2451900.05952,365242.74049,-.06223,-.00823,.00032]
];
const solarTerms=[
 [485,324.96,1934.136],[203,337.23,32964.467],[199,342.08,20.186],
 [182,27.85,445267.112],[156,73.14,45036.886],[136,171.52,22518.443],
 [77,222.54,65928.934],[74,296.72,3034.906],[70,243.58,9037.513],
 [58,119.81,33718.147],[52,297.17,150.678],[50,21.02,2281.226],
 [45,247.54,29929.562],[44,325.15,31555.956],[29,60.93,4443.417],
 [18,155.12,67555.328],[17,288.79,4562.452],[16,198.04,62894.029],
 [14,199.76,31436.921],[12,95.39,14577.848],[12,287.11,31931.756],
 [12,320.81,34777.259],[9,227.73,1222.114],[8,15.45,16859.074]
];
function seasonalBoundaries(year){
 if(seasonTimes[year])return seasonTimes[year].map(s=>Date.parse(year+'-'+s+':00Z'));
 const Y=(year-2000)/1000,cosDeg=n=>Math.cos(n*Math.PI/180);
 // NASA's approximate Delta T (TT - UT) in seconds.
 // https://eclipse.gsfc.nasa.gov/SEcat5/deltatpoly.html
 const t=year-2000,u=(year-1820)/100;
 const deltaT=year>=2050?(-20+32*u*u-(year<2150?.5628*(2150-year):0)):
  year>=2005?62.92+.32217*t+.005589*t*t:
  year>=1986?63.86+.3345*t-.060374*t*t+.0017275*t**3+.000651814*t**4+.00002373599*t**5:
  60;
 return solsticePolynomials.map(p=>{
  const mean=p.reduce((sum,c,i)=>sum+c*Y**i,0),T=(mean-2451545)/36525;
  const W=35999.373*T-2.47,correction=solarTerms.reduce((sum,[a,b,c])=>sum+a*cosDeg(b+c*T),0);
  const jde=mean+.00001*correction/(1+.0334*cosDeg(W)+.0007*cosDeg(2*W));
  return (jde-2440587.5)*86400000-deltaT*1000;
 });
}
function astronomicalSeason(now){
 const [spring,summer,autumn,winter]=seasonalBoundaries(now.getUTCFullYear());
 const t=now.getTime();
 return t<spring||t>=winter?'winter':t<summer?'spring':t<autumn?'summer':'autumn';
}
function automaticAtmosphere(now){
 const month=now.getMonth(),day=now.getDate(),md=month*100+day;
 const season=astronomicalSeason(now);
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
const seasonLabel=document.getElementById('season-label');
function applyAtmosphere(){
 const {season,sabbat}=currentAtmosphere();
 document.body.dataset.season=season;document.body.dataset.decor=decorChoice;
 seasonLabel.textContent=SEASON_LABELS[season];
 atmosphereTrigger.setAttribute('aria-label','Atmosphere, '+SEASON_LABELS[season]);
 atmosphereTrigger.title=sabbat?CELEBRATION_LABELS[sabbat]:'Choose season and decorations';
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
 // The miniature campfire follows the existing Fire channel, not a second mixer.
 const fireCard=active.find(c=>c.dataset.sound==='fire');
 const fireAudible=audible('fire');
 document.body.dataset.campfire=fireAudible?'lit':fireCard?'resting':'off';
 const energy=fireAudible?Math.sqrt((Number(fireCard.querySelector('input').value)/100)*masterVol):0;
 document.body.style.setProperty('--campfire-energy',String(.55+.45*energy));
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
