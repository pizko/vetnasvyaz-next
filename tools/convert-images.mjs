// Перенос картинок действующего сайта: assets/img/<name> → public/img/live/<name>.webp (до 1200 px по ширине).
// Запуск: node tools/convert-images.mjs <путь к копии public_html>   (нужен пакет sharp — не входит в зависимости проекта)
import sharp from 'sharp';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
const src = process.argv[2];
const root = resolve(import.meta.dirname, '..');
const out = resolve(root, 'public/img/live');
mkdirSync(out, { recursive: true });
for (const name of readFileSync(resolve(root, 'tools/live-images.txt'), 'utf8').split('\n').filter(Boolean)) {
  const dst = resolve(out, name.replace(/\.(jpe?g|png|webp)$/i, '.webp'));
  if (existsSync(dst)) continue;
  await sharp(resolve(src, 'assets/img', name)).rotate().resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 78 }).toFile(dst);
  console.log('→', dst.split('/public/')[1]);
}
