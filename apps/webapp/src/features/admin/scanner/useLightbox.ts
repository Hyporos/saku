import { useCallback, useEffect, useState } from "react";
import { exitDelay } from "../../../hooks/usePresence";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export function useLightbox(imageCount: number) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [lightboxVisible, setLightboxVisible] = useState(false);

  const openLightbox = (idx: number) => {
    setLightboxIdx(idx);
    setLightboxVisible(false);
    requestAnimationFrame(() => requestAnimationFrame(() => setLightboxVisible(true)));
  };

  const closeLightbox = useCallback(() => {
    setLightboxVisible(false);
    setTimeout(() => { setLightboxIdx(null); }, exitDelay("dialog"));
  }, []);

  const resetLightbox = () => {
    setLightboxIdx(null);
    setLightboxVisible(false);
  };

  const lightboxPrev = useCallback(() => {
    if (imageCount === 0) return;
    setLightboxIdx((i) => (i === null ? i : i <= 0 ? imageCount - 1 : i - 1));
  }, [imageCount]);

  const lightboxNext = useCallback(() => {
    if (imageCount === 0) return;
    setLightboxIdx((i) => (i === null ? i : i >= imageCount - 1 ? 0 : i + 1));
  }, [imageCount]);

  // Arrow key nav; Escape is the dialog's
  const lightboxOpen = lightboxIdx !== null;
  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") lightboxPrev();
      else if (e.key === "ArrowRight") lightboxNext();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [lightboxOpen, lightboxPrev, lightboxNext]);

  return { lightboxIdx, lightboxVisible, openLightbox, closeLightbox, resetLightbox, lightboxPrev, lightboxNext };
}
