import { useEffect, type RefObject } from "react";
import { menuKeyAction } from "./menuKeys";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface MenuKeysInput {
  open: boolean;
  /** The menu itself; its links and buttons are the items. */
  menuRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  /** Holds the button that opened the menu; focus goes back to it on Escape. */
  triggerRef: RefObject<HTMLElement | null>;
}

const ITEMS = "a[href], button:not([disabled])";

/** The keys of a dropdown menu: arrows move between its items, Escape closes it and returns focus. */
export const useMenuKeys = ({ open, menuRef, onClose, triggerRef }: MenuKeysInput) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>(ITEMS) ?? []);
      const result = menuKeyAction(e.key, items.indexOf(document.activeElement as HTMLElement), items.length);
      if (!result) return;
      e.preventDefault();
      if (result.action === "close") {
        onClose();
        triggerRef.current?.querySelector<HTMLElement>("button")?.focus();
        return;
      }
      items[result.index]?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, menuRef, onClose, triggerRef]);
};
