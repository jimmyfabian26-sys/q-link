import {shareQr,installLinks} from './native.js';
import './style.css';
import { DEFAULT_DESIGN, PRESETS, cleanDesign, normalizeLink, wifiContent, createMatrix, analyzeContrast, readHistory, newHistoryEntry, cleanLogo } from './core.js';
import { renderCanvas, renderSvg } from './render.js';
import { renderPdf } from './pdf.js';

const $ = id => document.getElementById(id);
const config = __APP_CONFIG__;
const HISTORY_KEY = 'qlink.web.history.v1';
const THEME_KEY = 'qlink.web.theme.v1';
const state = { mode: 'link', design: { ...DEFAULT_DESIGN }, matrix: null, content: '', logo: null, logoData: null, logoInfo: null, history: [], busy: false };
let toastTimer, renderTimer, logoRevision = 0;
function toast(message) {
  $('toast').textContent = message; $('toast').hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4200);
}
function readStorage(key) { try { return localStorage.getItem(key); } catch { return null; } }
function writeStorage(key, value) {
  try { localStorage.setItem(key, value); return true; }
  catch { toast('No se pudo guardar en esta aplicación. Puedes seguir generando y descargando QR.'); return false; }
}
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $('themeToggle').textContent = theme === 'dark' ? '☼' : '☾';
  $('themeToggle').setAttribute('aria-label', `Cambiar a tema ${theme === 'dark' ? 'claro' : 'oscuro'}`);
}
function setEnabled(valid) {
  ['downloadPng', 'downloadSvg', 'downloadPdf', 'copyImage', 'exportOpen'].forEach(id => { $(id).disabled = !valid; });
  $('saveHistory').disabled = !valid || state.mode === 'wifi';
  $('saveHistory').hidden = state.mode === 'wifi';
}
function syncDesign() {
  for (const key of ['color1', 'color2', 'background', 'background2']) {
    $(key).value = state.design[key]; $(key + 'Value').textContent = state.design[key].toUpperCase();
  }
  $('direction').value = state.design.direction; $('backgroundDirection').value = state.design.backgroundDirection;
  $('logoBackground').checked=state.design.logoBackground;
  $('logoScale').value = Math.round(state.design.logoScale * 100);
  $('logoScaleValue').textContent = `${Math.round(state.design.logoScale * 100)}%`;
  document.querySelectorAll('.preset').forEach((btn, i) => { btn.setAttribute('aria-pressed', String(PRESETS[i].color1 === state.design.color1 && PRESETS[i].color2 === state.design.color2 && PRESETS[i].background === state.design.background && PRESETS[i].background2 === state.design.background2)); });
}
function contentFromForm() {
  if (state.mode === 'link') return normalizeLink($('linkInput').value);
  if (state.mode === 'wifi') return wifiContent({ ssid: $('ssid').value, password: $('password').value, security: $('security').value, hidden: $('hiddenNetwork').checked });
  const text = $('textInput').value;
  if (!text.trim()) throw new Error('Escribe el texto que quieres compartir.');
  return text;
}
function refresh() {
  clearTimeout(renderTimer);
  try {
    state.content = contentFromForm();
    try { state.matrix = createMatrix(state.content); }
    catch { throw new Error('El contenido es demasiado largo para este QR. Prueba un texto o enlace más corto.'); }
    renderCanvas($('qrCanvas'), state.matrix, state.design, state.logo);
    $('qrCanvas').hidden = false; $('emptyPreview').hidden = true;
    $('inputStatus').className = 'input-status';
    $('inputStatus').textContent = state.mode === 'link' && state.content === 'https://example.com/' ? 'Enlace de ejemplo. Sustitúyelo por el tuyo.' : 'Listo. Tu QR se ha generado en este dispositivo.';
    const quality = analyzeContrast(state.design);
    document.querySelector('.quality').dataset.level = quality.level;
    $('qualityIcon').textContent = quality.level === 'good' ? '✓' : '!';
    $('qualityTitle').textContent = quality.level === 'good' ? 'Buen contraste' : quality.level === 'fair' ? 'Mejora el contraste' : 'Contraste bajo';
    $('qualityText').textContent = quality.level === 'good' ? 'Prueba su lectura antes de imprimir o compartir.' : 'Elige colores más oscuros y un fondo claro.';
    setEnabled(true);
  } catch (error) {
    state.matrix = null; state.content = '';
    $('qrCanvas').hidden = true; $('emptyPreview').hidden = false;
    $('inputStatus').className = 'input-status error'; $('inputStatus').textContent = state.mode==='link'&&!$('linkInput').value.trim()?'Esperando URL…':error.message;
    $('qualityTitle').textContent = 'Esperando contenido'; $('qualityText').textContent = 'Completa los campos para generar tu QR.';
    document.querySelector('.quality').dataset.level = 'waiting'; $('qualityIcon').textContent = '◇';
    setEnabled(false);
  }
}
function delayedRefresh() {
  // Disable downloads immediately so a pending render cannot export stale content.
  setEnabled(false); state.matrix = null;
  clearTimeout(renderTimer); renderTimer = setTimeout(refresh, 140);
}
function switchMode(mode) {
  state.mode = mode;
  for (const candidate of ['link', 'wifi', 'text']) {
    $(candidate + 'Panel').hidden = candidate !== mode;
    $('tab-' + candidate).setAttribute('aria-selected', String(candidate === mode));
    $('tab-' + candidate).tabIndex = candidate === mode ? 0 : -1;
  }
  refresh();
}
async function exportNative(format, preview=false) {
 if(!state.matrix||state.busy)return;
 if(state.mode==='wifi'&&!confirm('El QR exportado contiene los datos de acceso a la red Wi-Fi. ¿Continuar?'))return;
 const mode=state.mode;
 state.busy=true;
 try{
  let data;
  if(format==='svg')data=renderSvg(state.matrix,state.design,state.logoData);
  else if(format==='pdf'){const canvas=document.createElement('canvas');renderCanvas(canvas,state.matrix,state.design,state.logo,1024);data=await renderPdf(canvas);}
  else {const canvas=document.createElement('canvas');renderCanvas(canvas,state.matrix,state.design,state.logo,preview?1024:Number($('exportSize').value));data=canvas.toDataURL('image/png');}
  await shareQr(format,mode,data);
  toast('Exportación preparada. Comprueba el destino seleccionado.');
 }catch{toast('No se pudo compartir el QR. Inténtalo de nuevo.');}
 finally{state.busy=false;}
}
function exportPng(){return exportNative('png');}
function exportSvg(){return exportNative('svg');}
function copyImage(){return exportNative('png',true);}
async function addLogo(event) {
  const version = ++logoRevision, file = event.target.files[0]; event.target.value = '';
  if (!file) return;
  if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 2 * 1024 * 1024) { toast('Elige una imagen PNG o JPG de hasta 2 MB.'); return; }
  const url = URL.createObjectURL(file), image = new Image();
  try {
    image.src = url; await image.decode();
    if (version !== logoRevision) return;
    if (image.width * image.height > 25_000_000) throw new Error('dimensions');
    const buffer = document.createElement('canvas'), scale = Math.min(1, 512 / Math.max(image.width, image.height));
    buffer.width = Math.max(1, Math.round(image.width * scale)); buffer.height = Math.max(1, Math.round(image.height * scale));
    buffer.getContext('2d').drawImage(image, 0, 0, buffer.width, buffer.height);
    let data=buffer.toDataURL('image/png');
    while(data.length>400000 && Math.max(buffer.width,buffer.height)>64){
      const small=document.createElement('canvas');
      small.width=Math.max(1,Math.floor(buffer.width*.7));small.height=Math.max(1,Math.floor(buffer.height*.7));
      small.getContext('2d').drawImage(buffer,0,0,small.width,small.height);
      buffer.width=small.width;buffer.height=small.height;buffer.getContext('2d').drawImage(small,0,0);
      data=buffer.toDataURL('image/png');
    }
    const raster=new Image();raster.src=data;await raster.decode();
    if (version !== logoRevision) return;
    state.logo=raster;state.logoData=data;state.logoInfo={data,name:file.name.slice(0,120)};syncLogo();refresh(); toast('Logo añadido. Prueba la lectura de tu QR.');
  } catch { toast('No se pudo abrir esa imagen. Prueba otra más pequeña.'); }
  finally { URL.revokeObjectURL(url); }
}
function syncLogo(){
  $('logoOptions').hidden=!state.logo;
  if(state.logo&&state.logoInfo){
    $('logoThumb').src=state.logoData;
    $('logoName').textContent=state.logoInfo.name;
    $('logoMeta').textContent=state.logo.width+' × '+state.logo.height+' px · '+Math.round((state.logoData.length-22)*.75/1024)+' KB (PNG local)';
  }else{$('logoThumb').removeAttribute('src');$('logoName').textContent='';$('logoMeta').textContent='';}
}
function removeLogo(){++logoRevision;state.logo=null;state.logoData=null;state.logoInfo=null;syncLogo();refresh();}
async function restoreLogo(info){
  const revision=++logoRevision, clean=cleanLogo(info);
  if(!clean)return false;
  try{const image=new Image();image.src=clean.data;await image.decode();
    if(revision!==logoRevision||image.width>512||image.height>512||!image.width||!image.height)return false;
    state.logo=image;state.logoData=clean.data;state.logoInfo=clean;syncLogo();refresh();return true;
  }catch{return false;}
}
function updateHistoryCount() { $('historyCount').textContent = String(state.history.length); }
function saveHistory() {
  if (!state.matrix) return;
  try {
    const entry = newHistoryEntry(state.mode, state.content, state.design, state.logoInfo);
    const next = [entry, ...state.history.filter(item => item.content !== entry.content || item.mode !== entry.mode)].slice(0, 30);
    const serialized=JSON.stringify(next);
    if(serialized.length>3500000){toast('El historial no tiene espacio para este logo. Elimina alguna entrada y vuelve a intentarlo.');return;}
    if(writeStorage(HISTORY_KEY,serialized)){state.history=next;updateHistoryCount();toast('Guardado en el historial de esta aplicación.');}
  } catch (e) { toast(e.message); }
}
function renderHistory() {
  const list = $('historyList'); list.replaceChildren();
  $('clearHistory').disabled = state.history.length === 0;
  if (!state.history.length) { const p = document.createElement('p'); p.className = 'history-empty'; p.textContent = 'Aún no has guardado ningún QR.'; list.append(p); return; }
  for (const item of state.history) {
    const row = document.createElement('div'); row.className = 'history-item';
    const text = document.createElement('div'); text.className = 'history-text';
    const title = document.createElement('strong'); title.textContent = item.content;
    const date = document.createElement('small'); date.textContent = `${item.mode === 'link' ? 'Enlace' : 'Texto'} · ${new Date(item.createdAt).toLocaleDateString('es')}`;
    text.append(title, date);
    const use = document.createElement('button'); use.className = 'button secondary'; use.textContent = 'Usar'; use.setAttribute('aria-label', `Usar QR ${item.content.slice(0, 70)}`);
    use.addEventListener('click', async () => {
      state.design = cleanDesign(item.design); removeLogo(); syncDesign();
      $(item.mode === 'link' ? 'linkInput' : 'textInput').value = item.content;
      switchMode(item.mode);$('historyDialog').close();const restored=await restoreLogo(item.logo);toast(restored?'Contenido, colores y logo restaurados.':item.logo?'Contenido restaurado; no se pudo recuperar el logo.':'Contenido y colores restaurados.');
    });
    const remove = document.createElement('button'); remove.className = 'text-button danger'; remove.textContent = 'Borrar'; remove.setAttribute('aria-label', `Borrar QR ${item.content.slice(0, 70)}`);
    remove.addEventListener('click', () => {
      const next = state.history.filter(candidate => candidate.id !== item.id);
      if (writeStorage(HISTORY_KEY, JSON.stringify(next))) { state.history = next; updateHistoryCount(); renderHistory(); }
    });
    row.append(text, use, remove); list.append(row);
  }
}

