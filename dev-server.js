// Local-only development server for testing HTML, artwork and gapless audio.
// Run: node dev-server.js [port]
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const port = Number(process.argv[2] || 8765);
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.webp':'image/webp','.ttf':'font/ttf','.mp3':'audio/mpeg'};
function handleRequest(req,res){
  let rel;
  try { rel = decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname).replace(/^\/+/, '') || 'index.html'; }
  catch { res.writeHead(400).end(); return; }
  // Do not expose Git metadata or files outside the application.
  if (rel.split(/[\\/]/).some(s=>s.startsWith('.')||s==='..') || !mime[path.extname(rel)]) {res.writeHead(404).end();return;}
  const filename=path.resolve(root,rel);
  if(!filename.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.stat(filename,(err,stat)=>{
    if(err||!stat.isFile()){res.writeHead(404).end();return;}
    const headers={'Content-Type':mime[path.extname(filename)],'Cache-Control':'no-cache','Accept-Ranges':'bytes'};
    const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');
    if(range){
      let start=range[1]?Number(range[1]):Math.max(0,stat.size-Number(range[2]||stat.size));
      let end=range[1]&&range[2]?Math.min(Number(range[2]),stat.size-1):stat.size-1;
      if(start>end||start>=stat.size){res.writeHead(416,{'Content-Range':'bytes */'+stat.size}).end();return;}
      res.writeHead(206,{...headers,'Content-Length':end-start+1,'Content-Range':'bytes '+start+'-'+end+'/'+stat.size});
      if(req.method==='HEAD'){res.end();return;}fs.createReadStream(filename,{start,end}).pipe(res);
    }else{
      res.writeHead(200,{...headers,'Content-Length':stat.size});
      if(req.method==='HEAD'){res.end();return;}fs.createReadStream(filename).pipe(res);
    }
  });
}
if(require.main===module){
  const server=http.createServer(handleRequest);
  server.listen(port,'127.0.0.1',()=>console.log('Soft Hours preview: http://127.0.0.1:'+port+'/'));
}
module.exports={handleRequest};
