// Assemble Theory Space from src/ into a folder of static files.
//
//   node tools/build.mjs [src] [out]        (defaults: src public)
//
// Writes index.html, app.css, fonts.css, katex.min.js, auto-render.min.js, sims.js, app.js,
// lessons.html, data.json, studies.html and licenses.txt. Needs nothing but Node: KaTeX is read
// from vendor/katex, the fonts from src/fonts, and everything else is concatenation.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = resolve(process.argv[2] || join(ROOT, "src"));
const out = resolve(process.argv[3] || join(ROOT, "public"));
const KATEX = join(ROOT, "vendor", "katex");
const rd = (p) => readFileSync(p, "utf8");
const b64 = (p) => readFileSync(p).toString("base64");
// String.replace would read "$&" and the like in what it puts in; these files hold plenty of "$"
const put = (text, mark, what) => {
  if (!text.includes(mark)) throw new Error(`the mark ${JSON.stringify(mark)} is missing`);
  return text.split(mark).join(what);
};
mkdirSync(out, { recursive: true });

// ---------------- colour: one palette per surface ----------------
const { paper: PAPER, board: BOARD } = JSON.parse(rd(join(src, "tokens.json")));
const block = (d, indent = "  ") => Object.entries(d).map(([k, v]) => `${indent}--${k}: ${v};\n`).join("");
const TOKENS =
  "/* Theory Space. Two surfaces: paper (a typeset monograph) and blackboard (slate and chalk).\n" +
  "   Type: Latin Modern throughout, the face of the equations; display, text and small optical cuts.\n" +
  "   Layout: a left-aligned book page; figures break out to the full width; no cards. */\n" +
  ":root {\n  color-scheme: light;\n" + block(PAPER) + "}\n" +
  "@media (prefers-color-scheme: dark) {\n  :root:not([data-theme=\"light\"]):not([data-surface=\"paper\"]) {\n    color-scheme: dark;\n" + block(BOARD, "    ") + "  }\n}\n" +
  ":root[data-theme=\"dark\"]:not([data-surface=\"paper\"]) {\n  color-scheme: dark;\n" + block(BOARD) + "}\n" +
  ":root[data-surface=\"board\"] {\n  color-scheme: dark;\n" + block(BOARD) + "}\n";

// ---------------- fonts ----------------
let cssFonts = "/* TS Roman, TS Small, TS Display, TS Caps, TS Mono: modified, renamed subsets of Latin Modern (GUST Font License). KaTeX fonts and layout rules: unmodified (SIL OFL 1.1, MIT). Notices and the list of changes: licenses.txt. */\n";
for (const f of JSON.parse(rd(join(src, "fonts", "faces.json")))) {
  cssFonts += `@font-face{font-family:"${f.family}";font-weight:${f.weight};font-style:${f.style};font-display:block;` +
    `src:url(data:font/woff2;base64,${b64(join(src, "fonts", f.file))}) format("woff2")}\n`;
}
cssFonts += "/* KaTeX fonts (MIT / SIL OFL), the faces these pages use. */\n";
for (const f of JSON.parse(rd(join(KATEX, "faces.json")))) {
  cssFonts += `@font-face{font-family:${f.family};font-style:${f.style};font-weight:${f.weight};font-display:block;` +
    `src:url(data:font/woff2;base64,${b64(join(KATEX, "fonts", f.file))}) format("woff2")}\n`;
}
cssFonts += "/* KaTeX layout rules */\n" + rd(join(KATEX, "katex.min.css")).replace(/@font-face\{[^}]*\}/g, "") + "\n";

// ---------------- scripts ----------------
const sims = readdirSync(join(src, "sims")).filter((f) => f.endsWith(".js")).sort();
const simsJs = [rd(join(src, "js", "kit.js")), rd(join(src, "js", "glyphs.js")), ...sims.map((f) => rd(join(src, "sims", f)))].join("\n");
let appJs = rd(join(src, "js", "app.js"));
// the home chart and the drawing of Context Space are written in files of their own and take their place inside the app's one scope
appJs = put(appJs, "  /*@space*/\n", rd(join(src, "js", "space.js")));
appJs = put(appJs, "  /*@studies*/\n", rd(join(src, "js", "studies.js")));

// ---------------- content ----------------
const dataJson = rd(join(src, "data.json"));          // written compact by tools/make_data.py; served as it is
let lessons = "";
for (const n of JSON.parse(dataJson).nodes) {
  const p = join(src, "lessons", n.id + ".html");
  if (existsSync(p)) lessons += `<template id="node-${n.id}">\n${rd(p)}</template>\n`;
}

// ---------------- page ----------------
let html = put(rd(join(src, "index.html")), "/*@tokens*/", TOKENS);
html = put(html, "<!--@head-->", '<link rel="stylesheet" href="fonts.css">\n<link rel="stylesheet" href="app.css">');
html = put(html, "<!--@body-->", '<script src="katex.min.js"></script>\n<script src="auto-render.min.js"></script>\n<script src="sims.js"></script>\n<script src="app.js"></script>');
html = put(html, "<!--@notices-->", "");

const files = {
  "licenses.txt": rd(join(src, "licenses.txt")),
  "index.html": html,
  "fonts.css": cssFonts,
  "app.css": rd(join(src, "css", "app.css")),
  "katex.min.js": rd(join(KATEX, "katex.min.js")),
  "auto-render.min.js": rd(join(KATEX, "contrib", "auto-render.min.js")),
  "sims.js": simsJs,
  "app.js": appJs,
  "lessons.html": '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>Theory Space: lessons</title></head><body>\n' + lessons + "</body></html>\n",
  "data.json": dataJson,
  "studies.html": rd(join(src, "studies.html")),
};
for (const [name, text] of Object.entries(files)) writeFileSync(join(out, name), text, "utf8");
for (const name of Object.keys(files).sort()) console.log(`${(statSync(join(out, name)).size / 1024).toFixed(1).padStart(9)} KB  ${name}`);
