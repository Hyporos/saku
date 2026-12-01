import { FaChevronLeft, FaChevronRight } from "react-icons/fa";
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

export const Lightbox = ({ images, index, visible, onClose, onPrev, onNext }: LightboxProps) => {
  if (index === null || !images[index]) return null;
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
      {/* Content, counter, and arrows — all scale + fade together */}
      <DialogPanel
        open={visible}
        onClose={onClose}
        aria-label="Screenshot preview"
        className={cn(
          "flex items-center gap-8 transition-all duration-dialog",
          visible
            ? "opacity-100 scale-100"
            : "opacity-0 scale-95"
        )}
      >
        {images.length > 1 ? (
          <Button
            variant="primary"
            size="mobile"
            onClick={(e) => { e.stopPropagation(); onPrev(); }}
            aria-label="Previous image"
            className="flex-shrink-0 w-10 h-10 rounded-full shadow-dialog"
          >
            <FaChevronLeft size={16} className="mr-0.5"/>
          </Button>
        ) : <div className="w-10 flex-shrink-0" />}

        <div className="flex flex-col items-center gap-3">
          <img
            src={images[index].preview}
            alt="Screenshot preview"
            className="max-w-[80vw] max-h-[85vh] rounded-control shadow-dialog block"
            onClick={(e) => e.stopPropagation()}
          />
          {images.length > 1 && (
            <span className="text-xs text-white/70 bg-black/60 rounded-full px-3 py-1 tabular-nums select-none">
              {index + 1} / {images.length}
            </span>
          )}
        </div>

        {images.length > 1 ? (
          <Button
            variant="primary"
            size="mobile"
            onClick={(e) => { e.stopPropagation(); onNext(); }}
            aria-label="Next image"
            className="flex-shrink-0 w-10 h-10 rounded-full shadow-dialog"
          >
            <FaChevronRight size={16} className="ml-0.5"/>
          </Button>
        ) : <div className="w-10 flex-shrink-0" />}
      </DialogPanel>
    </div>
  );
};