for (const [index, preset] of PRESETS.entries()) {
  const button = document.createElement('button'); button.type = 'button'; button.className = 'preset'; button.setAttribute('aria-pressed', String(index === 0));
  const dot = document.createElement('span'); dot.className = 'preset-dot'; dot.style.background = `linear-gradient(135deg,${preset.background},${preset.background2})`;
  const label = document.createElement('span'); label.textContent = preset.name; button.append(dot, label);
  button.addEventListener('click', () => { Object.assign(state.design, preset, {direction:'diagonal',backgroundDirection:'diagonal'}); syncDesign(); refresh(); });
  $('presets').append(button);
}
for (const mode of ['link', 'wifi', 'text']) $('tab-' + mode).addEventListener('click', () => switchMode(mode));
document.querySelector('.tabs').addEventListener('keydown', event => {
  const modes = ['link', 'wifi', 'text'], current = modes.indexOf(state.mode);
  let next;
  if (event.key === 'ArrowRight') next = (current + 1) % 3;
  if (event.key === 'ArrowLeft') next = (current + 2) % 3;
  if (event.key === 'Home') next = 0;
  if (event.key === 'End') next = 2;
  if (next !== undefined) { event.preventDefault(); switchMode(modes[next]); $('tab-' + modes[next]).focus(); }
});
['linkInput', 'textInput', 'ssid', 'password'].forEach(id => $(id).addEventListener('input', delayedRefresh));
$('security').addEventListener('change', () => { $('password').disabled = $('security').value === 'nopass'; refresh(); });
$('hiddenNetwork').addEventListener('change', refresh);
$('passwordToggle').addEventListener('click', () => {
  const show = $('password').type === 'password'; $('password').type = show ? 'text' : 'password';
  $('passwordToggle').textContent = show ? 'Ocultar' : 'Ver'; $('passwordToggle').setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña'); $('passwordToggle').setAttribute('aria-pressed', String(show));
});
['color1', 'color2', 'background', 'background2'].forEach(id => $(id).addEventListener('input', () => { state.design[id] = $(id).value; syncDesign(); refresh(); }));
$('direction').addEventListener('change', () => { state.design.direction = $('direction').value; refresh(); });
$('backgroundDirection').addEventListener('change', () => { state.design.backgroundDirection = $('backgroundDirection').value; refresh(); });
$('resetDesign').addEventListener('click', () => { state.design = { ...DEFAULT_DESIGN }; removeLogo(); syncDesign(); refresh(); });
$('logoInput').addEventListener('change', addLogo);
$('removeLogo').addEventListener('click', removeLogo);
$('logoBackground').addEventListener('change',()=>{state.design.logoBackground=$('logoBackground').checked;refresh();});
$('logoScale').addEventListener('input', () => { state.design.logoScale = Number($('logoScale').value) / 100; syncDesign(); refresh(); });
$('downloadPng').addEventListener('click', exportPng); $('downloadSvg').addEventListener('click', exportSvg); $('downloadPdf').addEventListener('click',()=>exportNative('pdf')); $('copyImage').addEventListener('click', copyImage);
$('saveHistory').addEventListener('click', saveHistory);
$('historyOpen').addEventListener('click', () => { renderHistory(); $('historyDialog').showModal(); });
['historyClose', 'historyDone'].forEach(id => $(id).addEventListener('click', () => $('historyDialog').close()));
$('historyDialog').addEventListener('click', event => {
  if (event.target !== $('historyDialog')) return;
  const bounds = $('historyDialog').getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) $('historyDialog').close();
});
$('clearHistory').addEventListener('click', () => {
  if (!confirm('¿Borrar todos los QR guardados en esta aplicación?')) return;
  if (writeStorage(HISTORY_KEY, '[]')) { state.history = []; updateHistoryCount(); renderHistory(); }
});
$('themeToggle').addEventListener('click', () => { const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; setTheme(next); writeStorage(THEME_KEY, next); });
for (const id of ['donate', 'topDonate']) {
  if (config.donationUrl) $(id).href = config.donationUrl; else $(id).hidden = true;
}
$('authorLink').href = config.authorUrl;
for (const id of ['topPortfolio', 'portfolioLink']) {
  if (config.portfolioUrl) $(id).href = config.portfolioUrl; else $(id).hidden = true;
}
const designPanel=$('designDialog');
function toggleDesign(open){designPanel.hidden=!open;for(const id of ['designOpen','designQuick'])$(id).setAttribute('aria-expanded',String(open));if(open&&window.matchMedia('(max-width:760px)').matches)document.querySelector('.classic-workspace').scrollIntoView({block:'start'});}
for(const id of ['designOpen','designQuick'])$(id).addEventListener('click',()=>toggleDesign(designPanel.hidden));
document.querySelectorAll('[data-design-close]').forEach(button=>button.addEventListener('click',()=>toggleDesign(false)));
$('exportOpen').addEventListener('click',()=>$('exportDialog').showModal());
$('supportOpen').addEventListener('click',()=>$('supportDialog').showModal());
document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>$(button.dataset.close).close()));
installLinks(config);
state.history = readHistory(readStorage(HISTORY_KEY)); updateHistoryCount();
setTheme(readStorage(THEME_KEY) === 'dark' ? 'dark' : 'light'); syncDesign(); refresh();
