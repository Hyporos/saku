import { IconChevronLeft } from "../../../components/icons";
import { memo } from "react";
import { useAdminData } from "../dataContext";
import { Button } from "../../../components/Button";
import Divider from "../../../components/Divider";
import { useScanner } from "../scanner/useScanner";
import { UploadPanel } from "../scanner/UploadPanel";
import { CoveragePanel, DbWeekCoverage } from "../scanner/CoveragePanel";
import { ResultsTable } from "../scanner/ResultsTable";
import { OverviewPanel } from "../scanner/OverviewPanel";
import { ScannerModals } from "../scanner/ScannerModals";
import { Lightbox } from "../scanner/Lightbox";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// memo: the scanner stays mounted behind every other tab, so it must not re-render with them
const ScannerTabView = () => {
  const { liveCharacters, liveScores, usersLoading, usersError, refreshUsers } = useAdminData();
  const scanner = useScanner();
  const { images, week, phase, results, lastScan, viewingLastScan, rescanningSingle, resetAll, viewLastScan, lightbox } = scanner;

  // A phone gets the whole scanner too (decision 51): the panels stack, one under the other
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-3 px-2 md:px-6 h-14 md:h-18 flex-shrink-0">
        <h2 className="text-xl font-medium truncate min-w-0">Culvert Scanner</h2>
        {phase === "done" && (
          <Button
            variant="secondary"
            size="sm"
            icon={<IconChevronLeft size="chevron" />}
            onClick={resetAll}
            disabled={rescanningSingle.size > 0}
            className="hit-area whitespace-nowrap"
          >
            {viewingLastScan ? "Back to Scanner" : "New Scan"}
          </Button>
        )}
      </div>
      <Divider className="flex-shrink-0" />

      <div className="flex-1 pt-3 md:px-6 md:py-6">
        {phase !== "done" && (
          <div className="flex flex-col md:flex-row gap-3 md:gap-5 md:items-stretch">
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
          <div className="space-y-3 md:space-y-5">
            <div className="flex flex-col md:flex-row gap-3 md:gap-5 md:items-stretch">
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
  );
};

export const ScannerTab = memo(ScannerTabView);
