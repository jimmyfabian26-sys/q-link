import {build} from 'esbuild';
import {readFile,writeFile,cp,mkdir,rm} from 'node:fs/promises';
const config=JSON.parse(await readFile('config.json','utf8'));
if(config.donationUrl!=='')throw Error('Las donaciones están deshabilitadas en esta candidata Android.');
for(const key of ['authorUrl','portfolioUrl'])if(new URL(config[key]).protocol!=='https:')throw Error('Enlace externo inválido');
await rm('dist',{recursive:true,force:true});await mkdir('dist',{recursive:true});
await cp('../web/public','dist',{recursive:true});await cp('index.html','dist/index.html');
await build({entryPoints:['src/app.js'],outdir:'dist/assets',bundle:true,minify:true,format:'esm',target:'es2022',define:{__APP_CONFIG__:JSON.stringify(config)},legalComments:'external'});
await cp('node_modules/qrcode/license','dist/QRCODE-LICENSE.txt');
