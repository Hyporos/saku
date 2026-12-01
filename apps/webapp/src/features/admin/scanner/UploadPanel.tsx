import { useRef, useState } from "react";
import { FaCamera, FaCloudUploadAlt, FaTimes } from "react-icons/fa";
import { cn } from "../../../lib/utils";
import DatePicker from "../../../components/DatePicker";
import Tooltip from "../../../components/Tooltip";
import { Button } from "../../../components/Button";
import { ErrorState } from "../components/EmptyState";
import type { ScannerState } from "./useScanner";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface UploadPanelProps {
  scanner: ScannerState;
}

export const UploadPanel = ({ scanner }: UploadPanelProps) => {
  const { images, week, setWeek, phase, progress, addImages, setRemoveConfirmIdx, startScan, lightbox, scanFailed } = scanner;
  const fileInputRef = useRef<HTMLInputElement>(null);
  // A file held over the drop zone gets the zone's hover look
  const [dragOver, setDragOver] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    if (e.dataTransfer.files.length) addImages(e.dataTransfer.files);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    // Moving onto a child of the zone is not leaving it
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false);
  };

  return (
    <div className="flex-1 bg-panel rounded-panel p-6">
      <div className="flex items-center justify-between mb-5">
        <h3 className="text-sm font-medium text-white">Scanning for <span className="font-mono text-white/70">{week}</span></h3>
        <DatePicker value={week} onChange={setWeek} allowedDays={[3]} compact align="right" />
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => e.target.files && addImages(e.target.files)}
      />

      {images.length === 0 ? (
        /* Empty state: big drop zone, a button that opens the file picker */
        <button
          type="button"
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            "group block w-full border-2 border-dashed rounded-panel p-8 text-center cursor-pointer transition-colors mb-4 focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/50",
            dragOver ? "border-accent/40 bg-accent/5" : "border-tertiary/20 bg-background/30 hover:border-accent/40 hover:bg-accent/5"
          )}
        >
          <FaCloudUploadAlt size={36} className={cn("mx-auto mb-3 transition-colors", dragOver ? "text-accent/70" : "text-tertiary/50 group-hover:text-accent/70")} />
          <span className={cn("block text-sm transition-colors", dragOver ? "text-accent" : "text-tertiary group-hover:text-accent")}>
            Drop culvert screenshots here or browse
          </span>
          <span className="block text-xs text-tertiary/50 mt-1">PNG, JPG or WEBP, or paste with Ctrl+V</span>
        </button>
      ) : (
        /* Images added — grid + add-more square */
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={cn("mb-4 rounded-panel transition-colors", dragOver && "bg-accent/5")}
        >
          <div className="flex flex-wrap gap-3">
            {images.map((img, i) => (
              <div key={i} className="relative group">
                <Tooltip text={img.file.name || `Screenshot ${i + 1}`}>
                  <button
                    type="button"
                    onClick={() => lightbox.openLightbox(i)}
                    className="block rounded-control cursor-zoom-in focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/50"
                  >
                    <img
                      src={img.preview}
                      alt={img.file.name || `Screenshot ${i + 1}`}
                      className="w-40 h-28 object-cover rounded-control border border-tertiary/20 hover:border-accent/40 transition-colors"
                    />
                  </button>
                </Tooltip>
                {phase === "idle" && (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setRemoveConfirmIdx(i); }}
                    aria-label="Remove image"
                    title="Remove"
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-background/80 flex items-center justify-center text-danger-light hover:text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 focus:outline-none focus-visible:ring-1 focus-visible:ring-danger/50 transition-[opacity,color] duration-fast"
                  >
                    <FaTimes size={12} />
                  </button>
                )}
              </div>
            ))}
            {phase === "idle" && (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-40 h-28 border-2 border-dashed border-tertiary/20 rounded-control flex flex-col items-center justify-center gap-2 text-tertiary/50 hover:text-accent hover:border-accent/40 bg-background/30 transition-colors flex-shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/50"
              >
                <FaCloudUploadAlt size={30} />
                <span className="text-sm font-medium leading-none text-center">Add more</span>
                <span className="text-xs leading-none text-tertiary/50">or Ctrl+V to paste</span>
              </button>
            )}
          </div>
        </div>
      )}

      {images.length > 0 && phase === "idle" && scanFailed && (
        <div className="border-t border-tertiary/[6%] pt-6 mt-6 pb-2">
          <ErrorState message="No scores could be read from these images." onRetry={startScan} />
        </div>
      )}

      {images.length > 0 && phase === "idle" && !scanFailed && (
        <div className="flex border-t border-tertiary/[6%] pt-4 mt-6">
          <Button
            variant="primary"
            size="sm"
            icon={<FaCamera size={12} />}
            onClick={startScan}
            className="ml-auto"
          >
            Scan {images.length} Image{images.length !== 1 ? "s" : ""}
          </Button>
        </div>
      )}

      {phase === "scanning" && (
        <div className="mt-2 border-t border-tertiary/[6%] pt-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-2 h-2 rounded-full bg-accent animate-pulse flex-shrink-0" />
              <span aria-live="polite" className="text-sm text-white/70 flex-shrink-0">
                Scanning image {progress.current} of {progress.total}
              </span>
              {progress.imageName && (
                <span className="text-xs text-tertiary/50 font-mono truncate">
                  {progress.imageName}
                </span>
              )}
            </div>
          </div>
          {/* Segmented progress: one segment per image */}
          <div
            role="progressbar"
            aria-label="Scan progress"
            aria-valuemin={0}
            aria-valuemax={progress.total}
            aria-valuenow={progress.current}
            className="flex gap-1 h-1.5"
          >
            {Array.from({ length: progress.total }).map((_, i) => (
              <div
                key={i}
                className={cn(
                  "flex-1 rounded-full transition-colors duration-fast",
                  i < progress.current - 1
                    ? "bg-accent/70"
                    : i === progress.current - 1
                      ? "bg-accent/40 animate-pulse"
                      : "bg-tertiary/[15%]"
                )}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
