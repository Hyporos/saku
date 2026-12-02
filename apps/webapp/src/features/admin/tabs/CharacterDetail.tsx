import { Bar } from "../../../components/Skeleton";
import { IconExternal, IconHistory, IconPencil, IconTransfer, IconUnlink, IconUser, IconWarning } from "../../../components/icons";
import { useState } from "react";
import { cn } from "../../../lib/utils";
import Checkbox from "../../../components/Checkbox";
import DatePicker from "../../../components/DatePicker";
import CopyId from "../../../components/CopyId";
import Select from "../../../components/Select";
import { SortableHead } from "../components/SortableHead";
import { BatchPopup } from "../components/BatchPopup";
import { ScoreEditCells } from "../components/ScoreEditCells";
import { Pagination } from "../components/Pagination";
import { useAdminContext } from "../context";
import { FilterSidebar, FilterTrigger } from "../components/FilterSidebar";
import { GRAPH_COLORS, SCORE_DETAIL_PAGE_SIZE } from "../constants";
import { rgbCss } from "../utils";
import type { UserDoc } from "../types";
import Divider from "../../../components/Divider";
import { SectionHeader } from "../components/SectionHeader";
import { EmptyState } from "../components/EmptyState";
import { DetailHeader } from "../components/DetailHeader";
import { SaveBar } from "../components/SaveBar";
import { DetailBack, DetailFallback } from "../components/DetailFallback";
import { rowClass } from "../components/rows";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export const CharacterDetail = () => {
  const {
    charDetail, setCharDetail, userData, ownerData, charApiData, charApiDataFor, charApiLoading, charApiError,
    charEdits, setCharEdits, charDirty, discardCharEdits, guardLeave,
    detailScoreSort, setDetailScoreSort, detailScorePage, setDetailScorePage,
    detailDateFrom, setDetailDateFrom, detailDateTo, setDetailDateTo,
    scoreInlineEdit, setScoreInlineEdit, selDetailScores, setSelDetailScores,
    setDrawer, setTransferModal, setRenameModal, setUnlinkModal,
    liveScores,
    openUserDetail, goBackFromTrail,
    saveCharacter, modal, drawer, renameModal, transferModal, unlinkModal,
    deleteScore, batchDeleteDetailScores,
    inlineSaveScore, toggleSel, toggleAll, toggleSort,
  } = useAdminContext();

  // Score history filter panel state
  const [scoreFilterOpen, setScoreFilterOpen] = useState(false);

  if (!charDetail) return <DetailFallback notFound={{ icon: <IconUser size="state" />, message: "No character found" }} />;

  // Sort score history
  let detailScores = [...charDetail.scores];
  if (detailScoreSort) {
    detailScores.sort((a, b) => {
      if (detailScoreSort.field === "score") {
        return detailScoreSort.dir === "asc" ? a.score - b.score : b.score - a.score;
      }
      const cmp = a.date.localeCompare(b.date);
      return detailScoreSort.dir === "asc" ? cmp : -cmp;
    });
  }

  // Apply date range filter only when both ends are selected
  if (detailDateFrom && detailDateTo) {
    detailScores = detailScores.filter((e) => e.date >= detailDateFrom && e.date <= detailDateTo);
  }

  // Pagination for score history
  const detailScorePageCount = Math.max(1, Math.ceil(detailScores.length / SCORE_DETAIL_PAGE_SIZE));
  const pagedDetailScores = detailScores.slice(
    (detailScorePage - 1) * SCORE_DETAIL_PAGE_SIZE,
    detailScorePage * SCORE_DETAIL_PAGE_SIZE
  );

  // Participation rate across ALL scores (not just filtered)
  const allScores = charDetail.scores;
  const participated = allScores.filter((s) => s.score > 0).length;
  const total = allScores.length;
  const participationRate = total > 0 ? Math.round((participated / total) * 100) : 0;
  const bestScore = allScores.length ? Math.max(...allScores.map((s) => s.score)) : 0;

  // Only use API data once confirmed for this exact character to prevent stale-data flash
  const apiReady = !!charApiData && charApiDataFor === charDetail.name;
  const apiLoading = !apiReady && charApiLoading;
  const levelLine =
    apiLoading
      ? ""
      : apiReady
        ? `Level ${charApiData!.level} ${charApiData!.characterClassName ?? ""}`
        : "";

  // Avatar source — prefer live MapleStory API image once confirmed for this character
  const avatarSrc = apiReady ? charApiData!.characterImgURL : (charDetail.avatar || null);

  const rankingsUrl = `https://www.nexon.com/maplestory/rankings/north-america/overall-ranking/legendary?world_type=heroic&search_type=character-name&search=${encodeURIComponent(charDetail.name)}`;

  const handleBack = () =>
    guardLeave(() => {
      setCharDetail(null);
      goBackFromTrail();
    });

  return (
    <>
    <div className="flex flex-col gap-6">
      <DetailBack onBack={handleBack} />

      <DetailHeader
        picture={{ src: avatarSrc, alt: charDetail.name, shape: "square", loading: apiLoading }}
        name={
          <a
            href={rankingsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-2.5 min-w-0 text-xl font-medium hover:text-accent transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="truncate">{charDetail.name}</span>
            <IconExternal size="button" className="text-tertiary/50 flex-shrink-0 group-hover:text-white transition-colors" />
          </a>
        }
        line={
          !apiReady && !charApiLoading && charApiError ? (
            <span className="text-danger-text flex items-center gap-1.5">
              <IconWarning size="button" className="shrink-0" aria-hidden />
              Couldn't load the ranking
            </span>
          ) : apiLoading ? (
            <span className="flex items-center h-5"><Bar className="h-2.5 w-28" /></span>
          ) : (
            levelLine
          )
        }
        actions={[
          { label: "Rename", icon: <IconPencil size="button" />, onClick: () => setRenameModal({ isOpen: true, char: charDetail }) },
          { label: "Transfer", icon: <IconTransfer size="button" />, onClick: () => setTransferModal({ isOpen: true, char: charDetail }) },
          { label: "Unlink", icon: <IconUnlink size="button" />, danger: true, onClick: () => setUnlinkModal({ isOpen: true, char: charDetail }) },
        ]}
      />

      {/* Info rows */}
      <div className="bg-panel rounded-panel divide-y divide-tertiary/[6%]">
        {/* Owner — clicking navigates to that user's detail page */}
        <div className="px-4 md:px-6 py-3.5 flex flex-wrap items-center gap-3">
          <span className="text-xs text-tertiary uppercase tracking-wide font-medium w-32 shrink-0">User</span>
          <button
            onClick={() => guardLeave(() => {
              const found = userData.find((u) => String(u._id) === String(charDetail.userId));
              if (found) {
                setCharDetail(null);
                openUserDetail(found);
              } else if (ownerData) {
                setCharDetail(null);
                openUserDetail({
                  _id: ownerData._id, graphColor: "", characters: [],
                  username: ownerData.username, nickname: ownerData.nickname,
                  avatarUrl: ownerData.avatarUrl, joinedAt: ownerData.joinedAt ?? null,
                  role: (ownerData.role as UserDoc["role"]) ?? null,
                });
              }
            })}
            className="flex items-center gap-2 min-w-0 text-accent hover:text-white transition-colors text-left"
          >
            {ownerData?.avatarUrl && (
              <img src={ownerData.avatarUrl} alt="" className="w-5 h-5 rounded-full shrink-0" />
            )}
            <span className="text-sm truncate">
              {ownerData ? (ownerData.nickname ?? ownerData.username ?? ownerData._id) : "Unknown"}
            </span>
          </button>
          <span className="text-xs text-tertiary/50 shrink-0">
            <CopyId id={charDetail.userId} />
          </span>
        </div>

        {/* Member Since — subtle compact DatePicker with inline confirm/cancel */}
        <div className="px-4 md:px-6 py-3.5 flex flex-wrap items-center gap-3">
          <span className="text-xs text-tertiary uppercase tracking-wide font-medium w-32 shrink-0">Member Since</span>
          <DatePicker
            subtle
            compact
            value={charEdits.memberSince}
            onChange={(v) => setCharEdits((p) => ({ ...p, memberSince: v }))}
          />
        </div>

        {/* Graph Color */}
        <div className="px-4 md:px-6 py-3.5 flex flex-wrap items-center gap-3">
          <span className="text-xs text-tertiary uppercase tracking-wide font-medium w-32 shrink-0">Graph Color</span>
          <Select
            label="Graph Color"
            variant="color"
            className="min-w-[126px] flex-shrink-0"
            options={GRAPH_COLORS.map((c) => ({ label: c.name, value: c.value, color: rgbCss(c.value) }))}
            value={charEdits.graphColor}
            onChange={(v) => setCharEdits((p) => ({ ...p, graphColor: v }))}
          />
        </div>

        {/* Personal Best */}
        <div className="px-4 md:px-6 py-3.5 flex flex-wrap items-center gap-3">
          <span className="text-xs text-tertiary uppercase tracking-wide font-medium w-32 shrink-0">Personal Best</span>
          <span className="text-sm">{bestScore > 0 ? bestScore.toLocaleString() : "—"}</span>
        </div>

        {/* Participation */}
        <div className="px-4 md:px-6 py-3.5 flex flex-wrap items-center gap-3">
          <span className="text-xs text-tertiary uppercase tracking-wide font-medium w-32 shrink-0">Participation</span>
          <span className="text-sm">
            <span className={cn(participationRate === 100 && "text-accent")}>{participationRate}%</span>
            <span className="text-tertiary/50 ml-1 text-xs">({participated}/{total})</span>
          </span>
        </div>
      </div>

      {/* Score history */}
      <div className="bg-panel rounded-panel flex-shrink-0">
        <SectionHeader
          title="Score History"
          level="h3"
          count={total}
          onCreate={() =>
            setDrawer({
              isOpen: true,
              mode: "create",
              section: "scores",
              data: { character: charDetail.name, _fromCharDetail: true },
            })
          }
          createLabel="Add Score"
          extra={
            <>
            {/* Mobile: filter trigger opens sidebar */}
            {charDetail.scores.length > 0 && (
              <div className="md:hidden">
                <FilterTrigger
                  onClick={() => setScoreFilterOpen(true)}
                  hasActiveFilters={!!(detailDateFrom || detailDateTo)}
                />
              </div>
            )}
            {/* Desktop: inline date range picker */}
            {charDetail.scores.length > 0 && (
              <div className="hidden md:block">
                <DatePicker
                  mode="range"
                  from={detailDateFrom}
                  to={detailDateTo}
                  onRangeChange={(f, t) => { setDetailDateFrom(f); setDetailDateTo(t); setDetailScorePage(1); }}
                  clearable
                  wednesdayOnly
                  align="right"
                  placeholder="Date Range"
                  compact
                  subtle
                />
              </div>
            )}
            </>
          }
        />
        <Divider />
        {charDetail.scores.length === 0 ? (
          <EmptyState icon={<IconHistory size="state" />} message="No scores recorded" className="py-12" />
        ) : (
          <>
            <BatchPopup
              count={selDetailScores.size}
              onDelete={batchDeleteDetailScores}
              onClear={() => setSelDetailScores(new Set())}
            />
            <div className="overflow-x-auto lg:overflow-visible">
            <table className="w-full table-auto">
              <SortableHead
                theadClassName="sticky top-0 bg-panel z-sticky"
                cols={[
                  { label: "Date",  field: "date"  },
                  { label: "Score", field: "score" },
                ]}
                sort={detailScoreSort}
                onSort={(f) => {
                  toggleSort(detailScoreSort, f, setDetailScoreSort);
                  setDetailScorePage(1);
                }}
                onSelectAll={() =>
                  toggleAll(pagedDetailScores.map((e) => e.date), selDetailScores, setSelDetailScores)
                }
                allSelected={pagedDetailScores.length > 0 && pagedDetailScores.every((e) => selDetailScores.has(e.date))}
                someSelected={pagedDetailScores.some((e) => selDetailScores.has(e.date))}
              />
              <tbody>
                {pagedDetailScores.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-12">
                      <EmptyState icon={<IconHistory size="state" />} message="No scores in selected range" />
                    </td>
                  </tr>
                ) : (
                  pagedDetailScores.map((entry, i) => {
                  const isEditing = scoreInlineEdit?.origDate === entry.date;
                  return (
                    <tr
                      key={`${entry.date}-${i}`}
                      className={rowClass({ ticked: selDetailScores.has(entry.date), editing: isEditing })}
                    >
                      <td className="pl-4 md:pl-6 pr-2 py-4 w-10">
                        <Checkbox
                          checked={selDetailScores.has(entry.date)}
                          onChange={() => toggleSel(selDetailScores, entry.date, setSelDetailScores)}
                        />
                      </td>
                      <ScoreEditCells
                        character={charDetail.name}
                        date={entry.date}
                        score={entry.score}
                        draft={isEditing ? scoreInlineEdit : null}
                        onDraftChange={(patch) => setScoreInlineEdit((s) => s && { ...s, ...patch })}
                        onEdit={() => setScoreInlineEdit({ scoreId: entry._id, origDate: entry.date, dateValue: entry.date, scoreValue: String(entry.score) })}
                        onSave={inlineSaveScore}
                        onCancel={() => setScoreInlineEdit(null)}
                        onDelete={() => deleteScore(charDetail.name, entry.date, entry._id)}
                        liveScores={liveScores}
                        cellPadding="py-4"
                      />
                    </tr>
                  );
                  })
                )}
              </tbody>
            </table>
            </div>
            <Pagination
              page={detailScorePage}
              total={detailScores.length}
              pageCount={detailScorePageCount}
              onPrev={() => setDetailScorePage((p) => p - 1)}
              onNext={() => setDetailScorePage((p) => p + 1)}
            />
          </>
        )}
      </div>
    </div>
    {/* Out of the way while a dialog or the side panel is open over the page */}
    <SaveBar
      open={charDirty && !modal?.isOpen && !drawer.isOpen && !renameModal.isOpen && !transferModal.isOpen && !unlinkModal.isOpen}
      onDiscard={discardCharEdits} onSave={saveCharacter} />
    <FilterSidebar
      isOpen={scoreFilterOpen}
      onClose={() => setScoreFilterOpen(false)}
      hasActiveFilters={!!(detailDateFrom || detailDateTo)}
      onClear={() => { setDetailDateFrom(""); setDetailDateTo(""); setDetailScorePage(1); }}
    >
      <div className="flex flex-col gap-1.5">
        <label className="text-xs text-tertiary-heading uppercase tracking-wide font-medium">Date Range</label>
        <DatePicker
          mode="range"
          from={detailDateFrom}
          to={detailDateTo}
          onRangeChange={(f, t) => { setDetailDateFrom(f); setDetailDateTo(t); setDetailScorePage(1); }}
          clearable
          wednesdayOnly
          align="right"
          placeholder="All Dates"
        />
      </div>
    </FilterSidebar>
  </>
  );
};
