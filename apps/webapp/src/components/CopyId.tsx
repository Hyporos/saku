import { IconCheck, IconCopy } from "./icons";
import { useEffect, useRef, useState } from "react";
import { cn } from "../lib/utils";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// How long the tick shows after a copy before the copy icon comes back
const COPIED_MS = 1150;

// Inline copyable Discord ID: clicking copies the id, and a tick shows for a moment in place of the copy icon
const CopyId = ({ id, hideText }: { id: string; hideText?: boolean }) => {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(id).then(() => {
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), COPIED_MS);
    });
  };

  return (
    <button
      type="button"
      onClick={copy}
      title="Copy ID"
      aria-label={`Copy ID ${id}`}
      className={cn(
        "group/copy inline-flex items-center gap-1.5 font-mono cursor-pointer transition-colors duration-fast rounded-sm",
        "focus:outline-none focus-visible:ring-1 focus-visible:ring-tertiary/50",
        copied ? "text-white" : "hover:text-white"
      )}
    >
      {hideText ? <span className="hidden md:inline">{id}</span> : id}
      {copied ? (
        <IconCheck size="chevron" aria-hidden className="text-success" />
      ) : (
        <IconCopy size="chevron" aria-hidden className="text-tertiary/50 group-hover/copy:text-white transition-colors duration-fast" />
      )}
    </button>
  );
};

export default CopyId;
