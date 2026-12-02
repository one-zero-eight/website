import { describe, expect, it } from "vitest";
import { COMMENT_MARKER, renderComment, type CommentLinks } from "./comment.ts";
import type { Manifest, ManifestGroup } from "./compare.ts";

function group(index: number): ManifestGroup {
  return {
    page: `/page-${index}`,
    route: `/page-${index}`,
    url: `/page-${index}`,
    persona: "student",
    state: null,
    caseId: `page-${index}__student`,
    items: ["desktop-light-en", "mobile-dark-ru"].map((variant) => ({
      variant,
      status: "changed" as const,
      diffRatio: 0.01,
      files: {
        before: `images/page-${index}__student/${variant}/before.png`,
        after: `images/page-${index}__student/${variant}/after.png`,
        diff: `images/page-${index}__student/${variant}/diff.png`,
        preview: `images/page-${index}__student/${variant}/preview.webp`,
      },
    })),
  };
}

function manifest(groups: ManifestGroup[]): Manifest {
  return {
    kind: "pr",
    base: { sha: "a".repeat(40), label: "merge base with main" },
    head: { sha: "b".repeat(40) },
    counts: {
      changed: groups.length * 2,
      added: 0,
      removed: 0,
      unchanged: 100,
    },
    groups,
    problems: { head: [], base: [] },
  };
}

const links: CommentLinks = {
  imageBaseUrl:
    "https://raw.githubusercontent.com/owner/storage/screenshots/runs/x/pr",
  reportUrl: "https://owner.github.io/storage/runs/x/pr/",
  artifactUrl: "https://github.com/owner/repo/actions/runs/1/artifacts/2",
  runUrl: "https://github.com/owner/repo/actions/runs/1",
  repositoryUrl: "https://github.com/owner/repo",
};

describe("renderComment", () => {
  it("shows the preview of the first variant and links the others to the report", () => {
    const markdown = renderComment(manifest([group(1)]), links);
    expect(markdown.startsWith(COMMENT_MARKER)).toBe(true);
    expect(markdown).toContain("2 changed · 0 new · 0 removed · 100 unchanged");
    expect(markdown).toContain(
      `<img src="${links.imageBaseUrl}/images/page-1__student/desktop-light-en/preview.webp"`,
    );
    expect(markdown).toContain(
      `[mobile · dark · RU](${links.reportUrl}#page-1__student--mobile-dark-ru)`,
    );
  });

  it("links the zip of the results when the report is not published", () => {
    const markdown = renderComment(manifest([group(1)]), {
      ...links,
      reportUrl: null,
    });
    expect(markdown).toContain(
      `[📦 Results with the full report (zip)](${links.artifactUrl})`,
    );
    expect(markdown).not.toContain("Full report with a slider");
    expect(markdown).toContain(
      `[mobile · dark · RU](${links.imageBaseUrl}/images/page-1__student/mobile-dark-ru/after.png)`,
    );
  });

  it("works without images", () => {
    const markdown = renderComment(manifest([group(1)]), {
      ...links,
      imageBaseUrl: null,
      reportUrl: null,
    });
    expect(markdown).not.toContain("<img");
    expect(markdown).toContain("mobile · dark · RU");
  });

  it("says when there are no changes", () => {
    const markdown = renderComment(
      {
        ...manifest([]),
        counts: { changed: 0, added: 0, removed: 0, unchanged: 10 },
      },
      links,
    );
    expect(markdown).toContain("No visual changes (10 screenshots)");
  });

  it("stays within the GitHub comment size limit", () => {
    const groups = Array.from({ length: 600 }, (_, index) => group(index));
    const markdown = renderComment(manifest(groups), links);
    expect(markdown.length).toBeLessThan(65_536);
    expect(markdown).toMatch(/and \d+ more pages/);
  });
});
