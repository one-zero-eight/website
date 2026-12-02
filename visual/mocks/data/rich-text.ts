/** A Tiptap document (as stored by the clubs and events APIs). */
export function tiptapDoc({
  heading,
  paragraphs,
  bullets = [],
}: {
  heading?: string;
  paragraphs: string[];
  bullets?: string[];
}) {
  const text = (value: string) => [{ type: "text", text: value }];
  const content: object[] = [];
  if (heading) {
    content.push({
      type: "heading",
      attrs: { level: 2 },
      content: text(heading),
    });
  }
  for (const paragraph of paragraphs) {
    content.push({ type: "paragraph", content: text(paragraph) });
  }
  if (bullets.length > 0) {
    content.push({
      type: "bulletList",
      content: bullets.map((item) => ({
        type: "listItem",
        content: [{ type: "paragraph", content: text(item) }],
      })),
    });
  }
  return JSON.stringify({ type: "doc", content });
}
