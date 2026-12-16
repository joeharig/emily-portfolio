// Static checks for the portfolio page. No dependencies, so CI can run it
// with node alone. Confirms the HTML structure the flipbook needs and that
// local files referenced from the page and stylesheets exist.
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const fail = (message) => errors.push(message);

const read = (rel) => readFileSync(path.join(root, rel), "utf8");
const html = read("index.html");
const css = read("css/flipbook.style.css");
const manifest = JSON.parse(read("site.webmanifest"));
const toml = read("netlify.toml");
const build = read("scripts/build.mjs");

if (!html.startsWith("<!DOCTYPE html>\n")) fail("index.html must start with <!DOCTYPE html>");
if (!/<html\s+lang="en"/.test(html)) fail('index.html is missing lang="en"');
if (!html.includes('<link rel="canonical" href="https://emilyandresen.com/"')) {
  fail("canonical URL must be https://emilyandresen.com/");
}
if (!/name="description"/.test(html) || !html.includes("landscape designer and graphic designer")) {
  fail("meta description is missing");
}
if (!html.includes('property="og:image" content="https://emilyandresen.com/images/og-cover.jpg"')) {
  fail("Open Graph image must point at the portfolio cover");
}
if (!html.includes('href="mailto:emilyand.ders@gmail.com"')) fail("email link is missing or still has a space");
if (html.includes("mailto: ")) fail("mailto link still has a leading space");

for (const id of ["landscape-design-portfolio", "graphic-design-portfolio"]) {
  const button = new RegExp(`<button\\b[^>]*\\bid="${id}"[^>]*>`);
  if (!button.test(html)) fail(`#${id} must be a <button>`);
}
if (/<a\b[^>]*class="portfolio-button"/.test(html)) fail("portfolio controls must not be anchor tags");
if (!html.includes('type="button"')) fail("portfolio buttons need type=\"button\"");

if (/jqueryui|jquery-ui/.test(html)) fail("jQuery UI should not be loaded");
if (/bootstrap\.min\.js|popper\.min\.js/.test(html)) fail("Bootstrap JS should not be loaded");
if (html.includes("css/font-awesome.css")) fail("local Font Awesome stylesheet should not be loaded");
if (!html.includes("use.fontawesome.com/releases/v5.8.1/css/all.css")) {
  fail("Font Awesome CDN stylesheet is missing");
}
if (!html.includes("ajax.googleapis.com/ajax/libs/jquery/1.8.3/jquery.js")) {
  fail("flipbook jQuery include is missing");
}
if (!html.includes('src="js/flipbook.min.js"')) fail("flipbook script is missing");
if (html.includes("pdf.min.js") || html.includes("pdf.worker")) fail("pdf.js should not be referenced");

if (css.includes("grid.jpg")) fail("flipbook stylesheet still requests grid.jpg");
if (css.includes("webfonts/")) fail("flipbook stylesheet still requests webfonts");

if (manifest.name !== "Emily Andresen" || manifest.short_name !== "Emily Andresen") {
  fail("site.webmanifest name and short_name must be Emily Andresen");
}

for (const header of [
  "X-Content-Type-Options",
  "Referrer-Policy",
  "X-Frame-Options",
  "frame-ancestors",
  "application/manifest+json",
]) {
  if (!toml.includes(header)) fail(`netlify.toml is missing ${header}`);
}
if (!build.includes('path.join(out, "favicon.ico")')) {
  fail("build must copy images/favicon.ico to /favicon.ico");
}

for (const rel of [
  "robots.txt",
  "sitemap.xml",
  "mp3/turnPage.mp3",
  "mp3/SOURCE.txt",
  "images/og-cover.jpg",
  "images/favicon.ico",
  "images/safari-pinned-tab.svg",
]) {
  if (!existsSync(path.join(root, rel))) fail(`missing ${rel}`);
}
if (existsSync(path.join(root, "js/pdf.min.js"))) fail("js/pdf.min.js is unused and should be removed");
if (existsSync(path.join(root, "js/pdf.worker.min.js"))) fail("js/pdf.worker.min.js is unused and should be removed");
if (existsSync(path.join(root, "css/font-awesome.css"))) fail("css/font-awesome.css should be removed");

const mp3 = statSync(path.join(root, "mp3/turnPage.mp3")).size;
if (mp3 < 1000 || mp3 > 20000) fail(`mp3/turnPage.mp3 is ${mp3} bytes, expected the short CC0 clip`);
const svg = statSync(path.join(root, "images/safari-pinned-tab.svg")).size;
if (svg > 100_000) fail(`images/safari-pinned-tab.svg is ${svg} bytes; it should be a simple mask icon`);

const sitemap = read("sitemap.xml");
if (!sitemap.includes("https://emilyandresen.com/")) fail("sitemap is missing the canonical URL");
if (!read("robots.txt").includes("Sitemap: https://emilyandresen.com/sitemap.xml")) {
  fail("robots.txt is missing the sitemap URL");
}

function localRefs(text, fromDir) {
  const refs = [];
  const attr = /(?:src|href)\s*=\s*"([^"]+)"/g;
  const urls = /url\(\s*['"]?([^'")]+)['"]?\s*\)/g;
  for (const re of [attr, urls]) {
    for (const match of text.matchAll(re)) refs.push(match[1]);
  }
  for (const ref of refs) {
    if (/^(?:https?:|mailto:|data:|#|\/\/)/.test(ref)) continue;
    const clean = ref.split("#")[0].split("?")[0];
    if (!clean || clean === "js/books.js") continue;
    const rel = clean.startsWith("/")
      ? clean.slice(1)
      : path.normalize(path.join(fromDir, clean));
    if (rel.startsWith("..")) {
      fail(`path escapes the site: ${ref}`);
      continue;
    }
    if (!existsSync(path.join(root, rel))) fail(`missing file for ${ref} (${rel})`);
  }
}
localRefs(html, ".");
localRefs(css, "css");

const voidTags = new Set("area,base,br,col,embed,hr,img,input,link,meta,source,track,wbr".split(","));
const stack = [];
const tags = html.matchAll(/<\/?([a-zA-Z0-9]+)\b[^>]*?>/g);
for (const match of tags) {
  const raw = match[0];
  const name = match[1].toLowerCase();
  if (raw.startsWith("</")) {
    const open = stack.pop();
    if (open !== name) fail(`HTML tag mismatch: closed ${name}, open ${open ?? "nothing"}`);
  } else if (!raw.endsWith("/>") && !voidTags.has(name)) {
    stack.push(name);
  }
}
if (stack.length) fail(`unclosed HTML tags: ${stack.join(", ")}`);

if (errors.length) {
  console.error(errors.map((e) => `- ${e}`).join("\n"));
  process.exit(1);
}
console.log("check ok");
