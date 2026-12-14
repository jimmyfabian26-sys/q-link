import QRCode from 'qrcode';

// Q-Link dual gradients v1
export const DEFAULT_DESIGN=Object.freeze({color1:'#000000',color2:'#000000',background:'#ffffff',background2:'#ffffff',direction:'diagonal',backgroundDirection:'diagonal',logoScale:.16,logoBackground:false});
export const PRESETS=Object.freeze([
{name:'Original',color1:'#000000',color2:'#000000',background:'#ffffff',background2:'#ffffff'},
{name:'Tinta',color1:'#111827',color2:'#111827',background:'#ffffff',background2:'#ffffff'},
{name:'Océano',color1:'#064e63',color2:'#075985',background:'#c5f4ff',background2:'#e1f4ff'},
{name:'Bosque',color1:'#064e3b',color2:'#166534',background:'#c9f5d2',background2:'#ecffda'},
{name:'Cereza',color1:'#701a3d',color2:'#9f1239',background:'#ffe0e8',background2:'#fff1d9'}]);
const isHex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
export function cleanDesign(value = {}) {
 if (!value || typeof value !== "object") value = {};
  return {
    color1: isHex(value.color1) ? value.color1 : DEFAULT_DESIGN.color1,
    color2: isHex(value.color2) ? value.color2 : DEFAULT_DESIGN.color2,
    background: isHex(value.background) ? value.background : DEFAULT_DESIGN.background,
 background2: isHex(value.background2) ? value.background2 : isHex(value.background) ? value.background : DEFAULT_DESIGN.background2,
 backgroundDirection: ['diagonal','horizontal','vertical','radial'].includes(value.backgroundDirection) ? value.backgroundDirection : DEFAULT_DESIGN.backgroundDirection,
    direction: ['diagonal', 'horizontal', 'vertical', 'radial'].includes(value.direction) ? value.direction : 'diagonal',
    logoBackground: value.logoBackground === true,
    logoScale: Math.max(0.10, Math.min(0.20, Number(value.logoScale) || 0.16)),
  };
}
export function normalizeLink(raw) {
  const text = raw.trim();
  if (!text) throw new Error('Escribe el enlace que quieres compartir.');
  if (/\s/.test(text)) throw new Error('El enlace no puede contener espacios.');
  if (/^(javascript|data|file|vbscript|mailto|ftp):/i.test(text)) throw new Error('Utiliza un enlace http o https.');
  let url;
  try { url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`); }
  catch { throw new Error('Revisa el enlace. Por ejemplo: ejemplo.com'); }
  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname.includes('.') || url.username || url.password) throw new Error('Usa una dirección web válida sin credenciales.');
  return url.href;
}
export function wifiContent({ ssid, password, security = 'WPA', hidden = false }) {
  if (!ssid?.trim()) throw new Error('Escribe el nombre de la red.');
  if (new TextEncoder().encode(ssid).length > 32) throw new Error('El nombre de la red admite hasta 32 bytes.');
  if (!['WPA', 'WEP', 'nopass'].includes(security)) throw new Error('Selecciona un tipo de seguridad válido.');
  if (security !== 'nopass' && !password) throw new Error('Escribe la contraseña de la red.');
  const esc = v => String(v).replace(/([\\;,:\"])/g, '\\$1');
  return `WIFI:S:${esc(ssid)};T:${security};P:${security === 'nopass' ? '' : esc(password)};H:${hidden ? 'true' : 'false'};;`;
}
export function createMatrix(content) {
  const code = QRCode.create(content, { errorCorrectionLevel: 'H' });
  return { size: code.modules.size, data: Array.from(code.modules.data, Boolean) };
}
function luminance(hex) {
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
export function analyzeContrast(design) {
 const d=cleanDesign(design);
 const samples=(a,b)=>Array.from({length:33},(_,i)=>luminance('#'+[1,3,5].map(k=>Math.round(parseInt(a.slice(k,k+2),16)*(1-i/32)+parseInt(b.slice(k,k+2),16)*i/32).toString(16).padStart(2,'0')).join('')));
 const ratio=(Math.min(...samples(d.background,d.background2))+.05)/(Math.max(...samples(d.color1,d.color2))+.05);
 return {ratio,level:ratio>=4.5?'good':ratio>=3?'fair':'poor'};
}
export function cleanLogo(value) {
  if (!value || typeof value !== 'object' || typeof value.data !== 'string' || value.data.length > 400000 || !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value.data)) return null;
  return {data:value.data,name:typeof value.name==='string'?value.name.slice(0,120):'Logo.png'};
}
export function readHistory(raw) {
  try {
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(item => item && typeof item.id === 'string' && ['link', 'text'].includes(item.mode) && typeof item.content === 'string' && item.content.length <= 2000 && !/^\s*WIFI:/i.test(item.content)).slice(0, 30).map(item => ({
      id: item.id.slice(0, 80), mode: item.mode, content: item.content,
      createdAt: Number.isFinite(item.createdAt) ? item.createdAt : 0, design: cleanDesign(item.design), logo: cleanLogo(item.logo),
    }));
  } catch { return []; }
}
export function newHistoryEntry(mode, content, design, logo = null) {
  if (!['link', 'text'].includes(mode) || /^\s*WIFI:/i.test(content)) throw new Error('Las credenciales Wi-Fi no se guardan en el historial.');
  if (content.length > 2000) throw new Error('Este contenido es demasiado largo para el historial.');
  return { id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`, mode, content, createdAt: Date.now(), design: cleanDesign(design), logo: cleanLogo(logo) };
}
