// Copy the existing static assets into Next's public/ before build.
// Source of truth stays at repo root. Do not edit data/ or js/strategy.js.
import { cpSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const web = dirname(fileURLToPath(import.meta.url));
const root = join(web, "..");
const pub = join(web, "public");

function copy(from, to) {
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to, { recursive: true });
}

rmSync(pub, { recursive: true, force: true });
mkdirSync(pub, { recursive: true });

for (const name of ["favicon.svg", "favicon.ico", "apple-touch-icon.png", "site.webmanifest"]) {
  const from = join(root, name);
  if (existsSync(from)) copy(from, join(pub, name));
}
for (const name of ["css", "img", "icons"]) {
  copy(join(root, name), join(pub, name));
}
mkdirSync(join(pub, "js"), { recursive: true });
for (const name of ["i18n.js", "strategy.js", "data.js"]) {
  copy(join(root, "js", name), join(pub, "js", name));
}
// Face CSS lives in web/face so repo-root css stays the current Pages site.
copy(join(web, "face", "css", "app.css"), join(pub, "css", "app.css"));
mkdirSync(join(pub, "data"), { recursive: true });
cpSync(join(root, "data"), join(pub, "data"), {
  recursive: true,
  filter: (src) => !src.includes("/data/raw") && !src.endsWith("2026-11-10T223152p0800.json"),
});
console.log("copied root assets into web/public");
