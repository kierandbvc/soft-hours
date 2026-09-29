// Archived renderer; intentionally not loaded by the production interface.
// ── Scene: Hufflepuff cozy living room window ─────────────────────────────────
const canvas = document.getElementById('scene-canvas');
const c = canvas.getContext('2d');
let W, H, t = 0;

// Animated elements
let raindrops = [];
let stormdrops = [];
let fireflies = [];
let dustMotes = [];
let candleFlicker = 0;

function resize() {
  W = canvas.width = canvas.offsetWidth * devicePixelRatio;
  H = canvas.height = canvas.offsetHeight * devicePixelRatio;
  canvas.style.width = canvas.offsetWidth + 'px';
  // re-init fireflies — gentle drifting glows in the window
  fireflies = Array.from({ length: 9 }, () => ({
    x: W * (0.10 + Math.random() * 0.48),
    y: H * (0.12 + Math.random() * 0.62),
    phase: Math.random() * Math.PI * 2,
    speed: 0.0015 + Math.random() * 0.0025,
    brightSpeed: 0.010 + Math.random() * 0.010,
    rx: 16 + Math.random() * 28,
    ry: 9 + Math.random() * 14,
    bright: Math.random() * Math.PI * 2,
  }));
  dustMotes = Array.from({ length: 14 }, () => ({
    x: W * (0.05 + Math.random() * 0.55),
    y: H * (0.05 + Math.random() * 0.85),
    r: 0.8 + Math.random() * 1.4,
    drift: (Math.random() - 0.5) * 0.12,
    fall: -0.04 - Math.random() * 0.08,
    phase: Math.random() * Math.PI * 2,
  }));
}

resize();
window.addEventListener('resize', resize);

function activeSet() {
  return new Set([...document.querySelectorAll('.card.active')].map(c => c.dataset.sound));
}

function lerp(a, b, f) { return a + (b - a) * f; }

