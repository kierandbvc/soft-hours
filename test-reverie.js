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
for(const id of ['status','master-vol','pause-all-btn','transport-icon','atmosphere-panel','atmosphere-trigger','atmosphere-controls','season-override','decor-override','season-label','season-branch','season-sprig','bottom-branch'])ids[id]=el();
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
assert(button.disabled);assert.equal(ids.status.textContent,'No sounds playing');
rain.btn.dispatch('click');
assert(rain.card.classList.contains('active'));assert.equal(rain.btn.getAttribute('aria-pressed'),'true');assert(!button.disabled);
assert(directAudio[0].src.endsWith('595717__lynks__soft-rain-loop.mp3'));assert.equal(directAudio[0].paused,false);assert(Math.abs(directAudio[0].volume-.64)<1e-8);
rain.slider.value='50';rain.slider.dispatch('input');assert(rain.card.classList.contains('active'));assert.equal(store.get('softHoursVolume:rain'),'50');assert(Math.abs(directAudio[0].volume-.4)<1e-8);
master.value='40';master.dispatch('input');assert(Math.abs(directAudio[0].volume-.2)<1e-8);
brown.btn.dispatch('click');assert(brown.card.classList.contains('active'));const brownGain=gains[gains.length-1];assert(Math.abs(brownGain.gain.value-.08*.175)<1e-8);
brown.slider.value='20';brown.slider.dispatch('input');assert(Math.abs(brownGain.gain.value-.2*.175)<1e-8);
button.dispatch('click');assert(directAudio[0].paused);assert(rain.card.classList.contains('active'));assert(brown.card.classList.contains('active'));assert.equal(gains[0].gain.value,0);assert(ids.status.textContent.startsWith('Paused'));
button.dispatch('click');assert(!directAudio[0].paused);assert.equal(gains[0].gain.value,.4);assert.equal(rain.slider.value,'50');
assert.equal(doc.body.dataset.weather,'rain');ids['season-override'].dispatch('change',{target:{value:'autumn'}});assert.equal(doc.body.dataset.season,'autumn');assert.equal(ids['season-label'].textContent,'Autumn');assert.equal(ids['season-branch'].getAttribute('src'),'assets/reverie/autumn.png');assert.equal(ids['season-sprig'].getAttribute('src'),'assets/reverie/autumn.png');assert.equal(ids['bottom-branch'].getAttribute('src'),'assets/reverie/autumn.png');
ids['decor-override'].value='none';ids['decor-override'].dispatch('change');assert.equal(doc.body.dataset.decor,'none');assert(rain.card.classList.contains('active'));
rain.btn.dispatch('click');assert(!rain.card.classList.contains('active'));assert(directAudio[0].paused);brown.btn.dispatch('click');assert(button.disabled);
assert.equal(ids.status.textContent,'No sounds playing');assert.equal(doc.body.dataset.weather,'clear');
const html=fs.readFileSync(path.join(stage,'index.html'),'utf8');
assert(html.includes('https://www.youtube.com/@LofiGirl/streams'));
for(const f of ['rain','fire','brown','thunder','train','radio','clay-card','knob','master','moon','moth','snail','spring','summer','autumn','winter'])assert(fs.existsSync(path.join(stage,'assets/reverie',f+'.png')),f+' missing');
for(const f of ['595717__lynks__soft-rain-loop.mp3','729396__heckfricker__campfire-02.mp3','737954__qubodup__train-driving-by-loop.mp3','21043__acclivity__stormloop22jul06.mp3'])assert(fs.statSync(path.join(stage,f)).size>0,f+' missing');
console.log('PASS: original recording selection and volume math, Brown Noise synthesis control, mixer toggle, independent slider, master pause and resume, saved volumes, seasonal switching, decoration visibility, weather state, radio link, asset references.');
