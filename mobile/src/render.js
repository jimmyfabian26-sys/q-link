import { cleanDesign } from './core.js';

export function renderCanvas(canvas, matrix, rawDesign, logo = null, resolution = 1024) {
  const design = cleanDesign(rawDesign);
  canvas.width = canvas.height = resolution;
  const ctx = canvas.getContext('2d');
  const total = matrix.size + 8;
  const unit = resolution / total;
  const radius=Math.min(total*.12,12)*unit;
  ctx.clearRect(0,0,resolution,resolution);
  ctx.beginPath();ctx.roundRect(0,0,resolution,resolution,radius);
  const gradient=(direction,a,b)=>{
    const g=direction==='radial'?ctx.createRadialGradient(resolution/2,resolution/2,0,resolution/2,resolution/2,resolution/Math.sqrt(2)):ctx.createLinearGradient(0,0,direction==='vertical'?0:resolution,direction==='horizontal'?0:resolution);
    g.addColorStop(0,a);g.addColorStop(1,b);return g;
  };
  ctx.fillStyle=gradient(design.backgroundDirection,design.background,design.background2);ctx.fill();
  ctx.fillStyle=gradient(design.direction,design.color1,design.color2);
  for (let row = 0; row < matrix.size; row++) for (let col = 0; col < matrix.size; col++) {
    if (!matrix.data[row * matrix.size + col]) continue;
    const x = Math.round((col + 4) * unit), y = Math.round((row + 4) * unit);
    ctx.fillRect(x, y, Math.round((col + 5) * unit) - x, Math.round((row + 5) * unit) - y);
  }
  if (logo) {
    const size = Math.round(matrix.size * unit * design.logoScale), pad = Math.round(size * 0.12);
    const xy = Math.round((resolution - size) / 2);
    ctx.fillStyle = design.logoBackground ? gradient(design.backgroundDirection,design.background,design.background2) : '#ffffff'; ctx.fillRect(xy - pad, xy - pad, size + 2 * pad, size + 2 * pad);
    const scale = Math.min(size / logo.width, size / logo.height);
    const w = logo.width * scale, h = logo.height * scale;
    ctx.drawImage(logo, (resolution - w) / 2, (resolution - h) / 2, w, h);
  }
  return canvas;
}

export function renderSvg(matrix, rawDesign, logoData = null, logoAspect = 1) {
  const design = cleanDesign(rawDesign), total = matrix.size + 8;
  const gradient=(id,direction,a,b)=>direction==='radial'
    ? `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${total/2}" cy="${total/2}" r="${total/Math.sqrt(2)}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`
    : `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${direction==='vertical'?0:total}" y2="${direction==='horizontal'?0:total}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const modules = [];
  for (let row = 0; row < matrix.size; row++) for (let col = 0; col < matrix.size; col++) if (matrix.data[row * matrix.size + col]) modules.push(`M${col + 4} ${row + 4}h1v1h-1z`);
  let image = '';
  // Only locally rasterized PNGs are accepted; SVG cannot embed arbitrary markup/URLs.
  if (logoData && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(logoData)) {
    const size = matrix.size * design.logoScale, pad = size * 0.12, xy = (total - size) / 2;
    image = `<rect x="${xy - pad}" y="${xy - pad}" width="${size + 2 * pad}" height="${size + 2 * pad}" fill="${design.logoBackground ? 'url(#paper)' : '#ffffff'}"/><image href="${logoData}" x="${xy}" y="${xy}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 ${total} ${total}"><defs>${gradient("paper",design.backgroundDirection,design.background,design.background2)}${gradient("ink",design.direction,design.color1,design.color2)}</defs><rect width="${total}" height="${total}" rx="${Math.min(total*.12,12)}" fill="url(#paper)"/><path d="${modules.join('')}" fill="url(#ink)"/>${image}</svg>`;
}
