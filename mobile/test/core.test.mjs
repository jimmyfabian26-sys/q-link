import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import jsQR from 'jsqr';
import { normalizeLink, wifiContent, createMatrix, cleanDesign, analyzeContrast, newHistoryEntry, readHistory, DEFAULT_DESIGN } from '../src/core.js';
import { renderCanvas, renderSvg } from '../src/render.js';

function decode(canvas) {
  const { data, width, height } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(new Uint8ClampedArray(data), width, height)?.data;
}
test('normaliza enlaces y rechaza esquemas activos o credenciales', () => {
  assert.equal(normalizeLink(' example.com/ruta?x=1 '), 'https://example.com/ruta?x=1');
  assert.equal(normalizeLink('http://ejemplo.com'), 'http://ejemplo.com/');
  for (const input of ['javascript:alert(1)', 'data:text/html,hello', 'ftp://example.com', 'https://user:pass@example.com', 'no es url', 'https://']) assert.throws(() => normalizeLink(input));
});
test('escapa los datos Wi-Fi y conserva caracteres especiales sin quitar espacios del SSID', () => {
  assert.equal(wifiContent({ ssid: ' Mi;Red ', password: 'a:b\\c,"', hidden: true }), 'WIFI:S: Mi\\;Red ;T:WPA;P:a\\:b\\\\c\\,\\";H:true;;');
  assert.equal(wifiContent({ ssid: 'Invitados', password: 'no guardar', security: 'nopass' }), 'WIFI:S:Invitados;T:nopass;P:;H:false;;');
  assert.throws(() => wifiContent({ ssid: 'a'.repeat(33), password: '12345678' }));
  assert.throws(() => wifiContent({ ssid: 'ñ'.repeat(17), password: '12345678' }));
  assert.throws(() => wifiContent({ ssid: 'Red', password: '' }));
});
test('el historial rechaza Wi-Fi y sanea datos almacenados o corruptos', () => {
  assert.throws(() => newHistoryEntry('wifi', 'WIFI:secret', DEFAULT_DESIGN));
  assert.throws(() => newHistoryEntry('text', 'WIFI:secret', DEFAULT_DESIGN));
  const entry = newHistoryEntry('link', 'https://example.com/', { color1: 'url(javascript:x)', logoScale: 1 });
  assert.equal(entry.design.color1, DEFAULT_DESIGN.color1);
  assert.equal(entry.design.logoScale, .2);
  assert.equal(readHistory('broken').length, 0);
  assert.equal(readHistory(JSON.stringify([{ mode: 'wifi', id: 'bad', content: 'secret' }, entry])).length, 1);
  assert.equal(readHistory(JSON.stringify(Array.from({ length: 40 }, () => entry))).length, 30);
});
test('detecta colores claros o invertidos y limita diseños', () => {
  assert.equal(analyzeContrast(DEFAULT_DESIGN).level, 'good');
  assert.equal(analyzeContrast(cleanDesign({ color1: '#ffffff', color2: '#ffffff' })).level, 'poor');
  assert.equal(analyzeContrast(cleanDesign({ color1: '#ffffff', color2: '#ffffff', background: '#000000',background2:'#000000' })).level, 'poor');
  assert.equal(cleanDesign({ logoScale: -.5 }).logoScale, .1);
});
for (const [mode, content] of [
  ['link', 'https://example.com/portafolio?origen=q-link'],
  ['wifi', wifiContent({ ssid: 'Red;demo', password: 'Clave:de,prueba\\123' })],
  ['text', 'Hola, Ecuador. Un mensaje con ñ y acentos: conexión.'],
]) {
  test(`PNG ${mode}: conserva contenido en todas las resoluciones`, () => {
    const matrix = createMatrix(content);
    for (const size of [512, 1024, 2048]) assert.equal(decode(renderCanvas(createCanvas(size, size), matrix, DEFAULT_DESIGN, null, size)), content);
  });
}
for (const direction of ['diagonal', 'horizontal', 'vertical', 'radial']) {
  test(`SVG ${direction}: lectura real y quiet zone`, async () => {
    const content = 'https://example.com/qr';
    const svg = renderSvg(createMatrix(content), { ...DEFAULT_DESIGN, direction });
    const image = await loadImage(Buffer.from(svg));
    const canvas = createCanvas(1024, 1024); canvas.getContext('2d').drawImage(image, 0, 0, 1024, 1024);
    assert.equal(decode(canvas), content);
    assert.equal(canvas.getContext('2d').getImageData(0,0,1,1).data[3],0);
  });
}
test('PNG y SVG con un logo conservan lectura; SVG rechaza contenido externo', async () => {
  const logo = createCanvas(80, 40), context = logo.getContext('2d');
  context.fillStyle = '#6651cf'; context.fillRect(0, 0, 80, 40); context.fillStyle = '#ffffff'; context.font = 'bold 22px sans-serif'; context.fillText('JD', 20, 28);
  const content = 'https://example.com/q-link/logo', matrix = createMatrix(content);
  assert.equal(decode(renderCanvas(createCanvas(1024, 1024), matrix, DEFAULT_DESIGN, logo)), content);
  const svg = renderSvg(matrix, DEFAULT_DESIGN, logo.toDataURL('image/png'));
  const canvas = createCanvas(1024, 1024); canvas.getContext('2d').drawImage(await loadImage(Buffer.from(svg)), 0, 0);
  assert.equal(decode(canvas), content);
  assert.ok(!renderSvg(matrix, DEFAULT_DESIGN, 'https://host.test/a.svg').includes('<image'));
});