function drawScene() {
  requestAnimationFrame(drawScene);
  t += 0.016;

  // Dynamic background color follows the time of day.
  if (Math.round(t * 60) % 90 === 0) {
    const _ndBg=new Date(), _hrBg=_ndBg.getHours()+_ndBg.getMinutes()/60;
    const bgKF=[
      [0,  [10,10,18]],[5,  [10,10,18]],[6,  [18,10,14]],[7,  [22,14,10]],
      [8,  [14,14,22]],[12, [12,14,22]],[17, [18,14,16]],[18, [24,12,8]],
      [19, [20,10,10]],[20, [16,10,20]],[21, [12,10,20]],[22, [10,10,18]],[24,[10,10,18]],
    ];
    let bgRgb=[10,10,18];
    for(let i=0;i<bgKF.length-1;i++){
      if(_hrBg>=bgKF[i][0]&&_hrBg<bgKF[i+1][0]){
        const f=(_hrBg-bgKF[i][0])/(bgKF[i+1][0]-bgKF[i][0]);
        bgRgb=bgKF[i][1].map((v,j)=>Math.round(v+f*(bgKF[i+1][1][j]-v)));
        break;
      }
    }
    document.documentElement.style.setProperty('--bg',`rgb(${bgRgb})`);
  }

  const p = activeSet();
  const hasRain = p.has('rain');
  const hasThunder = p.has('thunder');
  const hasFire = p.has('fire');
  const hasTrain = p.has('train');
  const hasBreeze = false;
  const anySound = p.size > 0;

  // ── Wheel of the Year: season & sabbat detection ───────────────────────────
  const _nd=new Date();
  const _hr=_nd.getHours(),_mn=_nd.getMinutes(),tod=_hr+_mn/60;
  const atmosphere = currentAtmosphere(_nd);
  const season = atmosphere.season;
  const sabbat = atmosphere.sabbat;

  c.clearRect(0, 0, W, H);

  // ── Sky: time-of-day transitions ──
  function lerpRGB(a,b,f){return[Math.round(a[0]+f*(b[0]-a[0])),Math.round(a[1]+f*(b[1]-a[1])),Math.round(a[2]+f*(b[2]-a[2]))];}
  // keyframes: [hour, topRGB, botRGB]
  const skyKF=[
    [0,  [12,14,24],  [20,24,32]],   // deep night
    [5,  [12,14,24],  [20,24,32]],   // pre-dawn (still dark)
    [6,  [42,18,28],  [130,58,32]],  // dawn blush
    [7,  [80,50,30],  [190,115,50]], // golden hour morning
    [8,  [70,110,158],[108,142,188]],// morning sky
    [12, [46,94,166], [76,124,188]], // afternoon blue
    [17, [78,108,166],[108,132,180]],// late afternoon
    [18, [195,72,30], [228,115,62]], // golden hour evening
    [19, [140,44,22], [195,80,38]],  // sunset
    [20, [58,28,46],  [98,40,56]],   // dusk
    [21, [24,20,42],  [36,28,50]],   // blue hour
    [22, [12,14,24],  [20,24,32]],   // night
    [24, [12,14,24],  [20,24,32]],
  ];
  function todSkyColor(ci){
    for(let i=0;i<skyKF.length-1;i++){
      if(tod>=skyKF[i][0]&&tod<skyKF[i+1][0]){
        const f=(tod-skyKF[i][0])/(skyKF[i+1][0]-skyKF[i][0]);
        const rgb=lerpRGB(skyKF[i][ci+1],skyKF[i+1][ci+1],f);
        return`rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
      }
    }
    return`rgb(${skyKF[0][ci+1]})`;
  }
  // Alpha for night elements (stars, moon, fireflies): full at night, fade around dawn/dusk
  const nightA=hasThunder?0:(tod<5?1:tod<7?(1-(tod-5)/2):tod<18?0:tod<20?((tod-18)/2):1);
  const skyTop = hasThunder ? '#04060c' : todSkyColor(0);
  const skyBot = hasThunder ? '#0a0e08' : todSkyColor(1);
  const sky = c.createLinearGradient(0, 0, 0, H * 0.82);
  sky.addColorStop(0, skyTop);
  sky.addColorStop(1, skyBot);
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);

  // Stars — fade with nightA
  if (nightA > 0.02) {
    const starSeed = [
      {x:0.12,y:0.07,r:1.0},{x:0.22,y:0.04,r:0.7},{x:0.31,y:0.11,r:0.8},
      {x:0.40,y:0.06,r:0.6},{x:0.48,y:0.13,r:0.9},{x:0.18,y:0.20,r:0.6},
      {x:0.35,y:0.18,r:0.7},{x:0.52,y:0.08,r:0.8},{x:0.28,y:0.28,r:0.6},
      {x:0.14,y:0.30,r:0.5},{x:0.44,y:0.24,r:0.7},{x:0.58,y:0.16,r:0.6},
    ];
    starSeed.forEach(s => {
      const tw = Math.sin(t * 1.1 + s.x * 18) * 0.25 + 0.75;
      c.beginPath();
      c.arc(s.x * W * 0.72, s.y * H, s.r * tw * (W/560), 0, Math.PI*2);
      c.fillStyle = `rgba(220,215,200,${(0.5 * tw * nightA).toFixed(2)})`;
      c.fill();
    });
  }

  // Sun — arcs across the sky from dawn to dusk
  const sunA = tod<6?0:tod<7?(tod-6):tod<19?1:tod<20?(20-tod):0;
  if (!hasThunder && sunA > 0.02) {
    const sunP = Math.max(0, Math.min(1, (tod-6)/14));
    const sx = W * (0.04 + sunP * 0.60);
    const sy = H * (0.58 - Math.sin(sunP * Math.PI) * 0.50);
    const isGolden = tod<8||tod>17.5;
    const sunR = isGolden ? [255,210,80] : [255,245,160];
    const sg = c.createRadialGradient(sx,sy,0,sx,sy,H*0.28);
    sg.addColorStop(0,`rgba(${sunR},${(sunA*0.55).toFixed(2)})`);
    sg.addColorStop(0.15,`rgba(255,180,50,${(sunA*0.18).toFixed(2)})`);
    sg.addColorStop(1,'transparent');
    c.fillStyle=sg; c.fillRect(0,0,W,H*0.85);
    c.beginPath(); c.arc(sx,sy,H*0.055,0,Math.PI*2);
    c.fillStyle=`rgba(255,252,180,${sunA.toFixed(2)})`; c.fill();
    c.beginPath(); c.arc(sx,sy,H*0.04,0,Math.PI*2);
    c.fillStyle=`rgba(255,255,220,${sunA.toFixed(2)})`; c.fill();
  }

  // Fireflies — only at night
  if (!hasThunder && nightA > 0.02) {
    fireflies.forEach(f => {
      f.phase += f.speed;
      f.bright += f.brightSpeed;
      const bval = Math.max(0, Math.sin(f.bright));
      if (bval < 0.07) return;
      const fx = f.x + Math.cos(f.phase) * f.rx;
      const fy = f.y + Math.sin(f.phase * 0.65) * f.ry;
      if (fx < W * 0.08 || fx > W * 0.64 || fy < H * 0.04 || fy > H * 0.80) return;
      const sc = W / 560;
      const grd = c.createRadialGradient(fx, fy, 0, fx, fy, 6 * sc);
      grd.addColorStop(0,   `rgba(200,255,120,${(bval * 0.82).toFixed(2)})`);
      grd.addColorStop(0.45,`rgba(130,215,50,${(bval * 0.28).toFixed(2)})`);
      grd.addColorStop(1,   'transparent');
      c.fillStyle = grd;
      c.beginPath(); c.arc(fx, fy, 6 * sc, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(fx, fy, 1.1 * sc, 0, Math.PI * 2);
      c.fillStyle = `rgba(230,255,190,${(bval * 0.92).toFixed(2)})`; c.fill();
    });
  }

  // Moon — only at night, fades with nightA
  const mx = W * 0.48, my = H * 0.15, mr = H * 0.09;
  if (!hasThunder && nightA > 0.02) {
    const moonGrd = c.createRadialGradient(mx - mr*0.2, my - mr*0.2, mr*0.1, mx, my, mr);
    moonGrd.addColorStop(0, `rgba(230,232,235,${(0.95*nightA).toFixed(2)})`);
    moonGrd.addColorStop(0.7, `rgba(200,205,210,${(0.88*nightA).toFixed(2)})`);
    moonGrd.addColorStop(1, `rgba(160,165,172,${(0.4*nightA).toFixed(2)})`);
    c.beginPath();
    c.arc(mx, my, mr, 0, Math.PI*2);
    c.fillStyle = moonGrd;
    c.fill();
    const mhalo = c.createRadialGradient(mx, my, mr, mx, my, mr*3.2);
    mhalo.addColorStop(0, `rgba(200,210,225,${(0.06*nightA).toFixed(2)})`);
    mhalo.addColorStop(1, 'transparent');
    c.fillStyle = mhalo;
    c.fillRect(0, 0, W, H * 0.6);
  } else if (hasThunder) {
    // Dark storm clouds — rolling shapes
    c.fillStyle = 'rgba(18,22,28,0.82)';
    const cx1 = W*0.15 + Math.sin(t*0.08)*W*0.02;
    const cx2 = W*0.38 + Math.sin(t*0.06+1)*W*0.02;
    const cx3 = W*0.58 + Math.sin(t*0.07+2)*W*0.015;
    [[cx1,H*0.1,W*0.18,H*0.12],[cx2,H*0.07,W*0.22,H*0.14],[cx3,H*0.12,W*0.15,H*0.10]].forEach(([x,y,rw,rh]) => {
      c.beginPath();
      c.ellipse(x, y, rw, rh, 0, 0, Math.PI*2);
      c.fill();
    });
  }

  // Thunder lightning flash
  if (hasThunder && Math.random() < 0.008) {
    c.fillStyle = 'rgba(210,230,255,0.18)';
    c.fillRect(0, 0, W * 0.65, H);
    // Bolt shape
    if (Math.random() < 0.4) {
      const bx = W * (0.15 + Math.random() * 0.35);
      c.strokeStyle = 'rgba(220,240,255,0.9)';
      c.lineWidth = 1.5 * (window.devicePixelRatio || 1);
      c.beginPath();
      c.moveTo(bx, H * 0.05);
      c.lineTo(bx - W*0.02, H * 0.2);
      c.lineTo(bx + W*0.015, H * 0.25);
      c.lineTo(bx - W*0.025, H * 0.42);
      c.stroke();
    }
  }

  // ── Exterior gentle rain (rain card) ──
  if (hasRain) {
    const dpr = window.devicePixelRatio || 1;
    if (Math.random() < 0.22) {
      raindrops.push({
        x: Math.random() * W * 0.6,
        y: -8 * dpr,
        vy: (0.5 + Math.random() * 0.4) * dpr,
        len: (10 + Math.random() * 8) * dpr,
        alpha: 0.12 + Math.random() * 0.10,
      });
    }
    raindrops = raindrops.filter(d => d.y < H * 0.85);
    raindrops.forEach(d => {
      d.y += d.vy;
      c.beginPath();
      c.moveTo(d.x, d.y);
      c.lineTo(d.x, d.y + d.len);
      c.strokeStyle = 'rgba(180,210,240,' + d.alpha + ')';
      c.lineWidth = 0.7 * dpr;
      c.stroke();
    });
  } else {
    raindrops = [];
  }

  // ── Storm rain (thunder card) — heavier, faster ──
  if (hasThunder) {
    const dpr = window.devicePixelRatio || 1;
    if (Math.random() < 0.55) {
      stormdrops.push({
        x: Math.random() * W * 0.62,
        y: -12 * dpr,
        vy: (1.4 + Math.random() * 1.0) * dpr,
        len: (14 + Math.random() * 12) * dpr,
        alpha: 0.18 + Math.random() * 0.15,
      });
    }
    stormdrops = stormdrops.filter(d => d.y < H * 0.85);
    stormdrops.forEach(d => {
      d.y += d.vy;
      c.beginPath();
      c.moveTo(d.x, d.y);
      c.lineTo(d.x, d.y + d.len);
      c.strokeStyle = 'rgba(160,200,235,' + d.alpha + ')';
      c.lineWidth = 1.0 * dpr;
      c.stroke();
    });
  } else {
    stormdrops = [];
  }

  // ── Full pixel-art interior (Stardew Valley vibes) ─────────────────────────
  const wx = W * 0.085, wy = H * 0.05;
  const ww = W * 0.535, wh = H * 0.75;
  const sillY = wy + wh;
  const sillH = H * 0.06;
  const roomX = wx + ww;

  const P = Math.max(2, Math.round((W - roomX) / 48));
  const totalRoomCols = Math.ceil((W - roomX) / P) + 2;
  const totalRows = Math.ceil(H / P) + 2;

  const rx0 = roomX, ry0 = 0;
  const wallDark = '#1a1408';
  const wallMid  = '#221a0c';

  function px(col, row, color, cw, ch) {
    if (cw === undefined) cw = 1;
    if (ch === undefined) ch = 1;
    c.fillStyle = color;
    c.fillRect(Math.round(rx0 + col*P), Math.round(ry0 + row*P), cw*P, ch*P);
  }
  function pxFull(col, row, color) {
    c.fillStyle = color;
    c.fillRect(Math.round(col*P), Math.round(row*P), P, P);
  }

  // Left wall strip (beside window)
  const leftCols = Math.ceil(wx / P) + 1;
  for (let r = 0; r < totalRows; r++)
    for (let col = 0; col < leftCols; col++)
      pxFull(col, r, (r+col)%11===0 ? wallMid : wallDark);

  // Top wall strip (above window)
  const topRows = Math.ceil(wy / P) + 1;
  for (let r = 0; r < topRows; r++)
    for (let col = 0; col < Math.ceil(W/P)+1; col++)
      pxFull(col, r, (r+col)%11===0 ? wallMid : wallDark);

  // Right room wall
  for (let r = 0; r < totalRows; r++)
    for (let col = 0; col < totalRoomCols; col++)
      px(col, r, (r+col)%11===0 ? wallMid : wallDark);

  // ── Pixel window frame ────────────────────────────────────────────────────
  const fT = Math.max(2, Math.round(W * 0.016 / P));
  const wCol  = Math.floor(wx / P);
  const wyRow = Math.floor(wy / P);
  const wwCols = Math.round(ww / P);
  const whRows = Math.round(wh / P);
  const frameCol = '#4a3418';
  const frameHi  = '#6a4e28';
  const frameSha = '#2a1a08';

  // Top & bottom bars
  for (let col2 = wCol-fT; col2 < wCol+wwCols+fT; col2++) {
    for (let r = wyRow-fT; r < wyRow; r++) pxFull(col2, r, r===wyRow-1?frameHi:frameCol);
    for (let r = wyRow+whRows; r < wyRow+whRows+fT; r++) pxFull(col2, r, r===wyRow+whRows?frameSha:frameCol);
  }
  // Left & right bars
  for (let r = wyRow-fT; r < wyRow+whRows+fT; r++) {
    for (let col2 = wCol-fT; col2 < wCol; col2++) pxFull(col2, r, col2===wCol-1?frameHi:frameCol);
    for (let col2 = wCol+wwCols; col2 < wCol+wwCols+fT; col2++) pxFull(col2, r, col2===wCol+wwCols?frameSha:frameCol);
  }
  // Cross dividers
  const midCol2 = wCol + Math.round(wwCols/2);
  const midRow2 = wyRow + Math.round(whRows/2);
  for (let r = wyRow; r < wyRow+whRows; r++) { pxFull(midCol2,r,frameCol); pxFull(midCol2+1,r,frameSha); }
  for (let col2 = wCol; col2 < wCol+wwCols; col2++) { pxFull(col2,midRow2,frameCol); pxFull(col2,midRow2+1,frameSha); }

  // ── Exterior landscape (visible through window glass) ────────────────────────
  // Clip to inner glass so landscape stays behind the wooden frame
  c.save();
  c.beginPath();
  c.rect(
    Math.round((wCol + fT) * P),
    Math.round((wyRow + fT) * P),
    Math.round((wwCols - fT * 2) * P),
    Math.round((whRows - fT * 2) * P)
  );
  c.clip();

  var horizRow = wyRow + Math.round(whRows * 0.66);

  // Seasonal palette
  var lsBare = season==='winter';
  var lsGround= season==='winter'?'#c0d4e4':season==='autumn'?'#1a0e04':season==='spring'?'#0c1808':'#0b1407';
  var lsHill  = season==='winter'?'#d0e4f4':season==='autumn'?'#221208':season==='spring'?'#0e1e0a':'#0d1a09';
  var lsTreeD = season==='winter'?'#100c0a':season==='autumn'?'#3a1800':season==='spring'?'#1a4010':'#091205';
  var lsTreeM = season==='winter'?'#181008':season==='autumn'?'#7a3c10':season==='spring'?'#4a8830':'#0c1a08';

  // Subtle seasonal sky tint over glass
  if (season!=='summer') {
    var skyT={winter:'rgba(140,180,220,0.07)',autumn:'rgba(100,40,0,0.06)',spring:'rgba(80,140,60,0.05)'};
    c.fillStyle=skyT[season]; c.fillRect(Math.round(wCol*P),Math.round(wyRow*P),wwCols*P,whRows*P);
  }
  // Daylight wash through glass — brightens interior during day, warms at golden hour
  if (sunA > 0.02) {
    var isGoldenHour = tod<8.5||tod>17;
    var dlR = isGoldenHour ? `255,200,120` : `200,220,255`;
    var dlOpacity = (isGoldenHour ? 0.13 : 0.09) * sunA;
    c.fillStyle=`rgba(${dlR},${dlOpacity.toFixed(3)})`;
    c.fillRect(Math.round(wCol*P),Math.round(wyRow*P),wwCols*P,whRows*P);
  }

  // Ground fill
  c.fillStyle = lsGround;
  c.fillRect(Math.round(wCol*P), Math.round(horizRow*P), wwCols*P, (wyRow+whRows-horizRow)*P);

  // Rolling hills along horizon
  for (var hc = wCol; hc < wCol+wwCols; hc++) {
    var hf = (hc - wCol) / wwCols;
    var hh = Math.round(1.2*Math.sin(hf*Math.PI*2.2+0.4) + 0.7*Math.sin(hf*Math.PI*4.1));
    if (hh > 0) {
      c.fillStyle = lsHill;
      c.fillRect(Math.round(hc*P), Math.round((horizRow-hh)*P), P, hh*P);
    }
  }

  // Winter snow on ground
  if (season==='winter') {
    c.fillStyle='rgba(218,232,248,0.92)';
    c.fillRect(Math.round(wCol*P),Math.round((horizRow-1)*P),wwCols*P,2*P);
  }

  // Tree silhouettes — foliage or bare branches by season
  [[wCol+2,5],[wCol+6,7],[wCol+10,5],[wCol+14,6],[wCol+18,4]].forEach(function(tr2) {
    var tx=tr2[0], th=tr2[1];
    if (lsBare) {
      // Bare winter branches: trunk + fork pixels
      c.fillStyle=lsTreeD;
      c.fillRect(Math.round(tx*P),Math.round((horizRow-th)*P),P,(th+1)*P);
      var b1=Math.round(th*0.45),b2=Math.round(th*0.72);
      c.fillRect(Math.round((tx-1)*P),Math.round((horizRow-b1)*P),P,P);
      c.fillRect(Math.round((tx+1)*P),Math.round((horizRow-b1)*P),P,P);
      c.fillStyle=lsTreeM;
      c.fillRect(Math.round((tx-2)*P),Math.round((horizRow-b2)*P),P,P);
      c.fillRect(Math.round((tx+2)*P),Math.round((horizRow-b2)*P),P,P);
      c.fillRect(Math.round((tx-1)*P),Math.round((horizRow-b2-1)*P),P,P);
      c.fillRect(Math.round((tx+1)*P),Math.round((horizRow-b2-1)*P),P,P);
    } else {
      for (var layer=0; layer<th; layer++) {
        var tw=Math.max(1,Math.round((layer+1)*1.2));
        c.fillStyle=layer<2?lsTreeD:lsTreeM;
        c.fillRect(Math.round((tx-Math.floor(tw/2))*P),Math.round((horizRow-th+layer)*P),(tw+1)*P,P);
      }
    }
    c.fillStyle=lsTreeD;
    c.fillRect(Math.round(tx*P),Math.round(horizRow*P),P,P);
  });

  // Autumn: drifting leaves
  if (season==='autumn') {
    var lfC=['#8a3a00','#c05a10','#a04800','#d06000','#6a2c00'];
    for (var li=0;li<10;li++) {
      var lx=wCol+((li*7.3+t*(1.5+li%3*0.5)*3+Math.sin(t*0.8+li*1.7)*3)%wwCols);
      var ly=wyRow+((t*(2+li%4*0.6)*5+li*11.3)%(whRows*5))/5;
      c.fillStyle=lfC[li%5]; c.fillRect(Math.round(lx*P),Math.round(ly*P),P,P);
    }
  }

  // Spring: floating petals
  if (season==='spring') {
    var ptC=['#e8a0c0','#f0c0d8','#d880a8','#c06090'];
    for (var pi2=0;pi2<8;pi2++) {
      var px2=wCol+((pi2*9.1+t*(0.8+pi2%3*0.3)*2+Math.sin(t*1.1+pi2*2.3)*2)%wwCols);
      var py2=wyRow+((t*(1+pi2%3*0.5)*4+pi2*17.3)%(whRows*4))/4;
      c.fillStyle=ptC[pi2%4]; c.fillRect(Math.round(px2*P),Math.round(py2*P),P,P);
    }
  }

  // Falling snow
  if (season==='winter') {
    for (var sni=0;sni<22;sni++) {
      var snX=wCol+((sni*11.7+t*(0.9+sni%3*0.3)*7+Math.sin(t*0.7+sni*1.3)*1.5)%wwCols);
      var snY=wyRow+((t*(1.2+sni*0.12)*8+sni*13.1)%(whRows*8))/8;
      c.fillStyle='rgba(228,240,252,'+(0.5+0.38*Math.sin(sni*2.1))+')';
      c.fillRect(Math.round(snX*P),Math.round(snY*P),P,P);
    }
  }

  // -- Featured trees -- seasonal + time-of-day responsive --
  var maxTreeH = horizRow - wyRow - 3;
  var ftH  = Math.min(Math.round(whRows * 0.64), maxTreeH);
  var ft2H = Math.min(Math.round(whRows * 0.40), maxTreeH - 3);
  var ftX  = wCol + Math.round(wwCols * 0.70);
  var ft2X = wCol + Math.round(wwCols * 0.42);

  function drawSceneTree(tx, th, dark, mid) {
    var trW = th > 10 ? 2 : 1;
    for (var fr = horizRow; fr >= horizRow - th; fr--) {
      c.fillStyle = dark;
      c.fillRect(Math.round(tx*P), Math.round(fr*P), (fr > horizRow-3 ? trW+1 : trW)*P, P);
    }
    if (lsBare) {
      var brs = [[-1,Math.round(th*0.38),-1,4],[trW,Math.round(th*0.38),1,4],
                 [-2,Math.round(th*0.60),-1,5],[trW+1,Math.round(th*0.60),1,5],
                 [-1,Math.round(th*0.80),-1,3],[trW,Math.round(th*0.80),1,3]];
      brs.forEach(function(b) {
        for (var bi=0; bi<b[3]; bi++) {
          var bx=tx+b[0]+b[2]*bi, by=horizRow-b[1]-bi;
          if (bx>=wCol&&bx<wCol+wwCols&&by>=wyRow) { c.fillStyle=dark; c.fillRect(Math.round(bx*P),Math.round(by*P),P,P); }
        }
      });
    } else {
      var crownH = Math.round(th * 0.70);
      for (var fy=0; fy<crownH; fy++) {
        var prog = fy / crownH;
        var half = Math.max(1, Math.round((0.25 + prog*0.75) * crownH * 0.52));
        var ry = horizRow - th + fy;
        if (ry < wyRow) continue;
        for (var fx=tx-half; fx<=tx+half+trW-1; fx++) {
          if (fx<wCol||fx>=wCol+wwCols) continue;
          var isEdge = (fx===tx-half||fx===tx+half+trW-1);
          c.fillStyle = (isEdge||fy<2) ? dark : ((fx+fy)%4===0 ? dark : mid);
          c.fillRect(Math.round(fx*P), Math.round(ry*P), P, P);
        }
      }
    }
  }

  drawSceneTree(ft2X, ft2H, lsTreeD, lsTreeM);
  drawSceneTree(ftX,  ftH,  lsTreeD, lsTreeM);

  // Spring flower speckles on feature trees
  if (season==='spring') {
    var spkCols=['#e86090','#f0a0b8','#f8c8d8'];
    [[ftX,ftH],[ft2X,ft2H]].forEach(function(td){
      var tx=td[0],th=td[1],trW=2;
      var crownH=Math.round(th*0.70);
      var half=Math.round(crownH*0.52*0.9);
      for(var si=0;si<Math.round(crownH*1.2);si++){
        var sx=tx-half+Math.round((si*7+si*si*3)%(half*2+trW));
        var sy=horizRow-th+Math.round((si*5)%crownH);
        if(sx<wCol||sx>=wCol+wwCols||sy<wyRow) continue;
        c.fillStyle=spkCols[si%3];
        c.fillRect(Math.round(sx*P),Math.round(sy*P),P,P);
      }
    });
    // Small bg trees — light pink tips
    [[4,5],[18,7],[32,5],[50,6],[64,4]].forEach(function(tr2,i){
      var tx=wCol+tr2[0],th=tr2[1];
      if(i%2===0){c.fillStyle='#f0a0b8';c.fillRect(Math.round((tx+Math.floor(th*0.3)%2)*P),Math.round((horizRow-th+1)*P),P,P);}
    });
  }

  // Railroad tracks
  var trackRow = wyRow + Math.round(whRows * 0.82);
  c.fillStyle='#3e3020';
  c.fillRect(Math.round(wCol*P), Math.round(trackRow*P), wwCols*P, P);
  c.fillRect(Math.round(wCol*P), Math.round((trackRow+2)*P), wwCols*P, P);
  for (var ti=wCol; ti<wCol+wwCols; ti+=4) {
    c.fillStyle='#2a1a0e';
    c.fillRect(Math.round(ti*P), Math.round((trackRow-1)*P), 2*P, 4*P);
  }

  // Train (when railroad sound is on)
  if (hasTrain) {
    var tSpeed=6.5, tTotalW=26;
    var tPos=wCol+Math.round((t*tSpeed)%(wwCols+tTotalW+8))-tTotalW;
    var tTop=trackRow-5;
    function tpx(col,row,color){if(col<wCol||col>=wCol+wwCols)return;pxFull(col,row,color);}
    function trect(col,row,w,h,color){var x1=Math.max(col,wCol),x2=Math.min(col+w,wCol+wwCols);if(x1>=x2)return;c.fillStyle=color;c.fillRect(Math.round(x1*P),Math.round(row*P),(x2-x1)*P,h*P);}
    trect(tPos,tTop+1,10,4,'#1e2840'); trect(tPos,tTop,10,1,'#262e48');
    [tPos+1,tPos+3,tPos+6,tPos+8].forEach(function(wx2){tpx(wx2,tTop+2,'rgba(255,230,160,0.75)');tpx(wx2+1,tTop+2,'rgba(255,230,160,0.75)');});
    [tPos+1,tPos+4,tPos+7].forEach(function(wx2){tpx(wx2,tTop+5,'#111');});
    var ex=tPos+10;
    trect(ex,tTop,14,5,'#1a2238'); trect(ex,tTop-1,14,1,'#222c40');
    trect(ex+2,tTop-2,4,2,'#1e2840'); trect(ex+4,tTop-3,2,2,'#161e30'); trect(ex+3,tTop-4,4,1,'#1a2238');
    var hlGrd=c.createRadialGradient((ex+13.5)*P,(tTop+2.5)*P,0,(ex+13.5)*P,(tTop+2.5)*P,5*P);
    hlGrd.addColorStop(0,'rgba(255,240,180,0.5)'); hlGrd.addColorStop(1,'transparent');
    c.fillStyle=hlGrd; c.fillRect(Math.round((ex+10)*P),Math.round(tTop*P),8*P,6*P);
    tpx(ex+13,tTop+2,'rgba(255,245,200,0.9)');
    [ex+1,ex+4,ex+7,ex+10].forEach(function(wx2){tpx(wx2,tTop+5,'#111');tpx(wx2+1,tTop+5,'#0a0a0a');});
    trect(ex+9,tTop-2,5,3,'#1a2030'); tpx(ex+10,tTop-1,'rgba(255,210,100,0.6)'); tpx(ex+11,tTop-1,'rgba(255,210,100,0.6)');
    [0,1,2].forEach(function(pi){
      var puffAlpha=Math.max(0,0.45-pi*0.14);
      var puffX=(ex+5+Math.sin(t*2.5+pi)*0.8)*P, puffY=(tTop-4-pi)*P;
      if((ex+5)>=wCol&&(ex+5)<wCol+wwCols){c.fillStyle='rgba(180,195,210,'+puffAlpha+')';c.beginPath();c.arc(puffX,puffY,P*(0.9+pi*0.3),0,Math.PI*2);c.fill();}
    });
  }

  // Time-of-day + season tint over entire landscape view
  if (sunA > 0.02) {
    var seaDayCol = season==='autumn'?'240,185,80':season==='winter'?'195,218,252':season==='spring'?'200,238,185':'212,232,198';
    var isGoldH2 = tod<8.5||tod>17;
    c.fillStyle='rgba('+(isGoldH2?'255,200,100':seaDayCol)+','+(((isGoldH2?0.20:0.14)*sunA).toFixed(3))+')';
    c.fillRect(Math.round(wCol*P),Math.round(wyRow*P),wwCols*P,whRows*P);
  }
  c.restore(); // end landscape clip

  // Redraw frame & cross dividers on top of landscape
  for (let r = wyRow; r < wyRow+whRows; r++) {
    for (let ft2 = 0; ft2 < fT; ft2++) {
      pxFull(wCol+ft2, r, frameCol); pxFull(wCol+wwCols-1-ft2, r, frameSha);
    }
  }
  for (let col2 = wCol; col2 < wCol+wwCols; col2++) {
    for (let ft2 = 0; ft2 < fT; ft2++) {
      pxFull(col2, wyRow+ft2, frameCol); pxFull(col2, wyRow+whRows-1-ft2, frameSha);
    }
  }
  for (let r = wyRow; r < wyRow+whRows; r++) { pxFull(midCol2,r,frameCol); pxFull(midCol2+1,r,frameSha); }
  for (let col2 = wCol; col2 < wCol+wwCols; col2++) { pxFull(col2,midRow2,frameCol); pxFull(col2,midRow2+1,frameSha); }

  // ── Pixel windowsill ──────────────────────────────────────────────────────
  const sillRow2 = wyRow + whRows + fT;
  const sillRowsN = Math.ceil(sillH/P) + 1;
  for (let r = sillRow2; r < sillRow2+sillRowsN; r++)
    for (let col2 = wCol-fT; col2 < wCol+wwCols+fT+1; col2++)
      pxFull(col2, r, r===sillRow2?'#7a5828':r===sillRow2+1?'#5a3e1a':'#2e1e08');

  // ── Sill decorations: plants or sabbat altar ───────────────────────────────
  if (!sabbat) {
  const plantRow = sillRow2; // shifted down 1 from original (sillRow2-1) for foliage; pot lines compensate below
  const sw2 = 0; // no breeze sound

  const plantDefs = [
    {col:wCol+1, type:'round'}, {col:wCol+8, type:'tall'},
    {col:wCol+15, type:'trail'}, {col:wCol+22, type:'succ'},
    {col:wCol+29, type:'flower'},
  ];

  plantDefs.forEach(function(def) {
    var pc=def.col-1, type=def.type, s=sw2;
    // Pot 4px wide (compensated to stay at original position — pc+1, plantRow-1)
    pxFull(pc+1,  (plantRow-1)+1,'#b87040'); pxFull(pc+2,(plantRow-1)+1,'#c88050'); pxFull(pc+3,(plantRow-1)+1,'#c88050'); pxFull(pc+4,(plantRow-1)+1,'#9a5228');
    pxFull(pc+1,  (plantRow-1)+2,'#8a4820'); pxFull(pc+2,(plantRow-1)+2,'#a05830'); pxFull(pc+3,(plantRow-1)+2,'#a05830'); pxFull(pc+4,(plantRow-1)+2,'#6a3410');
    pxFull(pc+2,(plantRow-1),  '#3a2010'); pxFull(pc+3,(plantRow-1),'#4a2818');
    if (type==='round') {
      // Very tall, very full — top at plantRow-18
      pxFull(pc+2+s,plantRow-1,'#3a6018'); pxFull(pc+3+s,plantRow-1,'#4a7820');
      // Lower canopy (rows -2 to -6, wide)
      pxFull(pc-1+s,plantRow-2,'#3a6818'); pxFull(pc+s,plantRow-2,'#5a8830'); pxFull(pc+1+s,plantRow-2,'#7ab048'); pxFull(pc+2+s,plantRow-2,'#8ac058'); pxFull(pc+3+s,plantRow-2,'#7ab048'); pxFull(pc+4+s,plantRow-2,'#5a8830'); pxFull(pc+5+s,plantRow-2,'#3a6818');
      pxFull(pc-1+s,plantRow-3,'#4a7820'); pxFull(pc+s,plantRow-3,'#6a9838'); pxFull(pc+1+s,plantRow-3,'#7ab048'); pxFull(pc+2+s,plantRow-3,'#8ac058'); pxFull(pc+3+s,plantRow-3,'#8ac058'); pxFull(pc+4+s,plantRow-3,'#7ab048'); pxFull(pc+5+s,plantRow-3,'#4a7820');
      pxFull(pc-2+s,plantRow-3,'#3a6818'); pxFull(pc+6+s,plantRow-3,'#3a6818');
      pxFull(pc-2+s,plantRow-4,'#4a7820'); pxFull(pc-1+s,plantRow-4,'#5a8830'); pxFull(pc+s,plantRow-4,'#7ab048'); pxFull(pc+1+s,plantRow-4,'#8ac058'); pxFull(pc+2+s,plantRow-4,'#7ab048'); pxFull(pc+3+s,plantRow-4,'#8ac058'); pxFull(pc+4+s,plantRow-4,'#7ab048'); pxFull(pc+5+s,plantRow-4,'#5a8830'); pxFull(pc+6+s,plantRow-4,'#4a7820');
      pxFull(pc-2+s,plantRow-5,'#3a6818'); pxFull(pc-1+s,plantRow-5,'#6a9838'); pxFull(pc+s,plantRow-5,'#7ab048'); pxFull(pc+1+s,plantRow-5,'#8ac058'); pxFull(pc+2+s,plantRow-5,'#8ac058'); pxFull(pc+3+s,plantRow-5,'#8ac058'); pxFull(pc+4+s,plantRow-5,'#7ab048'); pxFull(pc+5+s,plantRow-5,'#6a9838'); pxFull(pc+6+s,plantRow-5,'#3a6818');
      pxFull(pc-1+s,plantRow-6,'#4a7820'); pxFull(pc+s,plantRow-6,'#5a8830'); pxFull(pc+1+s,plantRow-6,'#7ab048'); pxFull(pc+2+s,plantRow-6,'#8ac058'); pxFull(pc+3+s,plantRow-6,'#7ab048'); pxFull(pc+4+s,plantRow-6,'#6a9838'); pxFull(pc+5+s,plantRow-6,'#4a7820');
      // Berries
      pxFull(pc+1+s,plantRow-3,'#c84040'); pxFull(pc+4+s,plantRow-2,'#c84040'); pxFull(pc-1+s,plantRow-5,'#c84040');
      // Mid canopy (rows -7 to -11)
      pxFull(pc+s,plantRow-7,'#3a6818'); pxFull(pc+1+s,plantRow-7,'#6a9838'); pxFull(pc+2+s,plantRow-7,'#7ab048'); pxFull(pc+3+s,plantRow-7,'#8ac058'); pxFull(pc+4+s,plantRow-7,'#7ab048'); pxFull(pc+5+s,plantRow-7,'#5a8830'); pxFull(pc-1+s,plantRow-7,'#3a6818');
      pxFull(pc-1+s,plantRow-8,'#4a7820'); pxFull(pc+s,plantRow-8,'#5a8830'); pxFull(pc+1+s,plantRow-8,'#7ab048'); pxFull(pc+2+s,plantRow-8,'#8ac058'); pxFull(pc+3+s,plantRow-8,'#8ac058'); pxFull(pc+4+s,plantRow-8,'#7ab048'); pxFull(pc+5+s,plantRow-8,'#5a8830'); pxFull(pc+6+s,plantRow-8,'#4a7820');
      pxFull(pc+s,plantRow-9,'#4a7820'); pxFull(pc+1+s,plantRow-9,'#6a9838'); pxFull(pc+2+s,plantRow-9,'#7ab048'); pxFull(pc+3+s,plantRow-9,'#8ac058'); pxFull(pc+4+s,plantRow-9,'#7ab048'); pxFull(pc+5+s,plantRow-9,'#5a8830');
      pxFull(pc+1+s,plantRow-10,'#3a6818'); pxFull(pc+2+s,plantRow-10,'#6a9838'); pxFull(pc+3+s,plantRow-10,'#7ab048'); pxFull(pc+4+s,plantRow-10,'#6a9838'); pxFull(pc+5+s,plantRow-10,'#3a6818');
      pxFull(pc+2+s,plantRow-11,'#4a7820'); pxFull(pc+3+s,plantRow-11,'#6a9838'); pxFull(pc+4+s,plantRow-11,'#4a7820');
      pxFull(pc+1+s,plantRow-8,'#c84040'); pxFull(pc+5+s,plantRow-10,'#c84040');
      // Upper canopy (rows -12 to -16)
      pxFull(pc+2+s,plantRow-12,'#3a6818'); pxFull(pc+3+s,plantRow-12,'#5a8830'); pxFull(pc+4+s,plantRow-12,'#6a9838'); pxFull(pc+5+s,plantRow-12,'#5a8830'); pxFull(pc+1+s,plantRow-12,'#3a6818');
      pxFull(pc+2+s,plantRow-13,'#4a7820'); pxFull(pc+3+s,plantRow-13,'#7ab048'); pxFull(pc+4+s,plantRow-13,'#6a9838'); pxFull(pc+5+s,plantRow-13,'#4a7820');
      pxFull(pc+3+s,plantRow-14,'#3a6818'); pxFull(pc+4+s,plantRow-14,'#5a8830'); pxFull(pc+5+s,plantRow-14,'#4a7820');
      pxFull(pc+3+s,plantRow-15,'#4a7820'); pxFull(pc+4+s,plantRow-15,'#5a8830');
      pxFull(pc+3+s,plantRow-16,'#3a6818'); pxFull(pc+4+s,plantRow-16,'#4a7820');
      pxFull(pc+3+s,plantRow-17,'#3a6018');
      pxFull(pc+3+s,plantRow-18,'#2a5010');
    } else if (type==='tall') {
      // Tall monstera-style plant — top at plantRow-14, wide arching leaves
      pxFull(pc+2,plantRow-1,'#3a6020'); pxFull(pc+2,plantRow-2,'#3a6020');
      // Lower leaves (rows -2 to -5)
      pxFull(pc-1+s,plantRow-2,'#3a6818'); pxFull(pc+s,plantRow-2,'#5a8030'); pxFull(pc+1+s,plantRow-2,'#6a9038'); pxFull(pc+3+s,plantRow-2,'#6a9038'); pxFull(pc+4+s,plantRow-2,'#5a8030'); pxFull(pc+5+s,plantRow-2,'#3a6818');
      pxFull(pc-2+s,plantRow-3,'#3a6020'); pxFull(pc-1+s,plantRow-3,'#5a8030'); pxFull(pc+s,plantRow-3,'#6a9038'); pxFull(pc+1+s,plantRow-3,'#4a7028'); pxFull(pc+3+s,plantRow-3,'#4a7028'); pxFull(pc+4+s,plantRow-3,'#6a9038'); pxFull(pc+5+s,plantRow-3,'#5a8030'); pxFull(pc+6+s,plantRow-3,'#3a6020');
      pxFull(pc-2+s,plantRow-4,'#4a7028'); pxFull(pc-1+s,plantRow-4,'#6a9038'); pxFull(pc+s,plantRow-4,'#5a8030'); pxFull(pc+4+s,plantRow-4,'#5a8030'); pxFull(pc+5+s,plantRow-4,'#6a9038'); pxFull(pc+6+s,plantRow-4,'#4a7028');
      pxFull(pc-1+s,plantRow-5,'#3a6020'); pxFull(pc+s,plantRow-5,'#4a7028'); pxFull(pc+5+s,plantRow-5,'#4a7028'); pxFull(pc+6+s,plantRow-5,'#3a6020');
      pxFull(pc+2,plantRow-3,'#3a6020'); pxFull(pc+2,plantRow-4,'#3a6020'); pxFull(pc+2,plantRow-5,'#3a6020');
      // Mid leaves (rows -6 to -9)
      pxFull(pc+s,plantRow-6,'#4a7028'); pxFull(pc+1+s,plantRow-6,'#6a9038'); pxFull(pc+2+s,plantRow-6,'#5a8030'); pxFull(pc+3+s,plantRow-6,'#6a9038'); pxFull(pc+4+s,plantRow-6,'#5a8030'); pxFull(pc+5+s,plantRow-6,'#4a7028');
      pxFull(pc-1+s,plantRow-7,'#3a6020'); pxFull(pc+s,plantRow-7,'#5a8030'); pxFull(pc+1+s,plantRow-7,'#6a9038'); pxFull(pc+2+s,plantRow-7,'#4a7028'); pxFull(pc+3+s,plantRow-7,'#4a7028'); pxFull(pc+4+s,plantRow-7,'#6a9038'); pxFull(pc+5+s,plantRow-7,'#5a8030'); pxFull(pc+6+s,plantRow-7,'#3a6020');
      pxFull(pc-1+s,plantRow-8,'#4a7028'); pxFull(pc+s,plantRow-8,'#5a8030'); pxFull(pc+4+s,plantRow-8,'#5a8030'); pxFull(pc+5+s,plantRow-8,'#4a7028');
      pxFull(pc+s,plantRow-9,'#3a6020'); pxFull(pc+5+s,plantRow-9,'#3a6020');
      pxFull(pc+2,plantRow-6,'#3a6020'); pxFull(pc+2,plantRow-7,'#3a6020'); pxFull(pc+2,plantRow-8,'#3a6020');
      // Upper leaves (rows -10 to -14)
      pxFull(pc+1+s,plantRow-10,'#4a7028'); pxFull(pc+2+s,plantRow-10,'#6a9038'); pxFull(pc+3+s,plantRow-10,'#5a8030'); pxFull(pc+4+s,plantRow-10,'#4a7028');
      pxFull(pc+s,plantRow-11,'#3a6020'); pxFull(pc+1+s,plantRow-11,'#5a8030'); pxFull(pc+2+s,plantRow-11,'#6a9038'); pxFull(pc+3+s,plantRow-11,'#5a8030'); pxFull(pc+4+s,plantRow-11,'#3a6020');
      pxFull(pc+1+s,plantRow-12,'#4a7028'); pxFull(pc+2+s,plantRow-12,'#5a8030'); pxFull(pc+3+s,plantRow-12,'#4a7028');
      pxFull(pc+2+s,plantRow-13,'#3a6020'); pxFull(pc+2+s,plantRow-14,'#4a7028');
      pxFull(pc+1+s,plantRow-13,'#3a6020'); pxFull(pc+3+s,plantRow-13,'#3a6020');
      pxFull(pc+2,plantRow-9,'#3a6020'); pxFull(pc+2,plantRow-10,'#3a6020'); pxFull(pc+2,plantRow-11,'#4a7028'); pxFull(pc+2,plantRow-12,'#3a6020');
    } else if (type==='trail') {
      pxFull(pc+2,plantRow-1,'#4a7028'); pxFull(pc+2,plantRow-2,'#3a6020');
      pxFull(pc+1+s,plantRow-2,'#5a8030'); pxFull(pc+s,plantRow-3,'#5a8030'); pxFull(pc+s,plantRow-4,'#4a7028');
      pxFull(pc-1+s,plantRow-4,'#6a9038'); pxFull(pc-1+s,plantRow-5,'#5a8030'); pxFull(pc-1+s,plantRow-6,'#4a7028');
      pxFull(pc-2+s,plantRow-6,'#6a9038'); pxFull(pc-2+s,plantRow-7,'#5a8030');
      pxFull(pc+3+s,plantRow-2,'#4a7028'); pxFull(pc+4+s,plantRow-3,'#5a8030'); pxFull(pc+4+s,plantRow-4,'#4a7028');
      pxFull(pc+5+s,plantRow-4,'#6a9038'); pxFull(pc+5+s,plantRow-5,'#5a8030'); pxFull(pc+5+s,plantRow-6,'#4a7028');
      pxFull(pc+6+s,plantRow-6,'#6a9038'); pxFull(pc+6+s,plantRow-7,'#5a8030');
      pxFull(pc+1+s,plantRow-3,'#4a7028'); pxFull(pc+2+s,plantRow-3,'#6a9038'); pxFull(pc+3+s,plantRow-3,'#4a7028');
      pxFull(pc+2+s,plantRow-4,'#5a8030'); pxFull(pc+2+s,plantRow-5,'#6a9038'); pxFull(pc+2+s,plantRow-6,'#5a8030');
    } else if (type==='succ') {
      pxFull(pc,plantRow-1,'#4a7828'); pxFull(pc+1,plantRow-1,'#5a8830'); pxFull(pc+2,plantRow-1,'#3a6820'); pxFull(pc+3,plantRow-1,'#5a8830');
      pxFull(pc,plantRow-2,'#3a6820'); pxFull(pc+1,plantRow-2,'#6a9840'); pxFull(pc+2,plantRow-2,'#8ab858'); pxFull(pc+3,plantRow-2,'#6a9840'); pxFull(pc+4,plantRow-2,'#3a6820');
      pxFull(pc+1,plantRow-3,'#4a7828'); pxFull(pc+2,plantRow-3,'#7ab850'); pxFull(pc+3,plantRow-3,'#4a7828');
      pxFull(pc,plantRow-3,'#5a8830'); pxFull(pc+4,plantRow-3,'#5a8830');
      pxFull(pc-1,plantRow-2,'#4a7828'); pxFull(pc+5,plantRow-2,'#4a7828');
      pxFull(pc-1,plantRow-3,'#3a6820'); pxFull(pc+5,plantRow-3,'#3a6820');
      pxFull(pc+1,plantRow-4,'#5a8830'); pxFull(pc+2,plantRow-4,'#8ab858'); pxFull(pc+3,plantRow-4,'#5a8830');
      pxFull(pc+2,plantRow-5,'#7ab850'); pxFull(pc+2,plantRow-6,'#6a9840');
      pxFull(pc+1,plantRow-5,'#4a7828'); pxFull(pc+3,plantRow-5,'#4a7828');
    } else {
      // Flower plant — taller stems, flowers pushed higher
      pxFull(pc+2,plantRow-1,'#3a6020'); pxFull(pc+2,plantRow-2,'#3a6020');
      pxFull(pc+1+s,plantRow-2,'#4a7028'); pxFull(pc+3+s,plantRow-2,'#4a7028');
      pxFull(pc+2,plantRow-3,'#3a6020'); pxFull(pc+2,plantRow-4,'#3a6020');
      pxFull(pc+s,plantRow-3,'#5a8030'); pxFull(pc+4+s,plantRow-3,'#5a8030');
      pxFull(pc+2,plantRow-5,'#3a6020'); pxFull(pc+2,plantRow-6,'#3a6020');
      pxFull(pc+1+s,plantRow-5,'#4a7028'); pxFull(pc+3+s,plantRow-5,'#4a7028');
      pxFull(pc+s,plantRow-6,'#5a8030'); pxFull(pc+4+s,plantRow-6,'#5a8030');
      // Pink flower left
      pxFull(pc+s,plantRow-8,'#c87ab0'); pxFull(pc+1+s,plantRow-8,'#e090c8'); pxFull(pc+2+s,plantRow-8,'#c87ab0');
      pxFull(pc+s,plantRow-7,'#e090c8'); pxFull(pc+1+s,plantRow-7,'#f8c0e0'); pxFull(pc+2+s,plantRow-7,'#e090c8');
      pxFull(pc+s,plantRow-6,'#c87ab0'); pxFull(pc+1+s,plantRow-6,'#e090c8'); pxFull(pc+2+s,plantRow-6,'#c87ab0');
      pxFull(pc+1+s,plantRow-9,'#c87ab0');
      // Gold flower right
      pxFull(pc+3+s,plantRow-8,'#d4a020'); pxFull(pc+4+s,plantRow-8,'#e8c040'); pxFull(pc+5+s,plantRow-8,'#d4a020');
      pxFull(pc+3+s,plantRow-7,'#e8c040'); pxFull(pc+4+s,plantRow-7,'#f8e060'); pxFull(pc+5+s,plantRow-7,'#e8c040');
      pxFull(pc+3+s,plantRow-6,'#d4a020'); pxFull(pc+4+s,plantRow-6,'#e8c040'); pxFull(pc+5+s,plantRow-6,'#d4a020');
      pxFull(pc+4+s,plantRow-9,'#d4a020');
    }
  });
  } else {
    // ── Wheel of the Year altar decorations ──────────────────────────────────
    var PR=sillRow2+1;
    var S=function(dc,dr,col){pxFull(wCol+dc,PR-dr,col);};
    var SR=function(dc,dr,w2,h2,col){c.fillStyle=col;c.fillRect(Math.round((wCol+dc)*P),Math.round((PR-dr-h2+1)*P),w2*P,h2*P);};

    if (sabbat==='samhain') {
      // ── Samhain: jack-o-lanterns + black candles ──
      [[2,5,5],[11,6,6],[21,5,5]].forEach(function(jd){
        var dc=jd[0],jh=jd[1],jw=jd[2];
        S(dc+Math.floor(jw/2),jh+1,'#1a4008'); // stem
        for(var jr=1;jr<=jh;jr++){for(var jc=0;jc<jw;jc++){
          var e=jc===0||jc===jw-1,eye=jr===Math.round(jh*0.65)&&(jc===1||jc===jw-2),mth=jr===Math.round(jh*0.35)&&jc>=1&&jc<=jw-2&&jc%2===1;
          S(dc+jc,jr,e?'#8a2c00':eye||mth?'#050505':jr===jh?'#c84800':'#d46000');
        }}
        SR(dc-1,1,jw+2,1,'#7a4820'); SR(dc-1,0,jw+2,1,'#6a3010');
      });
      [[36,6],[40,8]].forEach(function(cd,ci){
        SR(cd[0],cd[1],2,cd[1],'#1a0a1e');
        c.fillStyle='rgba(255,160,50,'+(0.78+Math.sin(t*6.3+ci*2)*0.2)+')';
        c.fillRect(Math.round((wCol+cd[0]+0.5)*P),Math.round((PR-cd[1]-1)*P),P,P);
        SR(cd[0]-1,1,4,1,'#2a1a2e'); SR(cd[0]-1,0,4,1,'#1e1228');
      });

    } else if (sabbat==='yule') {
      // ── Yule: Christmas tree + presents + two candles + pine sprigs ──
      SR(10,1,4,1,'#5a3010'); // trunk on sill
      // Presents
      SR(3,1,4,2,'#c82020'); S(4,3,'#ffb0b0'); S(5,2,'#ffb0b0');
      SR(15,1,4,2,'#2060c0'); S(16,3,'#90c0ff'); S(17,2,'#90c0ff');
      SR(6,1,4,2,'#208040'); S(7,3,'#90e0a0'); S(8,2,'#90e0a0');
      // Tree tiers
      SR(5,2,14,2,'#1a5810'); S(5,4,'#2a6820'); S(18,4,'#2a6820'); SR(6,4,12,1,'#2a6820');
      SR(6,5,12,2,'#1a5810'); SR(7,7,10,1,'#2a6820');
      SR(7,8,10,2,'#1a5810'); SR(8,10,8,1,'#2a6820');
      SR(8,11,8,2,'#1a5810'); SR(9,13,6,1,'#2a6820');
      SR(9,14,6,2,'#1a5810'); SR(10,16,4,1,'#2a6820');
      // Star
      S(11,17,'#f8e820'); S(12,17,'#f0d800'); S(11,18,'#ffe040'); S(12,18,'#ffe040');
      // Ornaments
      S(7,3,'#e03030'); S(16,3,'#40a0e0'); S(8,6,'#f0e030'); S(15,6,'#e03030');
      S(9,9,'#50c860'); S(14,9,'#f0e030'); S(10,12,'#e03030'); S(13,12,'#40a0e0'); S(11,15,'#f0e030');
      // Two tall candles right of tree
      [[22,9],[26,7]].forEach(function(sc,si){
        SR(sc[0],sc[1],2,sc[1],'#d8d4c8');
        c.fillStyle='rgba(255,230,80,'+(0.82+Math.sin(t*5.8+si*1.9)*0.15)+')';
        c.fillRect(Math.round((wCol+sc[0]+0.5)*P),Math.round((PR-sc[1]-1)*P),P,P);
        SR(sc[0]-1,1,4,1,'#a07838'); SR(sc[0]-1,0,4,1,'#8a6428');
      });
      // Pine sprigs at corners
      [[0,2],[28,2]].forEach(function(ps){
        S(ps[0],ps[1]+2,'#0a3008'); S(ps[0]+1,ps[1]+2,'#1a5010'); S(ps[0]+2,ps[1]+1,'#0a3008');
        S(ps[0]+1,ps[1]+3,'#cc1010');
      });

    } else if (sabbat==='imbolc') {
      // ── Imbolc: sacred flame brazier (centered) + white candles + snowdrops ──
      // Candles: left at dc=2 and dc=9, right at dc=30
      [[2,7],[9,9],[30,7]].forEach(function(wc3,ci){
        SR(wc3[0],wc3[1],2,wc3[1],'#f0eee8'); S(wc3[0],wc3[1],'#d0ccc4');
        c.fillStyle='rgba(255,248,140,'+(0.85+Math.sin(t*6+ci*2.2)*0.12)+')';
        c.fillRect(Math.round((wCol+wc3[0]+0.5)*P),Math.round((PR-wc3[1]-1)*P),P,P);
        c.fillStyle='rgba(255,160,40,0.35)'; c.fillRect(Math.round((wCol+wc3[0])*P),Math.round((PR-wc3[1]-1)*P),P,P);
        SR(wc3[0]-1,1,4,1,'#c0c8d0'); SR(wc3[0]-1,0,4,1,'#a0a8b0');
      });
      // Brazier centered between dc=11 and dc=30 → starts at dc=16
      SR(16,1,10,1,'#3a2010'); SR(16,0,10,1,'#2a1808'); // tripod legs on sill
      SR(18,2,6,3,'#2a1a0a'); // bowl body
      SR(17,4,8,1,'#4a2c18'); // bowl rim
      var bf2=0.7+Math.sin(t*6.5)*0.28;
      c.fillStyle='rgba(255,210,40,'+bf2+')'; c.fillRect(Math.round((wCol+20)*P),Math.round((PR-6)*P),P,P);
      c.fillStyle='rgba(255,170,20,'+(bf2*0.9)+')'; c.fillRect(Math.round((wCol+19)*P),Math.round((PR-5)*P),P,P);
      c.fillStyle='rgba(255,230,80,'+(bf2*0.85)+')'; c.fillRect(Math.round((wCol+21)*P),Math.round((PR-5)*P),P,P);
      c.fillStyle='rgba(255,90,10,0.5)'; c.fillRect(Math.round((wCol+20)*P),Math.round((PR-5)*P),P,P);
      c.fillStyle='rgba(255,140,30,0.5)'; c.fillRect(Math.round((wCol+19)*P),Math.round((PR-4)*P),P,P);
      c.fillStyle='rgba(255,140,30,0.5)'; c.fillRect(Math.round((wCol+21)*P),Math.round((PR-4)*P),P,P);
      // Snowdrops
      [[35,0],[38,0],[41,0]].forEach(function(sd,si){
        for(var sr=1;sr<=5+si;sr++) S(sd[0],sr,'#2a5818');
        S(sd[0],5+si,'#e8e8e8'); S(sd[0]+1,4+si,'#d8e8e0'); S(sd[0]+1,5+si,'#e8e8e8');
        S(sd[0]-1,3,'#2a6020'); S(sd[0]+1,2,'#2a6020');
        SR(sd[0]-1,1,4,1,'#7a4820'); SR(sd[0]-1,0,4,1,'#8a5030');
      });

    } else if (sabbat==='ostara') {
      // ── Ostara: spring flowers (tulip, daffodil, blossom) clustered + white bunny ──
      // Tulip (dc=2)
      var tp=2;
      for(var ts=1;ts<=6;ts++) S(tp+2,ts,'#2a5818');
      S(tp+1,3,'#2a6018'); S(tp+3,4,'#2a6018');
      S(tp+1,7,'#e03060'); S(tp+2,8,'#f04070'); S(tp+3,7,'#e03060');
      S(tp+1,8,'#c02050'); S(tp+2,7,'#f84878'); S(tp+3,8,'#c02050'); S(tp+2,9,'#e03060');
      SR(tp,1,6,1,'#7a4820'); SR(tp,0,6,1,'#6a3818');
      // Daffodil (dc=9)
      var dp=9;
      for(var ds=1;ds<=7;ds++) S(dp+2,ds,'#2a5818');
      S(dp+1,4,'#2a6018'); S(dp+3,5,'#2a6018');
      S(dp,8,'#e8c010'); S(dp+1,8,'#f0d020'); S(dp+2,9,'#f8e030'); S(dp+3,8,'#f0d020'); S(dp+4,8,'#e8c010');
      S(dp+1,9,'#f0d020'); S(dp+3,9,'#f0d020'); S(dp+2,10,'#e8a010');
      SR(dp,1,6,1,'#7a4820'); SR(dp,0,6,1,'#6a3818');
      // Cherry blossom branch (dc=17)
      var bp2=17;
      S(bp2+1,1,'#5a3010'); S(bp2+1,2,'#5a3010'); S(bp2+1,3,'#5a3010');
      S(bp2+2,4,'#5a3010'); S(bp2,4,'#5a3010'); S(bp2+2,5,'#5a3010'); S(bp2,5,'#5a3010');
      [[bp2,6],[bp2+1,7],[bp2+2,6],[bp2-1,5],[bp2+3,5],[bp2+2,8],[bp2+3,8],[bp2+1,8]].forEach(function(fl){S(fl[0],fl[1],'#f0b8d0');});
      [[bp2+1,6],[bp2+3,4],[bp2-1,4]].forEach(function(fl){S(fl[0],fl[1],'#e8a8c0');});
      SR(bp2-1,1,6,1,'#7a4820'); SR(bp2-1,0,6,1,'#6a3818');
      // White bunny (dc=25)
      var bdc2=25;
      S(bdc2+1,9,'#e8e8e8'); S(bdc2+1,8,'#e8e8e8'); S(bdc2+1,7,'#e8e8e8');
      S(bdc2,6,'#dde0dc'); S(bdc2+1,6,'#e8e8e8'); S(bdc2+2,6,'#dde0dc');
      S(bdc2,5,'#d8dcd8'); S(bdc2+1,5,'#e8e8e8'); S(bdc2+2,5,'#d8dcd8');
      S(bdc2,4,'#dde0dc'); S(bdc2+1,4,'#e8e8e8'); S(bdc2+2,4,'#dde0dc'); S(bdc2+3,4,'#e8e8e8');
      S(bdc2,3,'#d8dcd8'); S(bdc2+1,3,'#e8e8e8'); S(bdc2+2,3,'#d8dcd8');
      S(bdc2+1,6,'#f0a8b8'); S(bdc2-1,4,'#e8e8e8');
      SR(bdc2-1,1,6,1,'#8a5030'); SR(bdc2-1,0,6,1,'#7a4820'); SR(bdc2-2,-1,7,1,'#6a3818');

    } else if (sabbat==='beltane') {
      // ── Beltane: flower pots + lantern in center ──
      var rbC2=['#e03040','#40a0e8','#f0e030','#50c860'];
      [[2,1],[5,2],[8,1],[28,1],[31,2],[34,1]].forEach(function(ff,fi){
        S(ff[0]+1,ff[1]+2,'#2a6018'); S(ff[0],ff[1]+2,'#1a5010');
        S(ff[0],ff[1]+3,rbC2[fi%4]); S(ff[0]+1,ff[1]+3,rbC2[(fi+1)%4]); S(ff[0]+1,ff[1]+4,rbC2[(fi+2)%4]);
        SR(ff[0]-1,1,4,1,'#7a4820'); SR(ff[0]-1,0,4,1,'#6a3818');
      });
      // Lantern centered at dc=18
      var bnX=18;
      var blg=c.createRadialGradient(Math.round((wCol+bnX+2)*P),Math.round((PR-6)*P),0,Math.round((wCol+bnX+2)*P),Math.round((PR-6)*P),6*P);
      blg.addColorStop(0,'rgba(255,220,100,'+(0.38+candleFlicker*0.1)+')'); blg.addColorStop(1,'transparent');
      c.fillStyle=blg; c.fillRect(Math.round((wCol+bnX-3)*P),Math.round((PR-12)*P),14*P,12*P);
      S(bnX,11,'#2a2818'); S(bnX+1,12,'#2a2818'); S(bnX+2,12,'#2a2818'); S(bnX+3,11,'#2a2818');
      SR(bnX-1,10,6,1,'#3a3820');
      for(var blr=3;blr<=9;blr++){ S(bnX,blr,'#2a2818'); S(bnX+4,blr,'#2a2818'); }
      SR(bnX,6,5,1,'#2a2818');
      SR(bnX+1,3,3,3,'#f0d060'); SR(bnX+1,7,3,2,'#f0c030');
      c.fillStyle='rgba(255,248,140,'+(0.82+candleFlicker*0.15)+')'; c.fillRect(Math.round((wCol+bnX+2)*P),Math.round((PR-9)*P),P,P);
      c.fillStyle='rgba(255,200,60,'+(0.7+candleFlicker*0.2)+')'; c.fillRect(Math.round((wCol+bnX+2)*P),Math.round((PR-8)*P),P,P);
      SR(bnX-1,2,6,1,'#3a3820'); SR(bnX,1,5,1,'#3a3820'); SR(bnX,0,5,1,'#2a2818');

    } else if (sabbat==='litha') {
      // ── Litha: sunflower + ferns (moved closer) + cozy mug ──
      var sfX=3,sfH=14;
      // Stem with more leaf pairs
      for(var srl=1;srl<=sfH;srl++) S(sfX+2,srl,srl%3===0?'#3a6820':'#2a5818');
      S(sfX,sfH-5,'#2a6018'); S(sfX+1,sfH-4,'#2a6018');   // low left leaf
      S(sfX-1,sfH-5,'#3a7020');                             // extra leaf tip
      S(sfX+4,sfH-8,'#2a6018'); S(sfX+3,sfH-7,'#2a6018'); // mid right leaf
      S(sfX+5,sfH-8,'#3a7020');                             // extra leaf tip
      S(sfX,sfH-10,'#3a7020'); S(sfX+1,sfH-11,'#2a6018'); // upper left leaf
      S(sfX+4,sfH-11,'#2a6018'); S(sfX+5,sfH-10,'#3a7020'); // upper right leaf
      // Sunflower head — fuller, 3 rings
      var scX=sfX+2,scY=sfH+2;
      // Outer petal tips (dark gold, distance ~3)
      [[-3,0],[3,0],[0,-3],[0,3],[-2,-2],[2,-2],[2,2],[-2,2]].forEach(function(pe){S(scX+pe[0],scY-pe[1],'#b87800');});
      // Main petal ring (bright gold, distance 2)
      [[-2,0],[-1,-1],[0,-2],[1,-1],[2,0],[1,1],[0,2],[-1,1],[-2,1],[-1,2],[2,1],[1,2]].forEach(function(pe){S(scX+pe[0],scY-pe[1],'#e8b800');});
      // Inner glow ring (pale gold, distance 1)
      [[-1,0],[1,0],[0,-1],[0,1]].forEach(function(pe){S(scX+pe[0],scY-pe[1],'#f8d820');});
      // Center (rich dark brown, 2×2)
      S(scX,scY,'#2a1808'); S(scX+1,scY,'#2a1808'); S(scX,scY-1,'#3a2010'); S(scX+1,scY-1,'#2a1808');
      // Pot — darker so it reads against the window
      SR(sfX,1,5,1,'#4a2c10'); SR(sfX-1,0,6,1,'#3a1e08');
      // Ferns moved left (closer to sunflower)
      [[12,0],[18,0],[24,0]].forEach(function(fn,fi){
        for(var fr=1;fr<=8+fi*2;fr++){
          S(fn[0]+1,fr,'#1a5010');
          if(fr>1&&fr%2===0){S(fn[0],fr,'#2a6818'); S(fn[0]+2,fr,'#2a6818');}
          if(fr>2&&fr%2===1){S(fn[0]-1,fr,'#1a5010'); S(fn[0]+3,fr,'#1a5010');}
        }
        SR(fn[0]-1,1,5,1,'#7a4820'); SR(fn[0]-1,0,5,1,'#6a3818');
      });
      // Cozy mug with steam (dc=33)
      var gX=33;
      SR(gX,0,7,1,'#5a3018'); SR(gX,1,7,4,'#8a5030'); SR(gX,5,7,1,'#4a2010');
      SR(gX+1,2,5,2,'#a86040');
      S(gX+7,2,'#7a3c20'); S(gX+8,3,'#6a3018'); S(gX+7,4,'#7a3c20');
      c.fillStyle='rgba(50,25,8,0.5)'; c.fillRect(Math.round((wCol+gX+1)*P),Math.round((PR-5)*P),5*P,P);
      var mgSt=Math.sin(t*2.2);
      pxFull(wCol+gX+2,PR-7,'rgba(210,190,165,0.45)');
      pxFull(wCol+gX+3,PR-8+Math.round(mgSt*0.5),'rgba(210,190,165,0.38)');
      pxFull(wCol+gX+4,PR-9,'rgba(210,190,165,0.30)');
      pxFull(wCol+gX+2,PR-10+Math.round(mgSt*0.5),'rgba(210,190,165,0.20)');

    } else if (sabbat==='lughnasadh') {
      // ── Lughnasadh: sunflower vase + bread on board + sunflower ──
      // Vase sitting on sill
      SR(1,0,9,5,'#7a6040'); SR(2,1,7,3,'#9a8050');
      S(1,4,'#6a5030'); S(9,4,'#6a5030');
      for(var vs=5;vs<=15;vs++) S(3,vs,'#2a5818');
      for(var vs2=5;vs2<=12;vs2++) S(7,vs2,'#2a5818');
      S(2,8,'#2a6018'); S(4,7,'#2a6018'); S(6,7,'#2a6018'); S(8,9,'#2a6018');
      [[-2,0],[-1,-1],[0,-2],[1,-1],[2,0],[1,1],[0,2],[-1,1],[-2,1],[-1,2],[2,1],[1,2]].forEach(function(pe){S(3+pe[0],17-pe[1],'#e8b800');});
      S(3,17,'#3a2010'); S(4,17,'#3a2010'); S(3,16,'#4a2c18'); S(4,16,'#4a2c18');
      [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[1,1],[-1,1]].forEach(function(pe){S(7+pe[0],13-pe[1],'#e8b800');});
      S(7,13,'#3a2010'); S(8,13,'#3a2010');
      // Bread loaf sitting on board, board on sill
      SR(23,1,12,1,'#6a4c20'); SR(23,0,12,1,'#5a3c18');
      SR(24,2,10,3,'#8a4c18'); SR(25,5,8,1,'#a06028');
      S(24,4,'#7a3c10'); S(33,4,'#7a3c10');
      [[26,5],[28,5],[30,5],[32,5]].forEach(function(sc){S(sc[0],sc[1],'#6a3010');});
      // Small sunflower right
      var sf2X=38;
      for(var sr2=1;sr2<=10;sr2++) S(sf2X+1,sr2,'#2a5818');
      S(sf2X,6,'#2a6018'); S(sf2X+2,8,'#2a6018');
      [[-1,0],[0,-1],[1,0],[0,1],[-1,-1],[1,-1],[1,1],[-1,1]].forEach(function(pe){S(sf2X+1+pe[0],10+pe[1],'#e8b800');});
      S(sf2X+1,10,'#4a2c18'); S(sf2X+2,10,'#3a2010');
      SR(sf2X,1,4,1,'#7a4820'); SR(sf2X-1,0,5,1,'#6a3818');

    } else if (sabbat==='mabon') {
      // ── Mabon: autumn leaf canopy + wine chalice + harvest basket ──
      // Leaf canopy across full top (near ceiling)
      var lca=['#cc4010','#e06020','#e8a020','#c83010','#d86018','#a83808'];
      var roomTop = wyRow + 2; // near ceiling
      for(var xi=wCol;xi<wCol+wwCols;xi++){
        var ldr2=Math.round(1.5*Math.sin((xi-wCol)*0.7+0.4)+1.2);
        pxFull(xi, roomTop+ldr2,   lca[(xi*3)%6]);
        pxFull(xi, roomTop+ldr2+1, lca[(xi*3+2)%6]);
        if((xi-wCol)%2===0) pxFull(xi, roomTop+ldr2+2, lca[(xi*3+3)%6]);
        if((xi-wCol)%3===0) pxFull(xi, roomTop+ldr2+3, lca[(xi*3+4)%6]);
      }
      // Cozy mug with steam (dc=2)
      var cX=2;
      SR(cX,0,7,1,'#5a3018'); SR(cX,1,7,4,'#8a5030'); SR(cX,5,7,1,'#4a2010');
      SR(cX+1,2,5,2,'#a86040');
      S(cX+7,2,'#7a3c20'); S(cX+8,3,'#6a3018'); S(cX+7,4,'#7a3c20');
      c.fillStyle='rgba(50,25,8,0.5)'; c.fillRect(Math.round((wCol+cX+1)*P),Math.round((PR-5)*P),5*P,P);
      var mgSt2=Math.sin(t*2.0+0.8);
      pxFull(wCol+cX+2,PR-7,'rgba(210,190,165,0.45)');
      pxFull(wCol+cX+3,PR-8+Math.round(mgSt2*0.5),'rgba(210,190,165,0.38)');
      pxFull(wCol+cX+4,PR-9,'rgba(210,190,165,0.30)');
      pxFull(wCol+cX+2,PR-10+Math.round(mgSt2*0.5),'rgba(210,190,165,0.20)');
      // Harvest basket (dc=13, sits on sill)
      for(var hbr=1;hbr<=6;hbr++){for(var hbc=0;hbc<9;hbc++) S(13+hbc,hbr,(hbr+hbc)%2===0?'#9a6428':'#7a4a18');}
      SR(12,7,11,1,'#a87030');
      S(15,8,'#8a5820'); S(16,9,'#8a5820'); S(18,9,'#8a5820'); S(19,8,'#8a5820');
      S(14,7,'#cc3820'); S(15,7,'#aa2818');
      S(17,7,'#2a6018'); S(18,7,'#3a7020');
      SR(13,1,9,1,'#9a6428'); SR(13,0,9,1,'#7a4828');
    }
  }

  // Rain on glass — vertical streaks, fixed x positions
  if (hasRain || hasThunder) {
    var dpr2 = window.devicePixelRatio || 1;
    var numStreaks = hasThunder ? 9 : 5;
    var speed = hasThunder ? 18 : 10;
    for (var i2 = 0; i2 < numStreaks; i2++) {
      var gx2 = wx + 18 + i2 * ((ww - 36) / (numStreaks - 1));
      var gy2 = wy + 8 + ((t * (speed + i2 * 3) * dpr2 + i2 * 37) % (wh - 20));
      var ga = hasThunder ? 0.28 : 0.18;
      c.fillStyle = 'rgba(200,220,240,' + ga + ')';
      c.fillRect(gx2, gy2, 1.5 * dpr2, 6 * dpr2);
      c.fillStyle = 'rgba(180,210,235,' + (ga * 0.55) + ')';
      c.fillRect(gx2, gy2 + 6 * dpr2, dpr2, 5 * dpr2);
    }
  }

  candleFlicker=Math.sin(t*7)*0.12+Math.sin(t*13.3)*0.06;

  // ── Bookshelf ──────────────────────────────────────────────────────────────
  var SOFF=4, SCOLS2=totalRoomCols-4;
  var wallTop=Math.round(H*0.875/P);
  // Wall fill
  for(var r2=0;r2<wallTop;r2++){
    for(var cg=0;cg<4;cg++) px(cg,r2,(r2+cg)%11===0?wallMid:wallDark);
    for(var cb=SOFF;cb<SOFF+SCOLS2;cb++) px(cb,r2,'#1c1208');
    px(SOFF,r2,'#3a2510'); px(SOFF+SCOLS2-1,r2,'#3a2510');
  }
  // Top ledge
  for(var cb=SOFF;cb<SOFF+SCOLS2;cb++){ px(cb,1,'#5a3c1a'); px(cb,2,'#3a2510'); }

  // Two shelf rows — more vertical room so books can be taller
  var shelfRows=[Math.round(wallTop*0.48), wallTop-1];
  // Draw shelf planks
  shelfRows.forEach(function(sr){
    for(var cb=SOFF;cb<SOFF+SCOLS2;cb++){ px(cb,sr,'#5a3c1a'); px(cb,sr+1,'#2e1e08'); }
  });

  // Books — height fills each shelf gap, width packs to fill shelf width
  var bookPal=[['#8b2a1a','#5a1008'],['#1a3a6a','#0e2040'],['#2a5a1a','#183808'],['#6a3a1a','#401808'],
    ['#5a1a6a','#381048'],['#7a5a20','#4a3808'],['#1a5a4a','#0e3830'],['#7a2a2a','#4a1010'],
    ['#3a5a1a','#223808'],['#7a4a1a','#482c08'],['#3a1a5a','#201038'],['#6a2a1a','#3e1008'],
    ['#1a4a6a','#0e2848'],['#5a6a1a','#383808'],['#6a1a3a','#3e0828'],['#3a6a2a','#204018'],
    ['#6a2a4a','#3e1028'],['#8a5a1a','#503808'],['#5a3a1a','#361808'],['#7a1a2a','#480810']];
  var shelfW=totalRoomCols-SOFF-3;
  shelfRows.forEach(function(bot,ti){
    var prevBot=ti===0?3:shelfRows[ti-1]+2;
    var gap=bot-prevBot-1;
    var bh=Math.max(8,Math.round(gap*0.92));         // tall books — nearly full gap height
    var avgBW=Math.max(2,Math.round(shelfW/Math.max(6,Math.floor(shelfW/3.5))));
    var col=SOFF, ci=ti*7;
    while(col<totalRoomCols-3){
      var bw=Math.max(2,avgBW+((ci%3===0)?1:(ci%3===2)?-1:0));
      var endC=Math.min(col+bw,totalRoomCols-3);
      var sr4=bot-bh+1;
      var bc=bookPal[(ci)%bookPal.length];
      // Book body
      for(var r3=sr4;r3<bot;r3++) for(var c3=col;c3<endC;c3++) px(c3,r3,bc[0]);
      // Spine highlight
      for(var r3=sr4;r3<bot;r3++) px(col,r3,bc[1]);
      // Top page edge
      for(var c3=col+1;c3<endC;c3++) px(c3,sr4,'#d8d0b0');

      // Spine decoration — one of three patterns on every 3rd book
      var midR2=Math.round((sr4+bot)/2);
      if(ci%3===0){
        // Double band: two horizontal stripes
        for(var c3=col+1;c3<endC;c3++){px(c3,midR2-2,'#e8d8a0');px(c3,midR2+2,'#e8d8a0');}
      } else if(ci%3===1 && bh>=12){
        // Title block: wide pale rectangle in the middle third
        for(var rd=midR2-3;rd<=midR2+3;rd++) for(var c3=col+1;c3<endC;c3++) px(c3,rd,'rgba(232,220,180,0.45)');
        for(var c3=col+1;c3<endC;c3++){px(c3,midR2-3,'#c8b870');px(c3,midR2+3,'#c8b870');}
      } else if(ci%3===2){
        // Dot row + bottom stripe
        px(col+1,midR2,'#e8d090'); if(bw>=3)px(col+2,midR2,'#e8d090'); if(bw>=4)px(col+3,midR2,'#e8d090');
        for(var c3=col+1;c3<endC;c3++) px(c3,bot-3,'#c8b870');
      }

      ci++;
      col+=bw;
    }
  });

  // ── Floor ──────────────────────────────────────────────────────────────────
  var floorRow2=Math.round(H*0.875/P);
  for(var r4=floorRow2;r4<totalRows;r4++)for(var c4=0;c4<Math.ceil(W/P)+1;c4++)pxFull(c4,r4,r4===floorRow2?'#3a2810':r4===floorRow2+1?'#2a1e10':'#1a1208');

  // ── Vintage transistor radio (Option A) — bottom-right, moved in 1 book width ─
  var lLanternH = 15;
  var rrH  = Math.max(7, Math.round(lLanternH * 0.70)); // ~10 rows tall
  var rrW  = Math.round(rrH * 1.8);                      // classic boxy proportion
  var bkW  = Math.max(2, Math.round((totalRoomCols-SOFF-3) / Math.max(6, Math.floor((totalRoomCols-SOFF-3)/3.5))));
  var rrX  = totalRoomCols - rrW - 2 - bkW;             // inset by one book width
  var rrY  = floorRow2 - 1;
  var rrTop= rrY - rrH + 1;

  // Body — retro teal
  for(var rr2=rrTop;rr2<=rrY;rr2++) for(var rc2=rrX;rc2<rrX+rrW;rc2++) px(rc2,rr2,'#2a9090');
  // Top highlight strip
  for(var rc2=rrX;rc2<rrX+rrW;rc2++) px(rc2,rrTop,'#3ab0a8');
  // Bottom shadow strip
  for(var rc2=rrX;rc2<rrX+rrW;rc2++) px(rc2,rrY,'#186868');
  // Side edges
  for(var rr2=rrTop;rr2<=rrY;rr2++){ px(rrX,rr2,'#1e7878'); px(rrX+rrW-1,rr2,'#1e7878'); }

  // Speaker grille — left ~40%, dot pattern on cream backing
  var spEnd = rrX + Math.floor(rrW*0.42);
  for(var rr2=rrTop+1;rr2<=rrY-1;rr2++)
    for(var rc2=rrX+1;rc2<spEnd;rc2++)
      px(rc2,rr2,(rc2+rr2)%2===0?'#0e4040':'#c8a888');

  // Tuning band — right portion, cream/tan
  var tbX = spEnd+1, tbEnd = rrX+rrW-2;
  for(var rr2=rrTop+1;rr2<=rrY-1;rr2++)
    for(var rc2=tbX;rc2<tbEnd;rc2++) px(rc2,rr2,'#f0dca0');
  // Frequency lines (vertical ticks on tuning band)
  for(var rc2=tbX+1;rc2<tbEnd-1;rc2+=2) px(rc2,rrTop+2,'#b09050');
  // Tuning needle — red, about 60% from left of band
  var needle = tbX + Math.floor((tbEnd-tbX)*0.6);
  for(var rr2=rrTop+1;rr2<=rrY-2;rr2++) px(needle,rr2,'#c83020');
  px(needle,rrTop+1,'#ff4030'); // bright tip

  // Knobs row along bottom edge
  var knobY = rrY-1;
  var kCols = ['#8a2c14','#c8a030','#3a6020','#2848a0'];
  var kStep = Math.max(2, Math.floor(rrW / (kCols.length+1)));
  for(var ki=0;ki<kCols.length;ki++){
    var kx=rrX+Math.floor(kStep*0.6)+ki*kStep;
    if(kx < rrX+rrW-1){ px(kx,knobY,kCols[ki]); px(kx,knobY-1,'#f0dca0'); }
  }

  // Antenna — tilts up-right from top-right
  var aX=rrX+rrW-2, aY=rrTop;
  px(aX,aY-1,'#888'); px(aX+1,aY-2,'#999'); px(aX+1,aY-3,'#aaa'); px(aX+2,aY-4,'#bbb');

  // Base foot — slightly wider
  for(var rc2=rrX-1;rc2<=rrX+rrW;rc2++) px(rc2,rrY,'#125858');

  // AM·FM label on tuning band
  if(rrW>=12){
    var lbY=rrY-2;
    px(tbX,lbY,'#8a6030'); px(tbX+1,lbY,'#8a6030'); // tiny label dots suggestion
  }

  // Power light + glow when any sound active
  var radioOn = hasFire||hasRain||hasThunder||hasTrain;
  if(radioOn){
    var rBlink=0.6+Math.sin(t*2.8)*0.4;
    c.fillStyle='rgba(255,80,40,'+rBlink.toFixed(2)+')';
    c.fillRect(Math.round(rx0+(rrX+rrW-2)*P), Math.round((rrTop+1)*P), P, P);
    // Warm glow radiating from speaker area
    var glX=Math.round(rx0+(rrX+Math.floor(rrW*0.2))*P), glY=Math.round((rrTop+rrH*0.5)*P);
    var glr=c.createRadialGradient(glX,glY,0,glX,glY,rrH*P*1.5);
    glr.addColorStop(0,'rgba(255,160,80,0.18)'); glr.addColorStop(1,'transparent');
    c.fillStyle=glr; c.fillRect(glX-rrH*P*1.5,glY-rrH*P*1.5,rrH*P*3,rrH*P*3);
  } else {
    px(rrX+rrW-2,rrTop+1,'#0a2828');
  }

  // ── Table lantern — sitting on the right side of the windowsill ──────────────
  // Position: right portion of sill, sitting on top of it
  var lLC = wCol + wwCols - 11;  // left col of lantern (wider now)
  var lLR = sillRow2;             // sill surface row

  if (hasFire) {
    // Warm glow
    var lgx3=Math.round((lLC+4)*P), lgy3=Math.round((lLR-6)*P);
    var lgl3=c.createRadialGradient(lgx3,lgy3,0,lgx3,lgy3,16*P);
    lgl3.addColorStop(0,'rgba(255,215,90,'+(0.55+candleFlicker*0.14)+')');
    lgl3.addColorStop(0.35,'rgba(200,140,40,'+(0.20+candleFlicker*0.05)+')');
    lgl3.addColorStop(1,'transparent');
    c.fillStyle=lgl3;
    c.fillRect(lgx3-16*P, lgy3-14*P, 32*P, 24*P);
  }

  // Silver palette: dark=#2a2e34, mid=#3e4450, bright=#5a6270, hi=#7a8490
  // Finial / top knob
  pxFull(lLC+3, lLR-13, '#3e4450'); pxFull(lLC+4, lLR-13, '#5a6270');

  // Top cap (pyramid roof — 3 rows)
  pxFull(lLC+2, lLR-12, '#2a2e34'); pxFull(lLC+3, lLR-12, '#5a6270'); pxFull(lLC+4, lLR-12, '#7a8490'); pxFull(lLC+5, lLR-12, '#5a6270'); pxFull(lLC+6, lLR-12, '#2a2e34');
  pxFull(lLC+1, lLR-11, '#2a2e34'); pxFull(lLC+2, lLR-11, '#3e4450'); pxFull(lLC+3, lLR-11, '#5a6270'); pxFull(lLC+4, lLR-11, '#7a8490'); pxFull(lLC+5, lLR-11, '#5a6270'); pxFull(lLC+6, lLR-11, '#3e4450'); pxFull(lLC+7, lLR-11, '#2a2e34');
  for (var lci=lLC; lci<=lLC+8; lci++) pxFull(lci, lLR-10, lci===lLC||lci===lLC+8?'#2a2e34':lci===lLC+1||lci===lLC+7?'#3e4450':'#4e5562');

  // Glass body (7 rows, with silver frame)
  var fa3=hasFire?(0.72+candleFlicker*0.14):0;
  var lCtr = lLC+4;
  for (var llr=lLR-9; llr<=lLR-3; llr++) {
    pxFull(lLC,   llr, '#2a2e34'); pxFull(lLC+8, llr, '#2a2e34');
    pxFull(lLC+1, llr, '#3e4450'); pxFull(lLC+7, llr, '#3e4450');
    for (var llc=lLC+2; llc<=lLC+6; llc++) {
      if (hasFire) {
        var af3 = fa3 - Math.abs(llc-lCtr)*0.08 - Math.abs(llr-(lLR-6))*0.04;
        c.fillStyle='rgba(255,218,78,'+Math.max(0.18,af3)+')';
        c.fillRect(Math.round(llc*P), Math.round(llr*P), P, P);
      } else {
        pxFull(llc, llr, '#181c20');
      }
    }
  }

  // Flame
  if (hasFire) {
    var flH3 = 2 + Math.round(candleFlicker * 2);
    for (var llr2=lLR-9; llr2>=lLR-9-flH3; llr2--) {
      pxFull(lCtr, llr2, 'rgba(255,248,150,0.95)');
      if (llr2 < lLR-9) { pxFull(lCtr-1, llr2, 'rgba(255,220,80,0.5)'); pxFull(lCtr+1, llr2, 'rgba(255,220,80,0.4)'); }
    }
  }

  // Base collar
  c.fillStyle='#3e4450'; c.fillRect(Math.round((lLC)*P), Math.round((lLR-2)*P), 9*P, P);
  c.fillStyle='#5a6270'; c.fillRect(Math.round((lLC+1)*P), Math.round((lLR-2)*P), 7*P, P);
  // Base body
  c.fillStyle='#4e5562'; c.fillRect(Math.round((lLC)*P), Math.round((lLR-1)*P), 9*P, P);
  c.fillStyle='#3e4450'; c.fillRect(Math.round((lLC)*P), Math.round(lLR*P), 9*P, P);
  // Base foot
  c.fillStyle='#2a2e34'; c.fillRect(Math.round((lLC-1)*P), Math.round((lLR+1)*P), 11*P, P);
  c.fillStyle='#3e4450'; c.fillRect(Math.round((lLC)*P), Math.round((lLR+1)*P), 9*P, P);

  // ── String lights (drawn last — in front of everything) ───────────────────
  var lightPalette = {
    samhain: [[220,80,255],[255,80,20],[140,0,220],[255,140,0]],
    yule:    [[255,80,80],[60,180,80],[255,220,60],[80,160,255],[255,255,255]],
    imbolc:  [[255,255,220],[200,220,255],[255,210,240],[220,240,220]],
    ostara:  [[255,160,200],[160,220,160],[255,240,120],[180,200,255]],
    beltane: [[255,60,80],[60,200,80],[255,220,40],[80,180,255],[255,120,200]],
    litha:   [[255,240,60],[255,200,20],[255,255,160],[255,220,80]],
    lughnasadh:[[255,200,40],[220,140,30],[255,230,80],[200,120,20]],
    mabon:   [[220,80,20],[180,100,20],[255,160,40],[150,60,10]],
  };
  var lPal = lightPalette[sabbat] || [[255,210,80],[255,180,50],[255,230,110],[255,195,60]];
  var bulbSpacing = 7;
  var wireY = 2.2 * P;
  // Wire
  c.strokeStyle='rgba(60,45,25,0.55)'; c.lineWidth=Math.max(1,P*0.4);
  c.beginPath(); c.moveTo(0,wireY); c.lineTo(W,wireY); c.stroke();
  // Bulbs
  for (var bi=0; bi * bulbSpacing * P < W + bulbSpacing*P; bi++) {
    var bx2 = (bi * bulbSpacing + 1) * P;
    var by2 = wireY + 1.8 * P;
    var rgb = lPal[bi % lPal.length];
    var twinkle = 0.70 + 0.28 * Math.sin(t * 1.1 + bi * 1.618);
    // Glow halo
    var bgrd = c.createRadialGradient(bx2, by2, 0, bx2, by2, 3.5*P);
    bgrd.addColorStop(0,'rgba('+rgb[0]+','+rgb[1]+','+rgb[2]+','+(twinkle*0.55)+')');
    bgrd.addColorStop(1,'transparent');
    c.fillStyle=bgrd; c.fillRect(bx2-4*P, by2-4*P, 8*P, 8*P);
    // Bulb body
    c.fillStyle='rgba('+rgb[0]+','+rgb[1]+','+rgb[2]+','+twinkle+')';
    c.fillRect(bx2-P*0.5, by2-P*0.5, P*1.5, P*2);
    // Tiny cap
    c.fillStyle='rgba(80,60,30,0.7)';
    c.fillRect(bx2-P*0.3, wireY+P*0.8, P, P*0.8);
  }
}



drawScene();
