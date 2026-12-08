import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
const base='android/app/src/main',manifest=base+'/AndroidManifest.xml',gradle='android/app/build.gradle';
let xml=await readFile(manifest,'utf8');
if(!xml.includes('<application'))throw Error('Manifest inesperado');
xml=xml.replace(/<application\b[^>]*>/s,tag=>{for(const [key,value] of Object.entries({allowBackup:'false',icon:'@drawable/qlink_logo',roundIcon:'@drawable/qlink_logo',usesCleartextTraffic:'false'})){const re=new RegExp('android:'+key+'="[^"]*"');tag=re.test(tag)?tag.replace(re,'android:'+key+'="'+value+'"'):tag.replace(/>$/,' android:'+key+'="'+value+'">');}return tag;});
await mkdir(base+'/res/drawable-nodpi',{recursive:true});await copyFile('dist/brand/q-link.png',base+'/res/drawable-nodpi/qlink_logo.png');await writeFile(manifest,xml);
let g=await readFile(gradle,'utf8');if(!/\bversionCode\s+\d+/.test(g)||!/\bversionName\s+"[^"]*"/.test(g))throw Error('Gradle inesperado');
g=g.replace(/\bversionCode\s+\d+/,'versionCode 20000').replace(/\bversionName\s+"[^"]*"/,'versionName "2.0.0"');await writeFile(gradle,g);
