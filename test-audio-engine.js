// Offline unit checks of Web Audio control flow, not a substitute for listening.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const pending=[],sources=[],gains=[],audios=[];
const fetchMock=filename=>new Promise((resolve,reject)=>pending.push({filename,resolve,reject,done:false}));
function finish(request){
 request.done=true;
 request.resolve({ok:true,arrayBuffer:()=>Promise.resolve(new ArrayBuffer(12))});
}
function fail(request){request.done=true;request.reject(new Error('test fetch rejection'))}
class FakeAudio {
 constructor(src){this.src=src;this.volume=0;this.paused=true;audios.push(this)}
 addEventListener(){} play(){this.paused=false;return Promise.resolve()} pause(){this.paused=true}
}
class FakeContext{
 constructor(){this.currentTime=0;this.state='running';this.destination={};this.sampleRate=24;}
 createGain(){const n={gain:{value:0,setTargetAtTime(v){this.value=v}},connect(){},disconnect(){this.disconnected=true}};gains.push(n);return n}
 createBufferSource(){const s={connect(){},start(){this.started=true},stop(){this.stopped=true}};sources.push(s);return s}
 decodeAudioData(){return Promise.resolve({duration:3,sampleRate:24})}
 resume(){this.state='running';return Promise.resolve()}
 close(){return Promise.resolve()}
}
const context=vm.createContext({
 location:{protocol:'http:'},window:{AudioContext:FakeContext},Audio:FakeAudio,
 document:{body:{appendChild(){}},createElement(){return new FakeAudio('')}},
 fetch:fetchMock,console:{warn(){},error:console.error}
});
const run=s=>vm.runInContext(s,context);
run(fs.readFileSync(path.join(__dirname,'audio-engine.js'),'utf8'));
run("let isPaused = false; const synthMap = {};");
const flush=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 assert.equal(pending.length,4,'four original files prefetch');
 const rainPrefetch=pending.find(p=>p.filename.includes('soft-rain'));
 finish(rainPrefetch);await flush();await flush();
 run("engines.rain=makeLocalAudio('rain',0.5)");
 assert.equal(sources.length,1);assert.equal(sources[0].loop,true);assert(sources[0].started);
 const rainGain=gains[gains.length-1];assert.equal(rainGain.gain.value,.5);
 run("engines.rain.gain.gain.setTargetAtTime(.3,0,.1)");assert.equal(rainGain.gain.value,.3);
 run("engines.rain.stop();delete engines.rain;");assert(sources[0].stopped);assert(rainGain.disconnected);
 // A late fetch may fill the cache, but must not resurrect a stopped sound.
 run("engines.fire=makeLocalAudio('fire',.5)");
 const fireFetch=pending.filter(p=>!p.done&&p.filename.includes('campfire-02')).at(-1);
 run("engines.fire.stop();delete engines.fire;");
 finish(fireFetch);await flush();await flush();
 assert.equal(sources.length,1,'no new source after toggling off before fetch resolves');
 // Retry from the successfully populated buffer; verify gain scaling and looping.
 run("engines.fire=makeLocalAudio('fire',.5)");
 assert.equal(sources.length,2);assert.equal(sources[1].loop,true);
 const fireGain=gains[gains.length-1];assert.equal(fireGain.gain.value,3);
 run("engines.fire.gain.gain.setTargetAtTime(.2,0,.1)");assert(Math.abs(fireGain.gain.value-1.2)<1e-8);
 // Failed decoding/fetch uses the original audio recording, not an unrelated track.
 run("engines.thunder=makeLocalAudio('thunder',.5)");
 const stormFetch=pending.filter(p=>!p.done&&p.filename.includes('stormloop')).at(-1);
 fail(stormFetch);await flush();await flush();
 assert.equal(audios.length,1);assert(audios[0].src.includes('stormloop22jul06.mp3'));assert.equal(audios[0].loop,true);assert.equal(audios[0].paused,false);
 assert.equal(run("engines.thunder.isAudioEl"),true);run("engines.thunder.stop();delete engines.thunder");
 assert.equal(audios[0].paused,true);
 run("engines.fire.stop();delete engines.fire");assert(sources[1].stopped);
 console.log('PASS: HTTP prefetch/decode control, looping flag, original recordings, gain math, stop, stale-fetch cancellation and native fallback.');
})().catch(e=>{console.error(e);process.exitCode=1});
