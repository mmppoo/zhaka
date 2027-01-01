// Generate a single, offline, file://-safe copy. Save files keep stable card ids, never encoded images.
import { readFileSync,writeFileSync,mkdirSync,readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve,dirname } from 'node:path';
const base=fileURLToPath(new URL('../',import.meta.url));
const output=resolve(base,'../work/release/zhaka.html');
const read=file=>readFileSync(resolve(base,file),'utf8');
const data=file=>'data:image/'+file.split('.').pop()+';base64,'+readFileSync(resolve(base,file)).toString('base64');
const files={};
for (const dir of ['assets/cards','assets/rivals']) for (const path of readdirSync(resolve(base,dir))) {
  if (path.endsWith('.webp')) files[dir+'/'+path]=data(dir+'/'+path);
}
for (const name of ['board','kiosk','hands','back','pack','packlake','packsky','packtime','effects','rivals','relics']) {
  const path='../web/assets/'+name+'.webp';
  files[path]=data(path);
}
for (const name of ['pack-v5-basic','pack-v5-foil','pack-v5-mecha','world-map','aunt-shen','hero-portrait','v5-hero-victory']) {
  const path='assets/'+name+'.webp';
  files[path]=data(path);
}
function mediaForScript(source) {
  // The same asset lookup covers Image().src assignments and the few portraits in DOM templates.
  return source.replace(/\.src = ([^;\n]+);/g,'.src = gameImage($1);')
    .replace(/<img src="\$\{([^}]+)\}"/g,'<img src="${gameImage($1)}"')
    .replace(/<img src="(assets\/[\w-]+\.webp)"/g,'<img src="${gameImage(\'$1\')}"');
}
const code=s=>'<script>'+s.replace(/<\/script/gi,'<\\/script')+'</script>';
const css=read('style.css').replace(/url\('([^']+)'\)/g,(_,path)=>"url('"+data(path)+"')");
const atlas=code('const gameFiles='+JSON.stringify(files)+';function gameImage(path){if(!gameFiles[path])throw Error("Unknown game image: "+path);return gameFiles[path]}');
const html=read('index.html')
  .replace(/^\s*<link rel="preload".*$/gm,'')
  .replace('../web/assets/icon.png',data('android/res/mipmap-xxxhdpi/ic_launcher.png'))
  .replace('src="assets/rivals/r0.webp"','src="'+files['assets/rivals/r0.webp']+'"')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,name)=>code(mediaForScript(read(name))))
  .replace('</head>',()=>atlas+'</head>');
if(/<script src=|<link rel="stylesheet"/.test(html))throw Error('external files remain');
const version=read('VERSION').trim();
if(!html.includes('v'+version+'</title>') || !html.includes("const VERSION = '"+version+"'"))throw Error('version mismatch');
mkdirSync(dirname(output),{recursive:true});writeFileSync(output,html);
console.log(version,Object.keys(files).length,'image resources,',Buffer.byteLength(html),'bytes',output);
