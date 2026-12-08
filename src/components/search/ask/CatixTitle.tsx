import { CatIcon } from "@/components/icons/CatIcon";
import { useEffect, useRef, useState } from "react";

// How long a click or tap on the cat keeps it meowing
const MEOW_MS = 1500;

// The assistant's name in the page title: plain selectable text; the cat meows for a moment after a click or tap on it
export function CatixTitle() {
  const [isMeowing, setIsMeowing] = useState(false);
  const timer = useRef<number>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const meow = () => {
    window.clearTimeout(timer.current);
    setIsMeowing(true);
    timer.current = window.setTimeout(() => setIsMeowing(false), MEOW_MS);
  };

  return (
    <span>
      <span className="cursor-pointer" onClick={meow}>
        <CatIcon
          mood={isMeowing ? "happy" : "idle"}
          className="inline-block size-[1.25em] align-[-0.2em]"
        />
      </span>{" "}
      {isMeowing ? "MEOW" : "catix"}
    </span>
  );
}
