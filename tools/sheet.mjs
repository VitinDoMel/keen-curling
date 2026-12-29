// Lays screenshots out the way the judge sees them: the cover within 768 x 480, the rest small below.
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

const [folder = 'screenshots', out = 'tmp/sheet.jpg'] = process.argv.slice(2);
const shots = readdirSync(folder).filter((name) => /\.(jpg|png)$/.test(name)).sort().slice(0, 4);
const small = shots.length - 1;
const cell = Math.floor(768 / small);
const filter = [
  '[0]scale=768:-1[cover]',
  ...shots.slice(1).map((_, i) => `[${i + 1}]scale=${cell}:-2[s${i}]`),
  `${shots.slice(1).map((_, i) => `[s${i}]`).join('')}hstack=${small},scale=768:-2[row]`,
  '[cover][row]vstack',
].join(';');
execFileSync('ffmpeg', ['-v', 'error', '-y', ...shots.flatMap((name) => ['-i', `${folder}/${name}`]), '-filter_complex', filter, '-q:v', '3', out]);
console.log(out, shots.join(' '));
