// Downloads the CC0 textures and skies from Poly Haven into ./assets
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { execFileSync } from 'child_process';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'assets'); fs.mkdirSync(dir, { recursive: true });
const B = 'https://dl.polyhaven.org/file/ph-assets', list = [];
for (const [n, k] of [['plaster', 'worn_plaster_wall'], ['paving', 'rectangular_paving']]) for (const [o, s] of [['diff', 'diff'], ['nor', 'nor_gl'], ['rough', 'rough']]) list.push([`${n}_${o}.jpg`, `${B}/Textures/jpg/2k/${k}/${k}_${s}_2k.jpg`]);
for (const [n, k] of [['day', 'kloofendal_48d_partly_cloudy_puresky'], ['gold', 'belfast_sunset_puresky'], ['dusk', 'qwantani_dusk_2_puresky']]) list.push([`${n}.hdr`, `${B}/HDRIs/hdr/4k/${k}_4k.hdr`]);
await Promise.all(list.map(async ([f, u]) => { const o = path.join(dir, f); if (fs.existsSync(o)) return; execFileSync('curl', ['-sfL', '-m', '100', '-A', 'Mozilla/5.0', '-o', o, u]); console.log(f, fs.statSync(o).size); }));
// Sign lettering for the lanes (Noto, SIL Open Font License).
for (const [name, fam] of [['telugu', 'Noto+Sans+Telugu:wght@800'], ['urdu', 'Noto+Nastaliq+Urdu:wght@700']]) { const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${fam}`)).text(), url = css.match(/https:\/\/[^)]*\.ttf/)[0]; (await import('fs')).writeFileSync(new URL(`./assets/${name}.ttf`, import.meta.url), Buffer.from(await (await fetch(url)).arrayBuffer())); }
