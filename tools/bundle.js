import path from "node:path";
import { buildSync } from "esbuild";

// Inline the same browser code in both editions so a saved report can run over file://.
const { outputFiles } = buildSync({
  absWorkingDir: path.resolve(import.meta.dirname, ".."),
  entryPoints: {
    app: "src/js/app.js",
    visit: "src/js/visit.js",
    metrika: "src/js/metrika.js",
    style: "src/css/style.css",
    guide: "src/css/guide.css",
    footer: "src/css/site-footer.css",
  },
  bundle: true,
  format: "iife",
  outdir: "dist",
  write: false,
  charset: "utf8",
  target: "es2022",
  legalComments: "inline",
});

const assets = Object.fromEntries(outputFiles.map((file) => [path.basename(file.path), file.text]));
process.stdout.write(JSON.stringify(assets));
