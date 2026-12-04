import { useCallback, useEffect, useRef } from "react";

/** Saves a fetched blob as a file download; its object URLs are revoked soon after, or on unmount. Does nothing once unmounted. */
export function useSaveBlob(): (blob: Blob, filename: string) => void {
  const active = useRef(false);
  const downloads = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    active.current = true;
    const urls = downloads.current;
    return () => {
      active.current = false;
      urls.forEach((timer, url) => {
        clearTimeout(timer);
        URL.revokeObjectURL(url);
      });
      urls.clear();
    };
  }, []);
  return useCallback((blob: Blob, filename: string) => {
    if (!active.current) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    downloads.current.set(
      url,
      setTimeout(() => {
        URL.revokeObjectURL(url);
        downloads.current.delete(url);
      }, 1000),
    );
  }, []);
}
