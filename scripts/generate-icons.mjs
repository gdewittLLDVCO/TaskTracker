// Renders the PWA/home-screen PNG icons from public/brand/mark.svg.
// Run: node scripts/generate-icons.mjs  (re-run after editing the mark)
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const svg = await readFile(path.join(root, "public", "brand", "mark.svg"), "utf8");
// Full-bleed variant: maskable + apple icons must fill the canvas (the OS applies its own mask).
const fullBleed = svg.replace('rx="110"', 'rx="0"');

const outDir = path.join(root, "public", "icons");
await mkdir(outDir, { recursive: true });

const jobs = [
  { src: svg, size: 192, file: "icon-192.png" },
  { src: svg, size: 512, file: "icon-512.png" },
  { src: fullBleed, size: 512, file: "icon-512-maskable.png" },
];
for (const { src, size, file } of jobs) {
  await sharp(Buffer.from(src)).resize(size, size).png().toFile(path.join(outDir, file));
}

// apple-icon.png must be opaque (iOS composites transparency onto black).
const apple = await sharp(Buffer.from(fullBleed))
  .resize(180, 180)
  .flatten({ background: "#2A3D4A" })
  .png()
  .toBuffer();
await writeFile(path.join(root, "src", "app", "apple-icon.png"), apple);

console.log("Icons written to public/icons/ and src/app/apple-icon.png");
