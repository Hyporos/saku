import { useCallback, useEffect, useRef } from "react";
import { useNavigate } from "react-router";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface LeaveGuardInput {
  /** The page holds a change not saved yet. */
  dirty: boolean;
  /** Which page the change belongs to, so leaving it is told apart from saving or discarding on it. */
  owner: string;
  /** Drops the change, as the save bar's Discard does. */
  discard: () => void;
  /** Asks whether to drop the change and leave: onLeave if yes, onStay if not. */
  ask: (onLeave: () => void, onStay: () => void) => void;
}

/**
 * Back, or opening another page, asks first while a page has unsaved changes (decision 50).
 *
 * - A move made in the panel goes through the returned guard.
 * - A link clicked anywhere on the page (the header's logo, the account panel) is caught and asked about.
 * - The browser's or phone's Back: while there is a change, one copy of the page's own address sits on top
 *   of the history, so Back lands on the same page and asks; saving or discarding takes the copy off again.
 * - Reloading or closing the tab gets the browser's own question.
 */
export function useLeaveGuard({ dirty, owner, discard, ask }: LeaveGuardInput) {
  const navigate = useNavigate();
  const latest = useRef({ dirty, owner, discard, ask });
  latest.current = { dirty, owner, discard, ask };

  // The page the history copy was added for, or null while there is none
  const armedFor = useRef<string | null>(null);
  // Our own history.back() to take the copy off: its popstate is not a Back to ask about
  const ownBack = useRef(false);
  // What to do once our own history.back() has landed
  const afterBack = useRef<(() => void) | null>(null);

  const arm = () => {
    window.history.pushState(window.history.state, "", window.location.href);
    armedFor.current = latest.current.owner;
  };

  const disarmThen = (then: () => void) => {
    armedFor.current = null;
    ownBack.current = true;
    afterBack.current = then;
    window.history.back();
  };

  useEffect(() => {
    if (dirty && armedFor.current === null) arm();
    if (!dirty && armedFor.current !== null) {
      // Saved or discarded on the same page: take the copy off. Gone to another page: leave it be.
      if (armedFor.current === owner) disarmThen(() => {});
      else armedFor.current = null;
    }
  }, [dirty, owner]);

  useEffect(() => {
    const onPop = () => {
      if (ownBack.current) {
        ownBack.current = false;
        const then = afterBack.current;
        afterBack.current = null;
        then?.();
        return;
      }
      if (armedFor.current === null || !latest.current.dirty) return;
      // Back took the copy off and the page is still the same one: ask before going further
      armedFor.current = null;
      latest.current.ask(
        () => {
          latest.current.discard();
          window.history.back();
        },
        arm
      );
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (!latest.current.dirty) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, []);

  const guardLeave = useCallback((leave: () => void) => {
    if (!latest.current.dirty) return leave();
    latest.current.ask(
      () => {
        latest.current.discard();
        if (armedFor.current !== null) disarmThen(leave);
        else leave();
      },
      () => {}
    );
  }, []);

  // A link elsewhere on the page (the header, the account panel) leaves through the same question
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!latest.current.dirty || e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      e.preventDefault();
      e.stopPropagation();
      guardLeave(() => navigate(url.pathname + url.search + url.hash));
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [guardLeave, navigate]);

  return guardLeave;
}
