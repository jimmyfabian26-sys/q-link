import {Filesystem,Directory} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';
import {Browser} from '@capacitor/browser';
import {Capacitor} from '@capacitor/core';
export function installLinks(config){
 const allowed=new Set([config.authorUrl,config.portfolioUrl].filter(Boolean).map(s=>new URL(s).href));
 document.addEventListener('click',e=>{const a=e.target.closest?.('a[href]');if(!a||!/^https?:/i.test(a.href))return;e.preventDefault();if(allowed.has(a.href))Browser.open({url:a.href}).catch(()=>alert('No se pudo abrir el enlace.'));});
}
export async function shareQr(format,mode,payload){
 if(!Capacitor.isNativePlatform())throw Error('Abre la aplicación Android.');
 if(!['png','svg','pdf'].includes(format)||!['link','text','wifi'].includes(mode))throw Error('Formato inválido.');
 let data;
 if(format==='png'){if(!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(payload)||payload.length>28000000)throw Error('PNG inválido');data=payload.slice(22);}
 else if(format==='pdf'){if(typeof payload!=='string'||payload.length>18000000||!/^JVBERi0[A-Za-z0-9+/]+={0,2}$/.test(payload))throw Error('PDF inválido');data=payload;}
 else{if(typeof payload!=='string'||payload.length>8000000||!payload.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')||!payload.endsWith('</svg>'))throw Error('SVG inválido');const bytes=new TextEncoder().encode(payload);let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));data=btoa(raw);}
 const dir='qlink-exports';
 try{const listing=await Filesystem.readdir({path:dir,directory:Directory.Cache});for(const item of listing.files)if(item.type==='file'&&/^q-link-(link|text|wifi)-\d+\.(png|svg|pdf)$/.test(item.name)&&item.mtime&&Date.now()-item.mtime>86400000)await Filesystem.deleteFile({path:dir+'/'+item.name,directory:Directory.Cache}).catch(()=>{});}catch{}
 const file=await Filesystem.writeFile({path:dir+'/q-link-'+mode+'-'+Date.now()+'.'+format,data,directory:Directory.Cache,recursive:true});
 await Share.share({title:'Q-Link',files:[file.uri],dialogTitle:'Compartir o guardar QR'});
}
