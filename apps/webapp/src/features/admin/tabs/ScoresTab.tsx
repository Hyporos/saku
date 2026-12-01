import { useState } from "react";
import { FaHistory } from "react-icons/fa";
import Checkbox from "../../../components/Checkbox";
import DatePicker from "../../../components/DatePicker";
import { SortableHead } from "../components/SortableHead";
import { BatchPopup } from "../components/BatchPopup";
import { ScoreEditCells } from "../components/ScoreEditCells";
import { FilterSidebar, FilterTrigger } from "../components/FilterSidebar";
import { Pagination } from "../components/Pagination";
import { SectionHeader } from "../components/SectionHeader";
import { SearchInput } from "../components/SearchInput";
import { EmptyState } from "../components/EmptyState";
import { ListPanel } from "../components/ListPanel";
import { rowClass } from "../components/rows";
import { useAdminContext } from "../context";
import { Button } from "../../../components/Button";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export const ScoresTab = () => {
  const {
    usersLoading, usersError, refreshUsers, filteredScores, pagedScores, scorePageCount,
    scoreSearch, setScoreSearch, scoreDateFilter, setScoreDateFilter,
    scorePage, setScorePage, scoreSort, setScoreSort,
    selScores, setSelScores, scoreTabInlineEdit, setScoreTabInlineEdit,
    batchDeleteScores, deleteScore, openCharDetail,
    liveCharacters, liveScores,
    toggleSort, toggleSel, toggleAll,
    inlineSaveScoreTab,
  } = useAdminContext();

  const [filtersOpen, setFiltersOpen] = useState(false);

  return (
    <>
    <ListPanel
      header={
        <SectionHeader
          title="Scores"
          count={filteredScores.length}
          loading={usersLoading}
          createSection="scores"
        />
      }
      filter={
        <>
          <SearchInput
            value={scoreSearch}
            onChange={(v) => { setScoreSearch(v); setScorePage(1); }}
            placeholder="Filter by character name..."
          />
          {/* Desktop: date picker inline */}
          <div className="hidden md:block">
            <DatePicker
              mode="single"
              value={scoreDateFilter}
              onChange={(v) => { setScoreDateFilter(scoreDateFilter === v ? "" : v); setScorePage(1); }}
              clearable
              wednesdayOnly
              subtle
              compact
              placeholder="All Dates"
              align="right"
            />
          </div>
          {/* Mobile: filter icon opens sidebar */}
          <FilterTrigger
            onClick={() => setFiltersOpen(true)}
            hasActiveFilters={!!scoreSearch || !!scoreDateFilter}
            className="md:hidden"
          />
        </>
      }
      loading={usersLoading}
      error={usersError}
      onRetry={() => refreshUsers()}
      isEmpty={pagedScores.length === 0}
      empty={
        <EmptyState
          icon={<FaHistory size={24} />}
          message={
            scoreSearch
              ? `No scores matching "${scoreSearch}"`
              : scoreDateFilter
                ? `No scores for the week of ${scoreDateFilter}`
                : "No scores found"
          }
        />
      }
      batchBar={
        <BatchPopup
          count={selScores.size}
          onDelete={batchDeleteScores}
          onClear={() => setSelScores(new Set())}
        />
      }
      pagination={
        <Pagination
          page={scorePage}
          total={filteredScores.length}
          pageCount={scorePageCount}
          onPrev={() => setScorePage((p) => p - 1)}
          onNext={() => setScorePage((p) => p + 1)}
        />
      }
    >
      <table className="w-full table-auto">
                <SortableHead
                  theadClassName="sticky top-0 bg-panel z-sticky"
                  cols={[
                    { label: "Character", field: "character" },
                    { label: "Date",      field: "date"      },
                    { label: "Score",     field: "score"     },
                  ]}
                  sort={scoreSort}
                  onSort={(f) => { toggleSort(scoreSort, f, setScoreSort); setScorePage(1); }}
                  onSelectAll={() => toggleAll(pagedScores.map((s) => `${s.character}|${s.date}`), selScores, setSelScores)}
                  allSelected={pagedScores.length > 0 && pagedScores.every((s) => selScores.has(`${s.character}|${s.date}`))}
                  someSelected={pagedScores.some((s) => selScores.has(`${s.character}|${s.date}`))}
                />
              <tbody>
                {pagedScores.map((score, i) => {
                const isEditing =
                  scoreTabInlineEdit?.origCharacter === score.character &&
                  scoreTabInlineEdit?.origDate === score.date;
                return (
                  <tr
                    key={`${score.character}-${score.date}-${i}`}
                    className={rowClass({ ticked: selScores.has(`${score.character}|${score.date}`), editing: isEditing })}
                  >
                    <td className="pl-4 md:pl-6 pr-2 py-4" onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={selScores.has(`${score.character}|${score.date}`)}
                        onChange={() => toggleSel(selScores, `${score.character}|${score.date}`, setSelScores)}
                      />
                    </td>
                    {/* Character — always read-only, clickable to open char detail */}
                    <td className="px-4 md:px-6 py-4 text-sm">
                      <Button
                        variant="tertiary"
                        onClick={() => {
                          const c = liveCharacters.find((x) => x.name === score.character);
                          if (c) openCharDetail(c, undefined, undefined, "scores");
                        }}
                        className="h-auto px-0 py-0 border-0 text-accent hover:text-white text-left"
                      >
                        {score.character}
                      </Button>
                    </td>
                    <ScoreEditCells
                      character={score.character}
                      date={score.date}
                      score={score.score}
                      draft={isEditing ? scoreTabInlineEdit : null}
                      onDraftChange={(patch) => setScoreTabInlineEdit((s) => s && { ...s, ...patch })}
                      onEdit={() =>
                        setScoreTabInlineEdit({
                          scoreId: score._id,
                          origCharacter: score.character,
                          origDate: score.date,
                          dateValue: score.date,
                          scoreValue: String(score.score),
                        })
                      }
                      onSave={inlineSaveScoreTab}
                      onCancel={() => setScoreTabInlineEdit(null)}
                      onDelete={() => deleteScore(score.character, score.date, score._id)}
                      liveScores={liveScores}
                      cellPadding="py-4"
                      dateClassName="text-tertiary"
                    />
                  </tr>
                );
                })}
              </tbody>
      </table>
    </ListPanel>
    <FilterSidebar
      isOpen={filtersOpen}
      onClose={() => setFiltersOpen(false)}
      hasActiveFilters={!!scoreDateFilter}
      onClear={() => { setScoreDateFilter(""); setScorePage(1); }}
    >
      <div className="flex flex-col gap-1.5">
        <label className="text-xs text-tertiary-heading uppercase tracking-wide font-medium">Date</label>
        <DatePicker
          mode="single"
          value={scoreDateFilter}
          onChange={(v) => { setScoreDateFilter(scoreDateFilter === v ? "" : v); setScorePage(1); }}
          clearable
          wednesdayOnly
          subtle
          compact
          placeholder="All Dates"
          align="right"
        />
      </div>
    </FilterSidebar>
    </>
  );
};
