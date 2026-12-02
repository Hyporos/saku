import { IconChevronLeft, IconChevronRight, IconClose } from "../../../components/icons";
import { cn } from "../../../lib/utils";
import DialogPanel from "../../../components/DialogPanel";
import { Button } from "../../../components/Button";
import type { ScanImageFile } from "../types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface LightboxProps {
  images: ScanImageFile[];
  index: number | null;
  visible: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

// The quiet arrows (decision 51): white, no circle, so they do not compete with the screenshot
const ARROW = "flex-shrink-0 w-10 h-10 text-white/80 hover:text-white focus-visible:ring-white/50";

export const Lightbox = ({ images, index, visible, onClose, onPrev, onNext }: LightboxProps) => {
  if (index === null || !images[index]) return null;
  const name = images[index].file.name || `Screenshot ${index + 1}`;
  return (
    <div className="fixed inset-0 z-dialog flex items-center justify-center">
      {/* Backdrop — fades independently */}
      <div
        className={cn(
          "absolute inset-0 bg-black/80 backdrop-blur-sm transition-opacity duration-dialog",
          visible ? "opacity-100" : "opacity-0"
        )}
        onClick={onClose}
      />
      {/* Content, file name, counter, arrows and the close X fade together */}
      <DialogPanel
        open={visible}
        onClose={onClose}
        aria-label="Screenshot preview"
        className={cn(
          "relative flex items-center gap-1 md:gap-8 transition-opacity duration-dialog",
          visible
            ? "opacity-100"
            : "opacity-0"
        )}
      >
        {images.length > 1 ? (
          <Button
            variant="tertiary"
            size="mobile"
            onClick={(e) => { e.stopPropagation(); onPrev(); }}
            aria-label="Previous image"
            className={ARROW}
          >
            <IconChevronLeft size="state" />
          </Button>
        ) : <div className="w-10 flex-shrink-0" />}

        <div className="flex flex-col items-center gap-3 min-w-0">
          <img
            src={images[index].preview}
            alt="Screenshot preview"
            className="max-w-[calc(100vw-6rem)] md:max-w-[80vw] max-h-[75dvh] md:max-h-[85vh] rounded-control shadow-dialog block"
            onClick={(e) => e.stopPropagation()}
          />
          {/* The file name beside the counter */}
          <div className="flex items-center gap-3 max-w-full min-w-0">
            <span className="text-xs text-white/70 truncate min-w-0">{name}</span>
            {images.length > 1 && (
              <span className="flex-shrink-0 text-xs text-white/70 bg-black/60 rounded-full px-3 py-1 tabular-nums select-none">
                {index + 1} / {images.length}
              </span>
            )}
          </div>
        </div>

        {images.length > 1 ? (
          <Button
            variant="tertiary"
            size="mobile"
            onClick={(e) => { e.stopPropagation(); onNext(); }}
            aria-label="Next image"
            className={ARROW}
          >
            <IconChevronRight size="state" />
          </Button>
        ) : <div className="w-10 flex-shrink-0" />}

        {/* The close X the side panels use, top right */}
        <Button variant="tertiary" size="mobile" onClick={onClose} aria-label="Close" className="fixed top-4 right-4">
          <IconClose size="nav" />
        </Button>
      </DialogPanel>
    </div>
  );
};
