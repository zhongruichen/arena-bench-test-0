import {readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const root = new URL('../', import.meta.url);
export const scripts = ['engine','creatures','armor','wilds','details','foreground','resources','hunt','audio','flight','gpu','raster','render','interface','main'];
export const styles = ['style','panels'];
const load = path => readFile(new URL(path,root),'utf8');
export async function build(check=false) {
  const template = await load('src/page.html');
  const css = (await Promise.all(styles.map(n=>load(`src/${n}.css`)))).join('\n');
  const js = (await Promise.all(scripts.map(n=>load(`src/${n}.js`)))).join('\n');
  const standalone = template.replace('/*STYLE*/',()=>css).replace('/*SCRIPT*/',()=>`\n(()=>{\n${js}\n})();\n`);
  const modular = template.replace('<style>/*STYLE*/</style>',styles.map(n=>`<link rel="stylesheet" href="src/${n}.css">`).join('\n')).replace("<script>'use strict';/*SCRIPT*/</script>",scripts.map(n=>`<script src="src/${n}.js"></script>`).join('\n'));
  for(const [file,content] of [['index.html',standalone],['play.html',modular]]) {
    if(check){if(await load(file)!==content)throw Error(`${file} is stale. Run npm run build.`);}
    else await writeFile(new URL(file,root),content);
  }
  return Buffer.byteLength(standalone);
}
if(process.argv[1]===fileURLToPath(import.meta.url)) console.log(`Wyrmfall: ${await build(process.argv.includes('--check'))} bytes, standalone + modular entries ready.`);
