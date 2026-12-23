const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const stage=__dirname;
const ids={},store=new Map(),directAudio=[];
const make=()=>({
 value:'',textContent:'',hidden:false,disabled:false,checked:false,dataset:{},attributes:{},events:{},classes:new Set(),
 style:{props:{},setProperty(k,v){this.props[k]=v}},
 classList:{contains(k){return this.owner.classes.has(k)},add(...ks){ks.forEach(k=>this.owner.classes.add(k))},remove(...ks){ks.forEach(k=>this.owner.classes.delete(k))},toggle(k,force){const on=force===undefined?!this.owner.classes.has(k):force;on?this.owner.classes.add(k):this.owner.classes.delete(k);return on}},
 setAttribute(k,v){this.attributes[k]=v},getAttribute(k){return this.attributes[k]},addEventListener(k,f){(this.events[k]??=[]).push(f)},
 dispatch(k,opts={}){for(const f of this.events[k]||[])f({target:this,preventDefault(){},...opts})},contains(){return false},focus(){},
});
function el(){const e=make();e.classList.owner=e;return e}
const sounds=[['rain','80'],['fire','100'],['brown','8'],['thunder','95'],['train','40']].map(([sound,value])=>{
 const card=el(),btn=el(),slider=el(),holder=el();slider.value=value;slider.parentElement=holder;
 card.dataset.sound=sound;card.querySelector=s=>s==='.card-hit'?btn:slider;
 return {card,btn,slider,holder,sound};
});
for(const id of ['status','master-vol','pause-all-btn','transport-icon','atmosphere-panel','atmosphere-trigger','atmosphere-controls','season-override','decor-override','season-label'])ids[id]=el();
ids['master-vol'].value='80';ids['master-vol'].parentElement=el();ids['atmosphere-controls'].hidden=true;
ids['season-override'].querySelectorAll=()=>['auto','spring','summer','autumn','winter'].map(v=>Object.assign(el(),{value:v}));
const doc=el();doc.body=el();doc.body.appendChild=()=>{};doc.querySelectorAll=s=>{assert.equal(s,'.card[data-sound]');return sounds.map(x=>x.card)};doc.getElementById=id=>ids[id];
class AudioMock {
 constructor(src){this.src=src;this.volume=1;this.paused=true;this.events={};directAudio.push(this)}
 addEventListener(k,f){this.events[k]=f} play(){this.paused=false;return Promise.resolve()} pause(){this.paused=true}
}
const gains=[];
class Ctx {
 constructor(){this.currentTime=0;this.sampleRate=24;this.state='running';this.destination={}}
 createGain(){const gain={gain:{value:1,setTargetAtTime(v){this.value=v}},connect(){},disconnect(){}};gains.push(gain);return gain}
 createBuffer(ch,n,sr){const data=new Float32Array(n);return {duration:n/sr,getChannelData:()=>data}}
 createBufferSource(){return {connect(){},start(){this.started=true},stop(){this.stopped=true}}}
 resume(){this.state='running';return Promise.resolve()}
}
const context=vm.createContext({document:doc,window:{AudioContext:Ctx},Audio:AudioMock,location:{protocol:'file:'},console,localStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,v)},setInterval:()=>0});
vm.runInContext(fs.readFileSync(path.join(stage,'audio-engine.js'),'utf8'),context,{filename:'audio-engine.js'});
vm.runInContext(fs.readFileSync(path.join(stage,'reverie.js'),'utf8'),context,{filename:'reverie.js'});
const rain=sounds[0],brown=sounds[2],button=ids['pause-all-btn'],master=ids['master-vol'];
const artMoving=({card})=>card.classList.contains('active')&&!card.classList.contains('art-paused')&&!card.classList.contains('art-muted');
assert(button.disabled);assert.equal(ids.status.textContent,'No sounds playing');assert.equal(doc.body.dataset.campfire,'off');
assert(sounds.every(s=>!artMoving(s)));
rain.btn.dispatch('click');
assert(rain.card.classList.contains('active'));assert.equal(rain.btn.getAttribute('aria-pressed'),'true');assert(!button.disabled);
assert(artMoving(rain));assert(sounds.slice(1).every(s=>!artMoving(s)));
assert(directAudio[0].src.endsWith('595717__lynks__soft-rain-loop.mp3'));assert.equal(directAudio[0].paused,false);assert(Math.abs(directAudio[0].volume-.64)<1e-8);
rain.slider.value='50';rain.slider.dispatch('input');assert(rain.card.classList.contains('active'));assert.equal(store.get('softHoursVolume:rain'),'50');assert(Math.abs(directAudio[0].volume-.4)<1e-8);
master.value='40';master.dispatch('input');assert(Math.abs(directAudio[0].volume-.2)<1e-8);
brown.btn.dispatch('click');assert(brown.card.classList.contains('active'));const brownGain=gains[gains.length-1];assert(Math.abs(brownGain.gain.value-.08*.175)<1e-8);
assert(artMoving(brown));
brown.slider.value='20';brown.slider.dispatch('input');assert(Math.abs(brownGain.gain.value-.2*.175)<1e-8);
button.dispatch('click');assert(directAudio[0].paused);assert(rain.card.classList.contains('active'));assert(brown.card.classList.contains('active'));assert.equal(gains[0].gain.value,0);assert(ids.status.textContent.startsWith('Paused'));
assert(sounds.every(s=>!artMoving(s)));assert(rain.card.classList.contains('art-paused'));assert(brown.card.classList.contains('art-paused'));
button.dispatch('click');assert(!directAudio[0].paused);assert.equal(gains[0].gain.value,.4);assert.equal(rain.slider.value,'50');
assert(artMoving(rain)&&artMoving(brown));
rain.slider.value='0';rain.slider.dispatch('input');assert(!artMoving(rain)&&artMoving(brown));
rain.slider.value='50';rain.slider.dispatch('input');assert(artMoving(rain));
master.value='0';master.dispatch('input');assert(sounds.every(s=>!artMoving(s)));
master.value='40';master.dispatch('input');assert(artMoving(rain)&&artMoving(brown));
assert.equal(doc.body.dataset.weather,'rain');
for(const [season,label] of [['winter','Winter'],['spring','Spring'],['summer','Summer'],['autumn','Autumn']]){
 ids['season-override'].dispatch('change',{target:{value:season}});
 assert.equal(doc.body.dataset.season,season);assert.equal(ids['season-label'].textContent,label);
 assert.equal(store.get('softHoursAtmosphereSeason'),season);
}
assert.equal(vm.runInContext('automaticAtmosphere(new Date(2026,11,22)).season',context),'winter');
assert.equal(vm.runInContext('automaticAtmosphere(new Date(2026,6,22)).season',context),'summer');
// Every astronomical transition from the reference table selects the correct
// hemisphere's season, including UTC midnight rollover in September 2026.
for(const [iso,previous,next] of [
 ['2026-03-20T14:46:00Z','winter','spring'],
 ['2026-06-21T08:24:00Z','spring','summer'],
 ['2026-09-23T00:05:00Z','summer','autumn'],
 ['2026-12-21T20:50:00Z','autumn','winter'],
 ['2027-12-22T02:42:00Z','autumn','winter']
]){
 const instant=Date.parse(iso);
 assert.equal(vm.runInContext('astronomicalSeason(new Date('+(instant-1)+'))',context),previous);
 assert.equal(vm.runInContext('astronomicalSeason(new Date('+instant+'))',context),next);
}
assert.equal(vm.runInContext('astronomicalSeason(new Date("2036-04-01T12:00:00Z"))',context),'spring');
assert.equal(vm.runInContext('astronomicalSeason(new Date("2036-12-26T12:00:00Z"))',context),'winter');
ids['season-override'].dispatch('change',{target:{value:'auto'}});
assert.equal(store.get('softHoursAtmosphereSeason'),'auto');
assert.equal(doc.body.dataset.season,vm.runInContext('automaticAtmosphere(new Date()).season',context));
assert(rain.card.classList.contains('active'));assert(!directAudio[0].paused);
ids['decor-override'].value='none';ids['decor-override'].dispatch('change');assert.equal(doc.body.dataset.decor,'none');assert.equal(store.get('softHoursAtmosphereDecor'),'none');assert.equal(doc.body.dataset.weather,'rain');assert(rain.card.classList.contains('active'));
ids['decor-override'].value='auto';ids['decor-override'].dispatch('change');assert.equal(doc.body.dataset.decor,'auto');
rain.btn.dispatch('click');assert(!rain.card.classList.contains('active'));assert(directAudio[0].paused);brown.btn.dispatch('click');assert(button.disabled);
assert.equal(ids.status.textContent,'No sounds playing');assert.equal(doc.body.dataset.weather,'clear');
for(const [sound,recording] of [['fire','729396__heckfricker__campfire-02.mp3'],['train','737954__qubodup__train-driving-by-loop.mp3'],['thunder','21043__acclivity__stormloop22jul06.mp3']]){
 const s=sounds.find(v=>v.sound===sound);s.btn.dispatch('click');assert(s.card.classList.contains('active'));assert(directAudio.at(-1).src.endsWith(recording));
 assert(artMoving(s));
 s.slider.value='36';s.slider.dispatch('input');assert.equal(store.get('softHoursVolume:'+sound),'36');const expected=.36*.4*({fire:6,train:.5,thunder:1}[sound]);assert(Math.abs(directAudio.at(-1).volume-expected)<1e-8);
 if(sound==='fire'){
  assert.equal(doc.body.dataset.campfire,'lit');const glow=Number(doc.body.style.getPropertyValue?doc.body.style.getPropertyValue('--campfire-energy'):doc.body.style.props['--campfire-energy']);assert(glow>.55&&glow<1);
  for(const season of ['winter','spring','summer','autumn','auto']){
   ids['season-override'].dispatch('change',{target:{value:season}});
   assert.equal(doc.body.dataset.campfire,'lit');assert(s.card.classList.contains('active'));assert(!directAudio.at(-1).paused);
  }
  s.slider.value='0';s.slider.dispatch('input');assert.equal(doc.body.dataset.campfire,'resting');assert.equal(directAudio.at(-1).volume,0);assert(!artMoving(s));
  s.slider.value='36';s.slider.dispatch('input');assert.equal(doc.body.dataset.campfire,'lit');assert(artMoving(s));
  master.value='0';master.dispatch('input');assert.equal(doc.body.dataset.campfire,'resting');assert.equal(directAudio.at(-1).volume,0);assert(!artMoving(s));
  master.value='40';master.dispatch('input');assert.equal(doc.body.dataset.campfire,'lit');assert(artMoving(s));
  button.dispatch('click');assert.equal(doc.body.dataset.campfire,'resting');assert(directAudio.at(-1).paused);assert(!artMoving(s));
  button.dispatch('click');assert.equal(doc.body.dataset.campfire,'lit');assert(!directAudio.at(-1).paused);assert(artMoving(s));
  ids['decor-override'].value='none';ids['decor-override'].dispatch('change');assert.equal(doc.body.dataset.campfire,'lit');assert(s.card.classList.contains('active'));
  ids['decor-override'].value='auto';ids['decor-override'].dispatch('change');
 }else assert.equal(doc.body.dataset.campfire,'off');
 if(sound==='thunder')assert.equal(doc.body.dataset.weather,'thunder');
 s.btn.dispatch('click');assert(!s.card.classList.contains('active'));assert(directAudio.at(-1).paused);
 assert(!artMoving(s));
 assert.equal(doc.body.dataset.campfire,'off');
}
assert(button.disabled);assert.equal(doc.body.dataset.weather,'clear');assert.equal(store.get('softHoursVolume:master'),'40');
const html=fs.readFileSync(path.join(stage,'index.html'),'utf8');
const css=fs.readFileSync(path.join(stage,'reverie.css'),'utf8');
assert.equal(html.split('https://www.youtube.com/@LofiGirl/streams').length-1,1);assert(html.includes('id="radio-card"'));assert(!html.includes('class="lofi-link"'));
assert(html.indexOf('class="world"')<html.indexOf('class="app"'));assert(!html.includes('class="season-branch"'));assert.equal((html.match(/--rain-time:/g)||[]).length,48);
assert(css.includes('body[data-decor=auto] .world-landscape'));assert(css.includes('prefers-reduced-motion:reduce'));
assert.equal((html.match(/class="art-frame"/g)||[]).length,6);
assert.equal((html.match(/class="art-original"/g)||[]).length,6);
assert(css.includes('@media(prefers-reduced-motion:no-preference)'));
for(const [sound,animation] of [['rain','clay-drizzle'],['thunder','clay-lightning'],['fire','clay-ember'],['brown','clay-wave'],['train','clay-sun-bob']]){
 assert(css.includes('.card.'+sound+'.active:not(.art-paused):not(.art-muted)'));
 assert(css.includes('@keyframes '+animation));
}
assert(css.includes('.card.radio:is(:hover,:focus-visible) .radio-warmth'));assert(!css.includes('.card.radio.active'));
assert(css.includes('clay-drizzle 2.9s linear infinite'));assert(css.includes('clay-drizzle 2.2s linear infinite'));
assert(html.includes('art-piece rail-sun'));assert(html.includes('art-piece rail-land'));assert(!html.includes('rail-light'));assert(!css.includes('clay-rail'));
assert(css.includes('animation:radio-wake'));assert(css.includes('@keyframes radio-wake'));
assert(html.indexOf('class="world-landscape"')<html.indexOf('class="world-campfire"'));assert(!html.includes('class="campfire-clearing"'));assert(html.includes('class="campfire-flame"'));assert(css.includes('body[data-campfire=lit] .campfire-flame'));assert(css.includes('body[data-campfire=resting] .campfire-coals'));assert(!css.includes('body:not([data-season=winter]) .world-campfire'));
const plate=fs.readFileSync(path.join(stage,'assets/reverie/quiet-winter-clearing.png'));assert.equal(plate.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(plate.readUInt32BE(16),1672);assert.equal(plate.readUInt32BE(20),941);
for(const season of ['winter','spring','summer','autumn']){
 const f='landscape-'+season+'.png',img=fs.readFileSync(path.join(stage,'assets/reverie',f));
 assert.equal(img.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert(Math.abs(img.readUInt32BE(16)-1672)<=1);assert.equal(img.readUInt32BE(20),941);
 assert(html.includes('season-plate plate-'+season));assert(css.includes('assets/reverie/'+f));
 assert(css.includes('body[data-season='+season+'] .plate-'+season));
}
for(const sprite of ['chickadee','butterfly','petal','dragonfly','oak-leaf']){
 const f=sprite+'.png',img=fs.readFileSync(path.join(stage,'assets/reverie',f));
 assert.equal(img.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(img[25],6); // RGBA PNG
 assert(html.includes('assets/reverie/'+f)||css.includes('assets/reverie/'+f));
}
for(const f of ['rain','fire','brown','thunder','train','radio','clay-card','knob','master','moon','moth','snail','quiet-winter','quiet-winter-clearing','campfire-flame','spring','summer','autumn','winter'])assert(fs.existsSync(path.join(stage,'assets/reverie',f+'.png')),f+' missing');
for(const f of ['595717__lynks__soft-rain-loop.mp3','729396__heckfricker__campfire-02.mp3','737954__qubodup__train-driving-by-loop.mp3','21043__acclivity__stormloop22jul06.mp3'])assert(fs.statSync(path.join(stage,f)).size>0,f+' missing');
console.log('PASS: original recording selection and volume math, Brown Noise synthesis control, mixer toggle, independent slider, master pause and resume, saved volumes, seasonal switching, decoration visibility, weather and campfire states, radio link, asset references.');
