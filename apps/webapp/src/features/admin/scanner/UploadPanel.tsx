import { IconCamera, IconClose, IconUpload } from "../../../components/icons";
import { useRef, useState } from "react";
import { cn } from "../../../lib/utils";
import { formatWeek } from "../../../lib/culvertWeek";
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
    <div className="md:flex-1 min-w-0 bg-panel rounded-panel p-4 md:p-6">
      {/* On the narrowest phones the date drops under the title */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-5">
        <h3 className="text-sm font-medium text-white whitespace-nowrap">Scanning for <span className="text-white/70">{formatWeek(week)}</span></h3>
        <DatePicker value={week} onChange={setWeek} allowedDays={[3]} compact align="right" className="whitespace-nowrap" />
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
          <IconUpload size={36} className={cn("mx-auto mb-3 transition-colors", dragOver ? "text-accent/70" : "text-tertiary/50 group-hover:text-accent/70")} />
          {/* A phone taps the box to choose from its photos: no dragging or pasting there */}
          <span className={cn("block text-sm transition-colors", dragOver ? "text-accent" : "text-tertiary group-hover:text-accent")}>
            <span className="md:hidden">Choose screenshots</span>
            <span className="max-md:hidden">Drop culvert screenshots here or browse</span>
          </span>
          <span className="block text-xs text-tertiary/50 mt-1">
            PNG, JPG or WEBP<span className="max-md:hidden">, or paste with Ctrl+V</span>
          </span>
        </button>
      ) : (
        /* Images added — grid + add-more square */
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={cn("mb-4 rounded-panel transition-colors", dragOver && "bg-accent/5")}
        >
          {/* Two to a row on a phone */}
          <div className="flex flex-wrap gap-2.5 md:gap-3">
            {images.map((img, i) => (
              <div key={i} className="relative group w-[calc(50%-5px)] md:w-auto">
                <Tooltip text={img.file.name || `Screenshot ${i + 1}`} desktopOnly className="block md:inline-block">
                  <button
                    type="button"
                    onClick={() => lightbox.openLightbox(i)}
                    className="block w-full rounded-control cursor-zoom-in focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/50"
                  >
                    <img
                      src={img.preview}
                      alt={img.file.name || `Screenshot ${i + 1}`}
                      className="w-full h-[108px] md:w-40 md:h-28 object-cover rounded-control border border-tertiary/20 hover:border-accent/40 transition-colors"
                    />
                  </button>
                </Tooltip>
                {phase === "idle" && (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setRemoveConfirmIdx(i); }}
                    aria-label="Remove image"
                    title="Remove"
                    className={cn(
                      "hit-area absolute w-6 h-6 rounded-full flex items-center justify-center focus:outline-none focus-visible:ring-1 transition-[opacity,color] duration-fast",
                      // A phone always shows it, white on a dark circle (decision 51)
                      "top-1 right-1 bg-black/60 text-white focus-visible:ring-white/50",
                      "md:top-1.5 md:right-1.5 md:bg-background/80 md:text-danger-light md:hover:text-white md:focus-visible:ring-danger/50",
                      "md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100 md:[@media(hover:none)]:opacity-100"
                    )}
                  >
                    <IconClose size="button" />
                  </button>
                )}
              </div>
            ))}
            {phase === "idle" && (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-[calc(50%-5px)] h-[108px] md:w-40 md:h-28 border-2 border-dashed border-tertiary/20 rounded-control flex flex-col items-center justify-center gap-2 text-tertiary/50 hover:text-accent hover:border-accent/40 bg-background/30 transition-colors flex-shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/50"
              >
                <IconUpload size={30} />
                <span className="text-sm font-medium leading-none text-center">Add more</span>
                <span className="max-md:hidden text-xs leading-none text-tertiary/50">or Ctrl+V to paste</span>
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
        <div className="flex border-t border-tertiary/[6%] pt-4 mt-4 md:mt-6">
          {/* Scan runs the full width on a phone */}
          <Button
            variant="primary"
            size="sm"
            icon={<IconCamera size="button" />}
            onClick={startScan}
            className="hit-area w-full md:w-auto md:ml-auto"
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
