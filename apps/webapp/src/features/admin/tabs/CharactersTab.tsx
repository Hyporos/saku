import { useState } from "react";
import { useSearchParams } from "react-router";
import dayjs from "dayjs";
import { cn } from "../../../lib/utils";
import { FaUserAlt, FaUndo } from "react-icons/fa";
import { FaBoxArchive } from "react-icons/fa6";
import Checkbox from "../../../components/Checkbox";
import CopyId from "../../../components/CopyId";
import { SortableHead } from "../components/SortableHead";
import { BatchPopup } from "../components/BatchPopup";
import { Pagination } from "../components/Pagination";
import { SectionHeader } from "../components/SectionHeader";
import { SearchInput } from "../components/SearchInput";
import { EmptyState } from "../components/EmptyState";
import { ListPanel } from "../components/ListPanel";
import { RowActions } from "../components/RowActions";
import { openRowProps, rowClass } from "../components/rows";
import { ViewSwitch } from "../components/ViewSwitch";
import { LinkCharacterModal } from "../components/LinkCharacterModal";
import { useAdminContext } from "../context";
import { charactersViewFromSearch } from "../archived";
import { ARCHIVE_DAYS } from "../constants";
import { Button } from "../../../components/Button";
import type { CharactersView } from "../types";

// The archived rows keep their phone gutter until the Archived characters round answers
const ARCHIVED_CELL = "px-6";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export const CharactersTab = () => {
  const {
    usersLoading, usersError, refreshUsers, liveCharacters, filteredChars, pagedChars, charPageCount,
    charSearch, setCharSearch, charPage, setCharPage,
    charSort, setCharSort, selChars, setSelChars,
    batchDeleteChars, setUnlinkModal, openCharDetail,
    archivedCharacters, archivedLoading, archivedError, retryArchived,
    filteredArchived, pagedArchived, archPage, setArchPage, archPageCount, archSort, setArchSort,
    restoreCharacter,
    toggleSort, toggleSel, toggleAll,
  } = useAdminContext();

  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const view = charactersViewFromSearch(searchParams.toString());
  const archived = view === "archived";

  // The search carries over, so a name typed in one view can be looked for in the other
  const switchView = (next: CharactersView) => {
    if (next === view) return;
    setSearchParams(next === "archived" ? { view: "archived" } : {});
  };

  const viewSwitch = (
    <ViewSwitch
      label="Characters to show"
      value={view}
      onChange={switchView}
      options={[
        { value: "active", label: "Active", count: usersLoading && liveCharacters.length === 0 ? null : liveCharacters.length },
        { value: "archived", label: "Archived", count: archivedLoading ? null : archivedCharacters.length },
      ]}
    />
  );

  const search = (
    <SearchInput
      value={charSearch}
      onChange={(v) => { setCharSearch(v); setCharPage(1); setArchPage(1); }}
      placeholder="Filter by name or Discord ID..."
      inputClassName="flex-1 min-w-[140px]"
    />
  );

  return (
    <>
      <ListPanel
        header={
          <SectionHeader
            title="Characters"
            count={archived ? filteredArchived.length : filteredChars.length}
            loading={archived ? archivedLoading : usersLoading}
            onCreate={() => setLinkModalOpen(true)}
          />
        }
        filterBar={
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 md:px-6 py-3.5 md:h-16 md:py-0 border-b border-tertiary/[6%] flex-shrink-0">
            {viewSwitch}
            <div className="flex flex-1 min-w-[180px] items-center gap-3">{search}</div>
          </div>
        }
        loading={archived ? archivedLoading : usersLoading}
        error={archived ? archivedError : usersError}
        onRetry={() => (archived ? retryArchived() : refreshUsers())}
        isEmpty={archived ? pagedArchived.length === 0 : pagedChars.length === 0}
        empty={
          archived ? (
            <EmptyState
              icon={<FaBoxArchive size={24} />}
              message={
                charSearch && archivedCharacters.length > 0
                  ? `No archived characters matching "${charSearch}"`
                  : `Unlinked characters stay here for ${ARCHIVE_DAYS} days, ready to restore.`
              }
            />
          ) : (
            <EmptyState
              icon={<FaUserAlt size={24} />}
              message={charSearch ? `No characters matching "${charSearch}"` : "No characters found"}
            />
          )
        }
        batchBar={
          !archived && (
            <BatchPopup
              count={selChars.size}
              onDelete={batchDeleteChars}
              unlink
              onClear={() => setSelChars(new Set())}
            />
          )
        }
        pagination={
          archived ? (
            <Pagination
              page={archPage}
              total={filteredArchived.length}
              pageCount={archPageCount}
              onPrev={() => setArchPage((p) => p - 1)}
              onNext={() => setArchPage((p) => p + 1)}
            />
          ) : (
            <Pagination
              page={charPage}
              total={filteredChars.length}
              pageCount={charPageCount}
              onPrev={() => setCharPage((p) => p - 1)}
              onNext={() => setCharPage((p) => p + 1)}
            />
          )
        }
      >
        {archived ? (
          <table className="w-full table-auto min-w-[700px]">
            <SortableHead
              theadClassName="sticky top-0 bg-panel z-sticky"
              cols={[
                { label: "Name",         field: "name", className: ARCHIVED_CELL },
                { label: "Owner",        field: "ownerName", className: ARCHIVED_CELL },
                { label: "Member Since", field: "memberSince", className: ARCHIVED_CELL },
                { label: "Scores",       field: "scoreCount", className: ARCHIVED_CELL },
                { label: "Unlinked",     field: "unlinkedAt", className: ARCHIVED_CELL },
                { label: "Removed In",   field: "daysLeft", className: ARCHIVED_CELL },
              ]}
              sort={archSort}
              onSort={(f) => { toggleSort(archSort, f, setArchSort); setArchPage(1); }}
            />
            <tbody>
              {pagedArchived.map((row) => (
                <tr key={row.id} className={rowClass()}>
                  <td className="px-6 py-4 text-sm text-accent">{row.name}</td>
                  <td className="px-6 py-4 text-sm">
                    {row.ownerName && <p className="text-tertiary">{row.ownerName}</p>}
                    {row.ownerId ? (
                      <span className="text-xs text-tertiary/50"><CopyId id={row.ownerId} /></span>
                    ) : (
                      <span className="text-xs text-tertiary/50">Unknown</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm text-tertiary">{row.memberSince ?? "Unknown"}</td>
                  <td className="px-6 py-4 text-sm text-tertiary">{row.scoreCount}</td>
                  <td className="px-6 py-4 text-sm text-tertiary">{dayjs(row.unlinkedAt).format("MMM DD, YYYY")}</td>
                  {/* The last week is when somebody has to act on it */}
                  <td className={cn("px-6 py-4 text-sm", row.daysLeft <= 7 ? "text-accent" : "text-tertiary")}>
                    {row.daysLeft} {row.daysLeft === 1 ? "day" : "days"}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        variant="success"
                        onClick={() => restoreCharacter(row)}
                        aria-label={`Restore ${row.name}`}
                        className="hit-area"
                        icon={<FaUndo size={10} />}
                      >
                        Restore
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full table-auto min-w-[700px]">
            <SortableHead
              theadClassName="sticky top-0 bg-panel z-sticky"
              cols={[
                { label: "Name",          field: "name"              },
                { label: "Discord ID",    field: "userId"            },
                { label: "Member Since",  field: "memberSince"       },
                { label: "Participation", field: "participationRate" },
              ]}
              sort={charSort}
              onSort={(f) => { toggleSort(charSort, f, setCharSort); setCharPage(1); }}
              onSelectAll={() => toggleAll(pagedChars.map((c) => `${c.userId}|${c.name}`), selChars, setSelChars)}
              allSelected={pagedChars.length > 0 && pagedChars.every((c) => selChars.has(`${c.userId}|${c.name}`))}
              someSelected={pagedChars.some((c) => selChars.has(`${c.userId}|${c.name}`))}
            />
            <tbody>
              {pagedChars.map((char) => {
                const open = openRowProps(() => openCharDetail(char));
                return (
                <tr
                  key={`${char.userId}-${char.name}`}
                  {...open}
                  className={cn(rowClass({ ticked: selChars.has(`${char.userId}|${char.name}`) }), open.className)}
                >
                  <td className="pl-4 md:pl-6 pr-2 py-4" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selChars.has(`${char.userId}|${char.name}`)}
                      onChange={() => toggleSel(selChars, `${char.userId}|${char.name}`, setSelChars)}
                    />
                  </td>
                  <td className="px-4 md:px-6 py-4 text-sm text-accent">{char.name}</td>
                  <td className="px-4 md:px-6 py-4 text-xs text-tertiary/50 font-mono">
                    <CopyId id={char.userId} />
                  </td>
                  <td className="px-4 md:px-6 py-4 text-sm text-tertiary">{char.memberSince}</td>
                  <td className="px-4 md:px-6 py-4 text-sm">
                    <span className={cn(char.participationRate === 100 && "text-accent")}>
                      {char.participationRate}%
                    </span>
                    <span className="text-tertiary/50 ml-1 text-xs">
                      ({char.scores.filter((s) => s.score > 0).length}/{char.scores.length})
                    </span>
                  </td>
                  <RowActions
                    deleteKind="unlink"
                    onDelete={() => setUnlinkModal({ isOpen: true, char })}
                  />
                </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </ListPanel>

      <LinkCharacterModal isOpen={linkModalOpen} onClose={() => setLinkModalOpen(false)} />
    </>
  );
};
