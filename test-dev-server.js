// Verify the HTTP routing/streaming handler without an external browser or port.
const assert=require('node:assert/strict');
const {Writable}=require('node:stream');
const fs=require('node:fs');
const path=require('node:path');
const {handleRequest}=require('./dev-server');
function request(url,headers={},method='GET'){
  return new Promise((resolve,reject)=>{
    const chunks=[];let status,metadata;
    const res=new Writable({write(chunk,_enc,cb){chunks.push(Buffer.from(chunk));cb()}});
    res.writeHead=(s,h={})=>{status=s;metadata=h;return res};
    res.on('finish',()=>resolve({status,headers:metadata,data:Buffer.concat(chunks)}));
    res.on('error',reject);
    handleRequest({url,headers,method},res);
  });
}
(async()=>{
  let r=await request('/');assert.equal(r.status,200);assert(r.data.toString('utf8').includes('<title>Soft Hours</title>'));
  r=await request('/assets/reverie/clay-card.png');assert.equal(r.status,200);assert.equal(r.headers['Content-Type'],'image/png');assert.equal(r.data.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  r=await request('/assets/reverie/quiet-winter.png');assert.equal(r.status,200);assert.equal(r.headers['Content-Type'],'image/png');assert.equal(r.data.readUInt32BE(16),1672);assert.equal(r.data.readUInt32BE(20),941);
  for(const sprite of ['quiet-winter-clearing','campfire-flame']){r=await request('/assets/reverie/'+sprite+'.png');assert.equal(r.status,200);assert.equal(r.headers['Content-Type'],'image/png');assert.equal(r.data.subarray(0,8).toString('hex'),'89504e470d0a1a0a')}
  for(const sprite of ['landscape-winter','landscape-spring','landscape-summer','landscape-autumn','chickadee','butterfly','dragonfly','petal','oak-leaf']){
    r=await request('/assets/reverie/'+sprite+'.png');assert.equal(r.status,200);assert.equal(r.headers['Content-Type'],'image/png');assert.equal(r.data.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
  }
  const file='595717__lynks__soft-rain-loop.mp3';
  r=await request('/'+file,{range:'bytes=0-999'});assert.equal(r.status,206);assert.equal(r.data.length,1000);assert.equal(r.headers['Content-Type'],'audio/mpeg');assert(r.data.equals(fs.readFileSync(path.join(__dirname,file)).subarray(0,1000)));
  r=await request('/'+file,{},'HEAD');assert.equal(r.status,200);assert.equal(r.data.length,0);assert.equal(r.headers['Content-Length'],fs.statSync(path.join(__dirname,file)).size);
  r=await request('/.git/config');assert.equal(r.status,404);
  r=await request('/assets/reverie/missing.png');assert.equal(r.status,404);
  console.log('PASS: HTML and artwork routes, original MP3 byte-range response, HEAD response, private Git metadata excluded, 404 response.');
})().catch(e=>{console.error(e);process.exitCode=1});
