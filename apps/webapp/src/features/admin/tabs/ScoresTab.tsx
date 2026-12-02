import { SkeletonRows } from "../../../components/Skeleton";
import { IconHistory } from "../../../components/icons";
import { useState } from "react";
import Checkbox from "../../../components/Checkbox";
import DatePicker from "../../../components/DatePicker";
import { SortableHead } from "../components/SortableHead";
import { BatchPopup } from "../components/BatchPopup";
import { ScoreEditCells, ScorePhoneRow } from "../components/ScoreEditCells";
import { PhoneList, PhoneListHead, SelectAllLine, SelectAllRow, TABLE_ONLY } from "../components/PhoneList";
import { formatWeek } from "../../../lib/culvertWeek";
import { cn } from "../../../lib/utils";
import { FilterSidebar, FilterTrigger } from "../components/FilterSidebar";
import { Pagination } from "../components/Pagination";
import { SectionHeader } from "../components/SectionHeader";
import { SearchInput } from "../components/SearchInput";
import { EmptyState } from "../components/EmptyState";
import { ListPanel } from "../components/ListPanel";
import { rowClass } from "../components/rows";
import { useAdminContext } from "../context";
import { Button } from "../../../components/Button";

const scoreKey = (s: { character: string; date: string }) => `${s.character}|${s.date}`;

const SCORE_SORT = [
  { label: "Character", value: "character" },
  { label: "Date", value: "date" },
  { label: "Score", value: "score" },
];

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

  const pageKeys = pagedScores.map(scoreKey);
  const matchingKeys = filteredScores.map(scoreKey);
  const allTicked = pageKeys.length > 0 && pageKeys.every((k) => selScores.has(k));
  const selectPage = () => toggleAll(pageKeys, selScores, setSelScores);
  const selectAll = { pageKeys, matchingKeys, selected: selScores, onSelect: setSelScores };
  const openChar = (name: string) => {
    const c = liveCharacters.find((x) => x.name === name);
    if (c) openCharDetail(c, undefined, undefined, "scores");
  };
  const editScore = (score: (typeof pagedScores)[number]) =>
    setScoreTabInlineEdit({
      scoreId: score._id,
      origCharacter: score.character,
      origDate: score.date,
      dateValue: score.date,
      scoreValue: String(score.score),
    });
  const isEditing = (score: (typeof pagedScores)[number]) =>
    scoreTabInlineEdit?.origCharacter === score.character && scoreTabInlineEdit?.origDate === score.date;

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
          icon={<IconHistory size="state" />}
          message={
            scoreSearch
              ? `No scores matching "${scoreSearch}"`
              : scoreDateFilter
                ? `No scores for the week of ${formatWeek(scoreDateFilter)}`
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
      <table className={cn("w-full table-auto", TABLE_ONLY)}>
                <SortableHead
                  theadClassName="sticky top-0 bg-panel z-sticky"
                  cols={[
                    { label: "Character", field: "character" },
                    { label: "Date",      field: "date"      },
                    { label: "Score",     field: "score"     },
                  ]}
                  sort={scoreSort}
                  onSort={(f) => { toggleSort(scoreSort, f, setScoreSort); setScorePage(1); }}
                  onSelectAll={selectPage}
                  allSelected={allTicked}
                  someSelected={pageKeys.some((k) => selScores.has(k))}
                />
              <tbody>
                {!usersLoading && <SelectAllRow colSpan={5} {...selectAll} />}
                {usersLoading ? <SkeletonRows select actions widths={[3.5, 5.25, 3.5]} /> : pagedScores.map((score, i) => {
                const editing = isEditing(score);
                return (
                  <tr
                    key={`${score.character}-${score.date}-${i}`}
                    className={rowClass({ ticked: selScores.has(`${score.character}|${score.date}`), editing })}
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
                        onClick={() => openChar(score.character)}
                        className="h-auto px-0 py-0 border-0 text-accent hover:text-white text-left"
                      >
                        {score.character}
                      </Button>
                    </td>
                    <ScoreEditCells
                      character={score.character}
                      date={score.date}
                      score={score.score}
                      draft={editing ? scoreTabInlineEdit : null}
                      onDraftChange={(patch) => setScoreTabInlineEdit((s) => s && { ...s, ...patch })}
                      onEdit={() => editScore(score)}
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
      <PhoneList
        head={
          <PhoneListHead
            select={{ checked: allTicked, indeterminate: !allTicked && pageKeys.some((k) => selScores.has(k)), onChange: selectPage }}
            sortOptions={SCORE_SORT}
            sort={scoreSort}
            onSort={(next) => { setScoreSort(next); setScorePage(1); }}
          />
        }
        line={!usersLoading && <SelectAllLine {...selectAll} />}
        loading={usersLoading}
        loadingSelect
      >
        {pagedScores.map((score, i) => (
          <ScorePhoneRow
            key={`${score.character}-${score.date}-${i}`}
            ticked={selScores.has(scoreKey(score))}
            lead={<Checkbox checked={selScores.has(scoreKey(score))} onChange={() => toggleSel(selScores, scoreKey(score), setSelScores)} />}
            title={
              <Button
                variant="tertiary"
                onClick={() => openChar(score.character)}
                className="self-start h-auto px-0 py-0 border-0 text-sm text-accent hover:text-white text-left"
              >
                {score.character}
              </Button>
            }
            character={score.character}
            date={score.date}
            score={score.score}
            draft={isEditing(score) ? scoreTabInlineEdit : null}
            onDraftChange={(patch) => setScoreTabInlineEdit((s) => s && { ...s, ...patch })}
            onEdit={() => editScore(score)}
            onSave={inlineSaveScoreTab}
            onCancel={() => setScoreTabInlineEdit(null)}
            onDelete={() => deleteScore(score.character, score.date, score._id)}
            liveScores={liveScores}
          />
        ))}
      </PhoneList>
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