test('enlaces del portafolio y GitHub configurados en Q-Link Web', () => {
  const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.equal(new URL(config.portfolioUrl).hostname, 'jimmydiaz-portfolio.vercel.app');
  assert.equal(new URL(config.authorUrl).hostname, 'github.com');
  for (const id of ['topPortfolio', 'portfolioLink', 'authorLink']) assert.match(html, new RegExp('id="' + id + '"'));
  assert.match(app, /config\.portfolioUrl/);
  assert.match(app, /config\.authorUrl/);
});

test('degradado de fondo y valores predeterminados',()=>{assert.equal(DEFAULT_DESIGN.background,'#ffffff');assert.equal(DEFAULT_DESIGN.background2,'#ffffff');assert.equal(DEFAULT_DESIGN.color1,'#000000');assert.equal(DEFAULT_DESIGN.color2,'#000000');const s='https://example.com/classic';const c=renderCanvas(createCanvas(1024,1024),createMatrix(s),cleanDesign({background:'#c5f4ff',background2:'#e1f4ff',backgroundDirection:'horizontal'}));assert.equal(decode(c),s);assert.equal(c.getContext('2d').getImageData(0,0,1,1).data[3],0);assert.notDeepEqual(Array.from(c.getContext('2d').getImageData(60,512,1,1).data),Array.from(c.getContext('2d').getImageData(964,512,1,1).data));});

test('historial conserva logo local y opción de fondo; rechaza URL externa',()=>{
 const logo={data:'data:image/png;base64,AA==',name:'logo.png'};
 const entry=newHistoryEntry('text','hola',{logoBackground:true},logo);
 const restored=readHistory(JSON.stringify([entry]))[0];
 assert.deepEqual(restored.logo,logo);assert.equal(restored.design.logoBackground,true);
 assert.equal(newHistoryEntry('text','hola',{}, {data:'https://example.com/a.png'}).logo,null);
 assert.equal(readHistory(JSON.stringify([{...entry,logo:undefined}]))[0].logo,null);
});
test('PDF A4 contiene imagen QR sin pérdida y referencias correctas',async()=>{
 const {renderPdf}=await import('../src/pdf.js');
 const {inflateSync}=await import('node:zlib');
 const content='https://apps.microsoft.com/detail/9NBQBLKPMQC4';
 const canvas=renderCanvas(createCanvas(512,512),createMatrix(content),DEFAULT_DESIGN,null,512);
 const pdf=Buffer.from(await renderPdf(canvas),'base64'),str=pdf.toString('latin1');
 assert.ok(str.startsWith('%PDF-1.4'));assert.ok(str.includes('/MediaBox [0 0 595.28 841.89]'));
 const match=/4 0 obj\n[^\n]*\/Length (\d+) >>\nstream\n/.exec(str);assert.ok(match);
 const start=match.index+match[0].length,rgb=inflateSync(pdf.subarray(start,start+Number(match[1])));
 assert.equal(rgb.length,512*512*3);
 const rgba=new Uint8ClampedArray(512*512*4);
 for(let i=0,j=0;i<rgb.length;i+=3,j+=4){rgba[j]=rgb[i];rgba[j+1]=rgb[i+1];rgba[j+2]=rgb[i+2];rgba[j+3]=255;}
 assert.equal(jsQR(rgba,512,512)?.data,content);
 const xref=Number(/startxref\n(\d+)/.exec(str)[1]);assert.equal(str.slice(xref,xref+4),'xref');
});
