// node v4-proto/bundle.mjs [输出文件]。只打入本篇实际使用的美术、音频和脚本。
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=dirname(fileURLToPath(import.meta.url));
const read=file=>readFile(join(root,file),'utf8');
const output=process.argv[2]?resolve(process.argv[2]):join(root,'../preview/after-school.html');
const code=await read('yard-art.js');
const files=code.match(/const names=\[([^\]]+)\]/)[1].match(/[a-z0-9]+/g).map(n=>n+'.webp');
files.push('cards.mp3','power.mp3');
const data={};
for(const file of files){
  const path=['back.webp','hands.webp','cards.mp3','power.mp3'].includes(file)?'../web/assets/':'yard/';
  const mime=file.endsWith('mp3')?'audio/mpeg':'image/webp';
  data[file]='data:'+mime+';base64,'+(await readFile(join(root,path,file))).toString('base64');
}
let html=await read('after-school.html');
const css=await read('yard.css');
html=html.replace('<link rel="stylesheet" href="yard.css">',()=>'<style>'+css+'</style>');
const sourceTags=[...html.matchAll(/^[ \t]*<script src="([a-z0-9-]+\.js)"><\/script>\r?\n/gm)];
if(sourceTags.length!==6)throw Error('Unexpected script order');
let bundle='window.YardData='+JSON.stringify(data)+';\n';
for(const [tag,name] of sourceTags){
  const text=await read(name);
  if(/<\/script/i.test(text))throw Error('Unsafe terminator '+name);
  bundle+=text+'\n';html=html.replace(tag,'');
}
if(/<script src|<link rel="stylesheet"/i.test(html))throw Error('Offline page contains external script');
html=html.replace('</body>',()=>'<script>'+bundle+'</script>\n</body>');
await mkdir(dirname(output),{recursive:true});
await writeFile(output,html);
console.log(output,Object.keys(data).length+' assets',Buffer.byteLength(html)+' bytes');
