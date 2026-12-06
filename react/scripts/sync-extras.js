import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const project = resolve(here, "../..");
const source = resolve(project, "apps");
const target = resolve(here, "../public/apps");
const audioSource = resolve(project, "assets/audio/hasta-ese-entonces.mp3");
const audioTarget = resolve(here, "../public/audio/hasta-ese-entonces.mp3");

await mkdir(target, { recursive: true });
await mkdir(dirname(audioTarget), { recursive: true });
await cp(audioSource, audioTarget, { force: true });

for (const name of [
  "romantic-extras.css",
  "1-arbol-alexandra",
  "2-regalos-alexandra",
  "3-galaxia-corazon-alexandra",
  "4-universo-3d-alexandra",
  "5-historia-huella-alexandra"
]) {
  await cp(resolve(source, name), resolve(target, name), { recursive: true, force: true });
}

for (const name of [
  "1-arbol-alexandra",
  "2-regalos-alexandra",
  "3-galaxia-corazon-alexandra",
  "4-universo-3d-alexandra",
  "5-historia-huella-alexandra"
]) {
  const page = resolve(target, name, "index.html");
  const html = await readFile(page, "utf8");
  let synchronizedHtml = html
    .replaceAll("../cartas/index.html", "../../cartas.html")
    .replaceAll("../../assets/audio/hasta-ese-entonces.mp3", "../../audio/hasta-ese-entonces.mp3")
    .replace(/<script\b[^>]*src=["'][^"']*packages\/audio\/shared-music\.js["'][^>]*>\s*<\/script>/gi, '<script src="/assets-music.js"></script>')
    .replace(/data-default-track="[^"]*"/g, 'data-default-track="/audio/hasta-ese-entonces.mp3"')
    .replaceAll("../../assets/img/", "/img/");
  const musicScript = '<script src="/assets-music.js"></script>';
  if (!synchronizedHtml.includes(musicScript)) {
    synchronizedHtml = synchronizedHtml.replace(
      /<\/body>/i,
      `  ${musicScript}\n</body>`
    );
  }
  const registrationScript = '<script src="/assets-register-sw.js"></script>';
  if (!synchronizedHtml.includes(registrationScript)) {
    synchronizedHtml = synchronizedHtml.replace(
      /<\/body>/i,
      `  ${registrationScript}\n</body>`
    );
  }
  await writeFile(page, synchronizedHtml, "utf8");
}

console.log("Experiencias románticas sincronizadas para React/Vite.");
