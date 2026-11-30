// Turns the demo photos (public/demo/*.jpg) into the same two WebP sizes the app makes
// when someone uploads a photo, so the public demo can show them straight from /demo/.
import { readdir } from "node:fs/promises";
import sharp from "sharp";

const dir = new URL("../public/demo/", import.meta.url);
for (const file of await readdir(dir)) {
  if (!file.endsWith(".jpg")) continue;
  const base = file.slice(0, -4);
  const src = new URL(file, dir).pathname.replace(/^\/(\w:)/, "$1");
  const out = (name) => new URL(name, dir).pathname.replace(/^\/(\w:)/, "$1");
  await sharp(src)
    .rotate()
    .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(out(`${base}.webp`));
  await sharp(src)
    .rotate()
    .resize(800, 800, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 78 })
    .toFile(out(`${base}_t.webp`));
}
