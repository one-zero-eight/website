import { writeFileSync } from "node:fs";
import path from "node:path";
import type { Manifest } from "./compare.ts";

/**
 * A static page to review the differences: every changed screenshot side by
 * side, with a slider, the highlighted difference or one version only.
 * Works offline: the images are next to it.
 */
export function writeReport(outDir: string, manifest: Manifest) {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Visual diff ${manifest.base.sha.slice(0, 7)} → ${manifest.head.sha.slice(0, 7)}</title>
<style>
  :root { color-scheme: light dark; font-family: system-ui, sans-serif; }
  body { margin: 0; padding: 24px; max-width: 1800px; margin-inline: auto; }
  h1 { font-size: 22px; margin: 0 0 8px; }
  .muted { opacity: .7; }
  .problems { border: 1px solid #f5a524; border-radius: 8px; padding: 8px 16px; margin: 16px 0; }
  .group { border-top: 1px solid #8884; padding: 16px 0; }
  .group h2 { font-size: 18px; margin: 0 0 8px; }
  .item { margin: 12px 0 24px; }
  .item-header { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 8px; }
  .badge { font-size: 12px; padding: 2px 8px; border-radius: 99px; background: #8883; }
  .badge.changed { background: #f5a52455; } .badge.added { background: #17c96455; } .badge.removed { background: #f3126055; }
  .modes button { font: inherit; font-size: 13px; padding: 4px 10px; border-radius: 6px; border: 1px solid #8886; background: none; cursor: pointer; }
  .modes button.active { background: #7c3aed; color: white; border-color: #7c3aed; }
  .view { display: none; } .view.active { display: block; }
  .side-by-side.active { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; align-items: start; }
  img { max-width: 100%; border: 1px solid #8884; display: block; }
  .slider { position: relative; width: fit-content; max-width: 100%; }
  .slider .top { position: absolute; inset: 0; overflow: hidden; clip-path: inset(0 50% 0 0); }
  .slider input { width: 100%; }
  .filters { position: sticky; top: 0; padding: 8px 0; background: Canvas; z-index: 1; display: flex; gap: 8px; flex-wrap: wrap; }
  .filters input { font: inherit; padding: 4px 8px; min-width: 280px; }
</style>
</head>
<body>
<h1>Visual diff</h1>
<p class="muted" id="summary"></p>
<div id="problems"></div>
<div class="filters"><input id="filter" placeholder="Filter by page, persona or variant…"></div>
<div id="groups"></div>
<script>
const manifest = ${JSON.stringify(manifest).replace(/</g, "\\u003c")};
const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  node.append(...children);
  return node;
};
const image = (src) => el("img", { src, loading: "lazy" });
const c = manifest.counts;
document.getElementById("summary").textContent =
  \`\${manifest.base.sha.slice(0, 7)} (\${manifest.base.label}) → \${manifest.head.sha.slice(0, 7)} · \` +
  \`\${c.changed} changed · \${c.added} added · \${c.removed} removed · \${c.unchanged} unchanged\`;

const problems = [...manifest.problems.head.map((p) => ["head", p]), ...manifest.problems.base.map((p) => ["base", p])];
if (problems.length > 0) {
  const list = el("ul");
  for (const [side, p] of problems) {
    list.append(el("li", {}, \`[\${side}] \${p.page} · \${p.persona} · \${p.variant}: \${p.messages.join("; ")}\`));
  }
  document.getElementById("problems").append(el("div", { class: "problems" }, el("strong", {}, "Problems while taking screenshots"), list));
}

function itemView(item) {
  const views = {};
  const modes = el("div", { class: "modes" });
  const content = el("div");
  const addMode = (name, view) => {
    views[name] = view;
    view.classList.add("view");
    content.append(view);
    const button = el("button", { type: "button" }, name);
    button.addEventListener("click", () => {
      for (const [other, otherView] of Object.entries(views)) otherView.classList.toggle("active", other === name);
      for (const other of modes.children) other.classList.toggle("active", other === button);
    });
    modes.append(button);
  };
  if (item.status === "changed") {
    addMode("Side by side", el("div", { class: "side-by-side" }, image(item.files.before), image(item.files.after)));
    const range = el("input", { type: "range", min: "0", max: "100", value: "50" });
    const top = el("div", { class: "top" }, image(item.files.after));
    range.addEventListener("input", () => { top.style.clipPath = \`inset(0 \${100 - range.value}% 0 0)\`; });
    addMode("Slider", el("div", {}, el("div", { class: "slider" }, image(item.files.before), top), range));
    addMode("Difference", el("div", {}, image(item.files.diff)));
    addMode("Before", el("div", {}, image(item.files.before)));
    addMode("After", el("div", {}, image(item.files.after)));
  } else {
    addMode(item.status === "added" ? "New" : "Removed", el("div", {}, image(item.files.after ?? item.files.before)));
  }
  modes.firstChild.click();
  const ratio = item.status === "changed" ? \` · \${(item.diffRatio * 100).toFixed(2)}% of pixels\` : "";
  return el("div", { class: "item", id: item.anchor },
    el("div", { class: "item-header" },
      el("strong", {}, item.variant),
      el("span", { class: \`badge \${item.status}\` }, item.status + ratio),
      modes),
    content);
}

const container = document.getElementById("groups");
for (const group of manifest.groups) {
  const title = [group.page, group.persona, group.state].filter(Boolean).join(" · ");
  const section = el("section", { class: "group", id: group.caseId, "data-search": \`\${title} \${group.items.map((i) => i.variant).join(" ")}\`.toLowerCase() },
    el("h2", {}, title));
  for (const item of group.items) section.append(itemView({ ...item, anchor: \`\${group.caseId}--\${item.variant}\` }));
  container.append(section);
}
document.getElementById("filter").addEventListener("input", (event) => {
  const words = event.target.value.toLowerCase().split(/\\s+/).filter(Boolean);
  for (const section of container.children) {
    section.hidden = !words.every((word) => section.dataset.search.includes(word));
  }
});
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
</script>
</body>
</html>
`;
  writeFileSync(path.join(outDir, "index.html"), html);
}
