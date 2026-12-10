import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';

const repoRoot = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const assetsV2Dir = path.join(repoRoot, 'src', 'system', 'sns-v14-dev', 'assets', 'v2');
const fxDir = path.join(assetsV2Dir, 'fx');
const scrollSrcPath = path.join(assetsV2Dir, 'pergaminho-shinobi.webp');
const scrollCleanPath = path.join(assetsV2Dir, 'pergaminho-shinobi-limpo.webp');
const mistMaskPath = path.join(fxDir, 'nevoa-mask.webp');
const chromePath = String.raw`C:\Program Files\Google\Chrome\Application\chrome.exe`;

fs.mkdirSync(fxDir, { recursive: true });
const scrollB64 = fs.readFileSync(scrollSrcPath).toString('base64');

const mistSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="256" viewBox="0 0 1024 256">
  <defs>
    <filter id="mistNoise" x="-10%" y="-20%" width="120%" height="140%">
      <feTurbulence type="fractalNoise" baseFrequency="0.011 0.038" numOctaves="4" seed="11" result="noise"/>
      <feColorMatrix type="matrix"
        values="0 0 0 0 1
                0 0 0 0 1
                0 0 0 0 1
                0 0 0 1.45 -0.18" in="noise" result="clouds"/>
      <feGaussianBlur stdDeviation="4" in="clouds"/>
    </filter>
    <linearGradient id="cloudCoverage" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.54"/>
      <stop offset="28%" stop-color="#ffffff" stop-opacity="0.72"/>
      <stop offset="56%" stop-color="#ffffff" stop-opacity="0.88"/>
      <stop offset="72%" stop-color="#ffffff" stop-opacity="1"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="1"/>
    </linearGradient>
    <linearGradient id="solidRightMask" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset="58%" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset="74%" stop-color="#ffffff" stop-opacity="1"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="1"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="256" fill="url(#cloudCoverage)"/>
  <rect x="60" y="0" width="690" height="256" fill="#ffffff" filter="url(#mistNoise)"/>
  <rect width="1024" height="256" fill="url(#solidRightMask)"/>
</svg>`;
const mistSvgB64 = Buffer.from(mistSvg, 'utf8').toString('base64');

const tmpHtml = path.join(repoRoot, 'dist', '_tmp_gen_assets_gate7.html');
fs.mkdirSync(path.dirname(tmpHtml), { recursive: true });

fs.writeFileSync(tmpHtml, `<!doctype html>
<html>
<head><meta charset="utf-8"></head>
<body>
<pre id="out-clean"></pre>
<pre id="out-mist"></pre>
<span id="ready"></span>
<script>
function loadImg(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

(async () => {
  const srcImg = await loadImg("data:image/webp;base64,${scrollB64}");
  const c1 = document.createElement('canvas');
  c1.width = 648;
  c1.height = 1944;
  const ctx1 = c1.getContext('2d');
  ctx1.drawImage(srcImg, 0, 0);

  // Copia o miolo limpo de papel (y=580..950) para cobrir apenas a paisagem sumi-e (y=1420..1790)
  const patch = document.createElement('canvas');
  patch.width = 544;
  patch.height = 370;
  const pCtx = patch.getContext('2d');
  pCtx.drawImage(srcImg, 52, 580, 544, 370, 0, 0, 544, 370);
  // Gradiente alfa no próprio patch: suave no topo (0..45px) e antes da haste inferior (358..370px)
  pCtx.globalCompositeOperation = 'destination-in';
  const alphaGrad = pCtx.createLinearGradient(0, 0, 0, 370);
  alphaGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
  alphaGrad.addColorStop(45 / 370, 'rgba(0,0,0,1)');
  alphaGrad.addColorStop(358 / 370, 'rgba(0,0,0,1)');
  alphaGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
  pCtx.fillStyle = alphaGrad;
  pCtx.fillRect(0, 0, 544, 370);

  ctx1.drawImage(patch, 52, 1420);
  document.getElementById('out-clean').textContent = c1.toDataURL('image/webp', 0.92);

  // 2. Gera fx/nevoa-mask.webp (1024x256)
  const mistImg = await loadImg("data:image/svg+xml;base64,${mistSvgB64}");
  const c2 = document.createElement('canvas');
  c2.width = 1024;
  c2.height = 256;
  const ctx2 = c2.getContext('2d');
  // Base mínima (54% a 100%) + nuvens orgânicas por cima + branco sólido garantido de 74%..100%
  const baseFloor = ctx2.createLinearGradient(0, 0, 1024, 0);
  baseFloor.addColorStop(0.0, 'rgba(255,255,255,0.54)');
  baseFloor.addColorStop(0.55, 'rgba(255,255,255,0.74)');
  baseFloor.addColorStop(0.74, 'rgba(255,255,255,1)');
  baseFloor.addColorStop(1.0, 'rgba(255,255,255,1)');
  ctx2.fillStyle = baseFloor;
  ctx2.fillRect(0, 0, 1024, 256);
  ctx2.drawImage(mistImg, 0, 0);
  document.getElementById('out-mist').textContent = c2.toDataURL('image/webp', 0.92);

  document.getElementById('ready').textContent = 'DONE';
})();
</script>
</body>
</html>`, 'utf8');

try {
  const dom = execFileSync(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--virtual-time-budget=3000',
    '--dump-dom',
    pathToFileURL(tmpHtml).href
  ], { encoding: 'utf8', maxBuffer: 25 * 1024 * 1024 });

  const cleanMatch = dom.match(/<pre id="out-clean">(data:image\/webp;base64,[^<]+)<\/pre>/);
  const mistMatch = dom.match(/<pre id="out-mist">(data:image\/webp;base64,[^<]+)<\/pre>/);
  if (!cleanMatch || !mistMatch) {
    throw new Error('Falha ao extrair WebPs do Chrome headless.');
  }
  fs.writeFileSync(scrollCleanPath, Buffer.from(cleanMatch[1].split(',')[1], 'base64'));
  fs.writeFileSync(mistMaskPath, Buffer.from(mistMatch[1].split(',')[1], 'base64'));

  const s1 = fs.statSync(scrollCleanPath).size;
  const s2 = fs.statSync(mistMaskPath).size;
  if (s1 <= 5120 || s2 <= 5120) {
    throw new Error(`Tamanho inesperado: clean=${s1} mist=${s2}`);
  }
  console.log(`Gerados: pergaminho-shinobi-limpo.webp (${s1} B), fx/nevoa-mask.webp (${s2} B)`);
} finally {
  if (fs.existsSync(tmpHtml)) fs.unlinkSync(tmpHtml);
}
