import type { Manifest, ManifestGroup, ManifestItem } from "./compare.ts";

export const COMMENT_MARKER = "<!-- visual-diff -->";

/** Groups shown with a picture; the rest are listed by name. */
const MAX_GROUPS_WITH_IMAGES = 25;
/** GitHub rejects comments longer than 65536 characters. */
const MAX_LENGTH = 60_000;

export type CommentLinks = {
  /** Where the images of the result directory are served from; null — no images. */
  imageBaseUrl: string | null;
  /** The HTML report on GitHub Pages; null — not published. */
  reportUrl: string | null;
  /** The results of the workflow run as a zip (with the report inside). */
  artifactUrl: string | null;
  runUrl: string;
  repositoryUrl: string;
};

export function hasChanges(manifest: Manifest) {
  const { changed, added, removed } = manifest.counts;
  return changed + added + removed > 0;
}

function variantLabel(variant: string) {
  const [viewport, theme, locale] = variant.split("-");
  return `${viewport} · ${theme} · ${locale.toUpperCase()}`;
}

function groupTitle(group: ManifestGroup) {
  return [
    `<b>${escapeHtml(group.page)}</b>`,
    escapeHtml(group.persona),
    group.state && escapeHtml(group.state),
  ]
    .filter(Boolean)
    .join(" · ");
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function itemLink(
  group: ManifestGroup,
  item: ManifestItem,
  links: CommentLinks,
) {
  if (links.reportUrl)
    return `${links.reportUrl}#${group.caseId}--${item.variant}`;
  if (links.imageBaseUrl)
    return `${links.imageBaseUrl}/${item.files.after ?? item.files.before}`;
  return null;
}

function statusSummary(group: ManifestGroup) {
  const count = (status: ManifestItem["status"]) =>
    group.items.filter((item) => item.status === status).length;
  return [
    count("changed") > 0 && `${count("changed")} changed`,
    count("added") > 0 && `${count("added")} new`,
    count("removed") > 0 && `${count("removed")} removed`,
  ]
    .filter(Boolean)
    .join(", ");
}

function renderGroup(
  group: ManifestGroup,
  links: CommentLinks,
  withImage: boolean,
  open: boolean,
) {
  const [main, ...others] = group.items;
  const lines = [
    `<details${open ? " open" : ""}><summary>${groupTitle(group)} — ${statusSummary(group)}</summary>`,
    "",
  ];
  if (withImage && links.imageBaseUrl) {
    const caption =
      main.status === "changed"
        ? "before ← → after"
        : main.status === "added"
          ? "new screenshot"
          : "removed screenshot";
    const image = `<img src="${links.imageBaseUrl}/${main.files.preview}" alt="${escapeHtml(group.page)}: ${caption}">`;
    const link = itemLink(group, main, links);
    lines.push(
      `<p><b>${variantLabel(main.variant)}</b> <sub>${caption}</sub></p>`,
      "",
    );
    lines.push(link ? `<a href="${link}">${image}</a>` : image, "");
  } else {
    lines.push(`<p><b>${variantLabel(main.variant)}</b></p>`, "");
  }
  if (others.length > 0) {
    const list = others.map((item) => {
      const link = itemLink(group, item, links);
      return link
        ? `[${variantLabel(item.variant)}](${link})`
        : variantLabel(item.variant);
    });
    lines.push(`Also: ${list.join(", ")}`, "");
  }
  lines.push("</details>", "");
  return lines.join("\n");
}

/** Markdown of a commit or pull request comment with the visual differences. */
export function renderComment(manifest: Manifest, links: CommentLinks) {
  const { changed, added, removed, unchanged } = manifest.counts;
  const short = (sha: string) =>
    `[\`${sha.slice(0, 7)}\`](${links.repositoryUrl}/commit/${sha})`;
  const header = [
    COMMENT_MARKER,
    hasChanges(manifest)
      ? `### 📸 Visual changes: ${changed} changed · ${added} new · ${removed} removed · ${unchanged} unchanged`
      : `### 📸 No visual changes (${unchanged} screenshots)`,
    "",
    [
      `${short(manifest.base.sha)} (${manifest.base.label}) → ${short(manifest.head.sha)}`,
      links.reportUrl
        ? `[🔍 Full report with a slider and the difference](${links.reportUrl})`
        : links.artifactUrl &&
          `[📦 Results with the full report (zip)](${links.artifactUrl})`,
      `[Workflow run](${links.runUrl})`,
    ]
      .filter(Boolean)
      .join(" · "),
    "",
  ];

  if (manifest.problems.head.length > 0) {
    header.push(
      "> [!WARNING]",
      `> ${manifest.problems.head.length} screenshots of this version were taken with problems (requests without mocks, page errors, pages that did not settle). See the workflow run.`,
      "",
    );
  }

  const body: string[] = [];
  manifest.groups.forEach((group, index) => {
    body.push(
      renderGroup(group, links, index < MAX_GROUPS_WITH_IMAGES, index < 3),
    );
  });

  let markdown = [...header, ...body].join("\n");
  if (markdown.length > MAX_LENGTH) {
    const kept: string[] = [];
    let length = header.join("\n").length;
    for (const part of body) {
      if (length + part.length > MAX_LENGTH - 500) break;
      kept.push(part);
      length += part.length;
    }
    const hidden = manifest.groups.length - kept.length;
    markdown = [
      ...header,
      ...kept,
      `…and ${hidden} more pages, see the full report.`,
    ].join("\n");
  }
  return markdown;
}
