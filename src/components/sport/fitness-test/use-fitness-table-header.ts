import { useLayoutEffect, useRef } from "react";

export function useFitnessTableHeader(rowCount: number) {
  const tableRef = useRef<HTMLTableElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickyHeaderRef = useRef<HTMLDivElement>(null);
  const headerRowRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const table = tableRef.current;
    const header = table?.tHead;
    const scrollArea = scrollRef.current;
    const stickyHeader = stickyHeaderRef.current;
    const headerRow = headerRowRef.current;
    if (!table || !header || !scrollArea || !stickyHeader || !headerRow) return;

    // Vertical sticking is native CSS, outside the horizontal scroll container.
    // JS only shares column sizes and the horizontal scroll position.
    const handleHorizontalScroll = () => {
      stickyHeader.scrollLeft = scrollArea.scrollLeft;
    };
    const updateColumnSizes = () => {
      stickyHeader.style.setProperty(
        "--fitness-header-height",
        `${header.getBoundingClientRect().height}px`,
      );
      headerRow.style.width = `${table.getBoundingClientRect().width}px`;
      Array.from(header.rows[0].cells).forEach((cell, index) => {
        const heading = headerRow.children[index];
        if (heading instanceof HTMLElement) {
          heading.style.width = `${cell.getBoundingClientRect().width}px`;
        }
      });
      handleHorizontalScroll();
    };

    const observer = new ResizeObserver(updateColumnSizes);
    observer.observe(table);
    observer.observe(header);
    for (const cell of header.rows[0].cells) observer.observe(cell);
    scrollArea.addEventListener("scroll", handleHorizontalScroll, {
      passive: true,
    });
    updateColumnSizes();
    return () => {
      observer.disconnect();
      scrollArea.removeEventListener("scroll", handleHorizontalScroll);
    };
  }, [rowCount]);

  return { tableRef, scrollRef, stickyHeaderRef, headerRowRef };
}
