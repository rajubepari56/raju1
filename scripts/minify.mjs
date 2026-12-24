// Post-build step (runs after `jekyll build`): minifies every CSS and JS file in _site/assets.
import { transform } from "esbuild";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, extname } from "node:path";

let saved = 0;
for (const f of await readdir("_site/assets", { recursive: true })) {
  const ext = extname(f), p = join("_site/assets", f);
  if (ext !== ".css" && ext !== ".js") continue;
  const src = await readFile(p, "utf8");
  const out = await transform(src, { loader: ext.slice(1), minify: true, legalComments: "none", target: "es2019" });
  saved += src.length - out.code.length;
  await writeFile(p, out.code);
}
console.log(`minified assets (saved ${(saved / 1024).toFixed(1)} KB)`);
