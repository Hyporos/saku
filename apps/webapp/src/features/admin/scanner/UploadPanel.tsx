import { useRef } from "react";
import { FaCamera, FaCloudUploadAlt } from "react-icons/fa";
import { cn } from "../../../lib/utils";
import DatePicker from "../../../components/DatePicker";
import Tooltip from "../../../components/Tooltip";
import { Button } from "../../../components/Button";
import type { ScannerState } from "./useScanner";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface UploadPanelProps {
  scanner: ScannerState;
}

export const UploadPanel = ({ scanner }: UploadPanelProps) => {
  const { images, week, setWeek, phase, progress, addImages, setRemoveConfirmIdx, startScan, lightbox } = scanner;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.files.length) addImages(e.dataTransfer.files);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div className="flex-1 bg-panel border border-tertiary/[8%] rounded-xl p-6">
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
        /* Empty state — big drop zone */
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onClick={() => fileInputRef.current?.click()}
          className="group border-2 border-dashed border-tertiary/20 rounded-xl p-8 text-center cursor-pointer hover:border-accent/40 bg-background/30 transition-colors mb-4"
        >
          <FaCloudUploadAlt size={36} className="mx-auto text-tertiary/40 mb-3 group-hover:text-accent/70 transition-colors" />
          <p className="text-sm text-tertiary group-hover:text-accent transition-colors">
            Drop culvert screenshots here or browse
          </p>
          <p className="text-xs text-tertiary/50 mt-1">PNG, JPG, WEBP — or paste with Ctrl+V</p>
        </div>
      ) : (
        /* Images added — grid + add-more square */
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          className="mb-4"
        >
          <div className="flex flex-wrap gap-3">
            {images.map((img, i) => (
              <div key={i} className="relative group">
                <Tooltip text={img.file.name || `Screenshot ${i + 1}`}>
                  <img
                    src={img.preview}
                    alt={img.file.name || `Screenshot ${i + 1}`}
                    onClick={() => lightbox.openLightbox(i)}
                    className="w-40 h-28 object-cover rounded-lg border border-tertiary/20 cursor-zoom-in hover:border-accent/40 transition-colors"
                  />
                </Tooltip>
                {phase === "idle" && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setRemoveConfirmIdx(i); }}
                    className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-all duration-150"
                  >
                    <svg viewBox="0 0 16 16" className="w-5 h-5 text-danger-light hover:text-white transition-colors duration-150" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <line x1="3" y1="3" x2="13" y2="13" />
                      <line x1="13" y1="3" x2="3" y2="13" />
                    </svg>
                  </button>
                )}
              </div>
            ))}
            {phase === "idle" && (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-40 h-28 border-2 border-dashed border-tertiary/20 rounded-lg flex flex-col items-center justify-center gap-2 text-tertiary/40 hover:text-accent hover:border-accent/40 bg-background/30 transition-colors flex-shrink-0"
              >
                <FaCloudUploadAlt size={30} />
                <span className="text-sm font-medium leading-none text-center">Add more</span>
                <span className="text-xs leading-none text-tertiary/45">or Ctrl+V to paste</span>
              </button>
            )}
          </div>
        </div>
      )}

      {images.length > 0 && phase === "idle" && (
        <div className="flex border-t border-tertiary/[8%] pt-4 mt-6">
          <Button
            variant="primary"
            size="md"
            icon={<FaCamera size={13} />}
            onClick={startScan}
            className="ml-auto"
          >
            Scan {images.length} Image{images.length !== 1 ? "s" : ""}
          </Button>
        </div>
      )}

      {phase === "scanning" && (
        <div className="mt-2 border-t border-tertiary/[8%] pt-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-2 h-2 rounded-full bg-accent animate-pulse flex-shrink-0" />
              <span className="text-sm text-white/70 flex-shrink-0">
                Scanning image {progress.current} of {progress.total}
              </span>
              {progress.imageName && (
                <span className="text-xs text-tertiary/40 font-mono truncate">
                  — {progress.imageName}
                </span>
              )}
            </div>
          </div>
          {/* Segmented progress: one segment per image */}
          <div className="flex gap-1 h-1.5">
            {Array.from({ length: progress.total }).map((_, i) => (
              <div
                key={i}
                className={cn(
                  "flex-1 rounded-full transition-colors duration-300",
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
