import { memo } from "react";
import { FaCamera, FaChevronLeft } from "react-icons/fa";
import { useAdminData } from "../dataContext";
import { Button } from "../../../components/Button";
import Divider from "../../../components/Divider";
import { useScanner } from "../scanner/useScanner";
import { UploadPanel } from "../scanner/UploadPanel";
import { CoveragePanel, DbWeekCoverage } from "../scanner/CoveragePanel";
import { ResultsTable } from "../scanner/ResultsTable";
import { OverviewPanel, SummaryBar } from "../scanner/OverviewPanel";
import { ScannerModals } from "../scanner/ScannerModals";
import { Lightbox } from "../scanner/Lightbox";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// memo: the scanner stays mounted behind every other tab, so it must not re-render with them
const ScannerTabView = () => {
  const { liveCharacters, liveScores, usersLoading, usersError, refreshUsers } = useAdminData();
  const scanner = useScanner();
  const { images, week, phase, results, lastScan, viewingLastScan, rescanningSingle, resetAll, viewLastScan, lightbox } = scanner;

  return (
    <>
      {/* Mobile unsupported */}
      <div className="md:hidden flex flex-col items-center justify-center text-center py-20 px-8 gap-5 text-tertiary/50">
        <FaCamera size={40} />
        <div>
          <h3 className="text-lg font-medium text-white/80">Unsupported Viewport</h3>
          <p className="text-sm mt-1.5 leading-relaxed max-w-[280px]">
            Image scanning is not supported on smaller screens. Use a computer or maximize the window to scan culvert images.
          </p>
        </div>
      </div>
      <div className="hidden md:contents">
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between px-6 h-18 flex-shrink-0">
            <h2 className="text-xl font-medium">Culvert Scanner</h2>
            {phase === "done" && (
              <Button
                variant="secondary"
                size="sm"
                icon={<FaChevronLeft size={10} />}
                onClick={resetAll}
                disabled={rescanningSingle.size > 0}
              >
                {viewingLastScan ? "Back to Scanner" : "New Scan"}
              </Button>
            )}
          </div>
          <Divider className="flex-shrink-0" />

          <div className="flex-1 px-6 py-6">
            {phase !== "done" && (
              <div className="flex gap-5 items-stretch">
                <UploadPanel scanner={scanner} />
                <CoveragePanel
                  liveCharacters={liveCharacters}
                  liveScores={liveScores}
                  selectedWeek={week}
                  lastScan={lastScan}
                  onViewLastScan={viewLastScan}
                  loading={usersLoading}
                  error={usersError}
                  onRetry={() => refreshUsers()}
                />
              </div>
            )}

            {phase === "done" && results && (
              <div className="space-y-5">
                <SummaryBar results={results} />
                <div className="flex gap-5 items-stretch">
                  <ResultsTable scanner={scanner} />
                  <OverviewPanel scanner={scanner} results={results} />
                </div>
                <DbWeekCoverage liveCharacters={liveCharacters} liveScores={liveScores} week={results.week} />
              </div>
            )}
          </div>

          <ScannerModals scanner={scanner} />
          <Lightbox
            images={images}
            index={lightbox.lightboxIdx}
            visible={lightbox.lightboxVisible}
            onClose={lightbox.closeLightbox}
            onPrev={lightbox.lightboxPrev}
            onNext={lightbox.lightboxNext}
          />
        </div>
      </div>
    </>
  );
};

export const ScannerTab = memo(ScannerTabView);
