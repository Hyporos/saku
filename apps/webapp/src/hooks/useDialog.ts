import { useEffect, useRef } from "react";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

export const focusableIn = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.closest("[inert]") && el.getClientRects().length > 0
  );

// Open dialogs, newest last: only the top one answers Escape and Tab
const stack: object[] = [];
let scrollLocks = 0;
let savedOverflow = "";

const lockScroll = () => {
  if (scrollLocks++ === 0) {
    savedOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
};

const unlockScroll = () => {
  if (--scrollLocks === 0) document.body.style.overflow = savedOverflow;
};

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// While open: Escape closes, Tab stays inside, focus goes in and back to the opener, the page stops scrolling
export const useDialog = <T extends HTMLElement = HTMLDivElement>(open: boolean, onClose: () => void) => {
  const ref = useRef<T>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const token = {};
    stack.push(token);
    lockScroll();
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    // The panel may mount a frame after `open` flips (exit/enter animations), so look for it
    let frame = 0;
    let tries = 0;
    const focusIn = () => {
      const node = ref.current;
      if (!node) {
        if (tries++ < 5) frame = requestAnimationFrame(focusIn);
        return;
      }
      if (!node.getAttribute("aria-label") && !node.getAttribute("aria-labelledby")) {
        const heading = node.querySelector<HTMLElement>("h1, h2, h3, h4, h5, h6");
        if (heading) {
          heading.id ||= `dialog-title-${Math.random().toString(36).slice(2, 8)}`;
          node.setAttribute("aria-labelledby", heading.id);
        }
      }
      if (node.contains(document.activeElement)) return;
      const target = node.querySelector<HTMLElement>("[data-autofocus]") ?? focusableIn(node)[0];
      (target ?? node).focus({ preventScroll: true });
      // A sheet that starts hidden (Reduce motion fades it in from invisible) takes focus a few frames later
      if (!node.contains(document.activeElement) && tries++ < 10) frame = requestAnimationFrame(focusIn);
    };
    frame = requestAnimationFrame(focusIn);

    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== token) return;
      const node = ref.current;
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !node) return;
      const items = focusableIn(node);
      if (items.length === 0) {
        e.preventDefault();
        node.focus({ preventScroll: true });
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!node.contains(active)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && (active === first || active === node)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);

    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKey);
      stack.splice(stack.indexOf(token), 1);
      unlockScroll();
      if (opener?.isConnected && !opener.closest("[inert]")) opener.focus({ preventScroll: true });
    };
  }, [open]);

  return ref;
};

// Props every dialog panel carries alongside the ref
export const dialogProps = { role: "dialog", "aria-modal": true, tabIndex: -1 } as const;
