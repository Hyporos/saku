import { SkeletonRows } from "../../../components/Skeleton";
import { IconArchive, IconUndo, IconUser } from "../../../components/icons";
import { useState } from "react";
import { useSearchParams } from "react-router";
import dayjs from "dayjs";
import { cn } from "../../../lib/utils";
import Checkbox from "../../../components/Checkbox";
import CopyId from "../../../components/CopyId";
import { SortableHead } from "../components/SortableHead";
import { BatchPopup } from "../components/BatchPopup";
import { Pagination } from "../components/Pagination";
import { SectionHeader } from "../components/SectionHeader";
import { SearchInput } from "../components/SearchInput";
import { EmptyState } from "../components/EmptyState";
import { ListPanel } from "../components/ListPanel";
import { RowActionButtons, RowActions } from "../components/RowActions";
import { PhoneDot, PhoneLine, PhoneList, PhoneListHead, PhoneRow, SelectAllLine, SelectAllRow, TABLE_ONLY } from "../components/PhoneList";
import { openRowProps, rowClass } from "../components/rows";
import { ViewSwitch } from "../components/ViewSwitch";
import { LinkCharacterModal } from "../components/LinkCharacterModal";
import { useAdminContext } from "../context";
import { charactersViewFromSearch, plural } from "../archived";
import { ARCHIVE_DAYS } from "../constants";
import { Button } from "../../../components/Button";
import type { CharactersView } from "../types";

const charKey = (c: { userId: string; name: string }) => `${c.userId}|${c.name}`;

// The Sort select on a phone names the columns the table sorts by
const ACTIVE_SORT = [
  { label: "Name", value: "name" },
  { label: "Discord ID", value: "userId" },
  { label: "Member Since", value: "memberSince" },
  { label: "Participation", value: "participationRate" },
];
const ARCHIVED_SORT = [
  { label: "Name", value: "name" },
  { label: "Owner", value: "ownerName" },
  { label: "Member Since", value: "memberSince" },
  { label: "Scores", value: "scoreCount" },
  { label: "Unlinked", value: "unlinkedAt" },
  { label: "Removed In", value: "daysLeft" },
];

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

  const pageKeys = pagedChars.map(charKey);
  const matchingKeys = filteredChars.map(charKey);
  const allTicked = pageKeys.length > 0 && pageKeys.every((k) => selChars.has(k));
  const selectPage = () => toggleAll(pageKeys, selChars, setSelChars);
  const selectAll = { pageKeys, matchingKeys, selected: selChars, onSelect: setSelChars };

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

  // Restore in the panel's pink, like Add New (decision 54)
  const restoreButton = (row: (typeof pagedArchived)[number]) => (
    <Button
      size="sm"
      variant="primary"
      onClick={() => restoreCharacter(row)}
      aria-label={`Restore ${row.name}`}
      className="hit-area"
      icon={<IconUndo size="chevron" />}
    >
      Restore
    </Button>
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
              icon={<IconArchive size="state" />}
              message={
                charSearch && archivedCharacters.length > 0
                  ? `No archived characters matching "${charSearch}"`
                  : `Unlinked characters stay here for ${ARCHIVE_DAYS} days, ready to restore.`
              }
            />
          ) : (
            <EmptyState
              icon={<IconUser size="state" />}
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
          <>
          <table className={cn("w-full table-auto min-w-[700px]", TABLE_ONLY)}>
            <SortableHead
              theadClassName="sticky top-0 bg-panel z-sticky"
              cols={[
                { label: "Name",         field: "name" },
                { label: "Owner",        field: "ownerName" },
                { label: "Member Since", field: "memberSince" },
                { label: "Scores",       field: "scoreCount" },
                { label: "Unlinked",     field: "unlinkedAt" },
                { label: "Removed In",   field: "daysLeft" },
              ]}
              sort={archSort}
              onSort={(f) => { toggleSort(archSort, f, setArchSort); setArchPage(1); }}
            />
            <tbody>
              {archivedLoading ? (
                <SkeletonRows actions widths={[3.5, [3.5, 9], 5.25, 1.25, 5.25, 3]} cellClassName="py-[18px]" />
              ) : pagedArchived.map((row) => (
                <tr key={row.id} className={rowClass()}>
                  <td className="px-4 md:px-6 py-4 text-sm text-white">{row.name}</td>
                  <td className="px-4 md:px-6 py-4 text-sm">
                    {row.ownerName && <p className="text-tertiary">{row.ownerName}</p>}
                    {row.ownerId ? (
                      <span className="text-xs text-tertiary/50"><CopyId id={row.ownerId} /></span>
                    ) : (
                      <span className="text-xs text-tertiary/50">Unknown</span>
                    )}
                  </td>
                  <td className="px-4 md:px-6 py-4 text-sm text-tertiary">{row.memberSince ?? "Unknown"}</td>
                  <td className="px-4 md:px-6 py-4 text-sm text-tertiary">{row.scoreCount}</td>
                  <td className="px-4 md:px-6 py-4 text-sm text-tertiary">{dayjs(row.unlinkedAt).format("MMM DD, YYYY")}</td>
                  {/* The last week is when somebody has to act on it */}
                  <td className={cn("px-6 py-4 text-sm", row.daysLeft <= 7 ? "text-accent" : "text-tertiary")}>
                    {row.daysLeft} {row.daysLeft === 1 ? "day" : "days"}
                  </td>
                  <td className="px-4 md:px-6 py-4">
                    <div className="flex justify-end">
                      {restoreButton(row)}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <PhoneList
            head={
              <PhoneListHead
                sortOptions={ARCHIVED_SORT}
                sort={archSort}
                onSort={(next) => { setArchSort(next); setArchPage(1); }}
              />
            }
            loading={archivedLoading}
          >
            {pagedArchived.map((row) => (
              <PhoneRow key={row.id} actions={restoreButton(row)}>
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-sm text-white truncate">{row.name}</span>
                  {row.ownerName ? (
                    <span className="text-sm text-tertiary truncate">{row.ownerName}</span>
                  ) : !row.ownerId && (
                    <span className="text-xs text-tertiary/50">Unknown</span>
                  )}
                </div>
                <PhoneLine className="text-tertiary flex-nowrap whitespace-nowrap">
                  <span>
                    Removed in{" "}
                    <span className={cn(row.daysLeft <= 7 && "text-accent")}>
                      {row.daysLeft} {row.daysLeft === 1 ? "day" : "days"}
                    </span>
                  </span>
                  <PhoneDot />
                  <span>{plural(row.scoreCount, "score")}</span>
                </PhoneLine>
              </PhoneRow>
            ))}
          </PhoneList>
          </>
        ) : (
          <>
          <table className={cn("w-full table-auto min-w-[700px]", TABLE_ONLY)}>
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
              onSelectAll={selectPage}
              allSelected={allTicked}
              someSelected={pageKeys.some((k) => selChars.has(k))}
            />
            <tbody>
              {!usersLoading && <SelectAllRow colSpan={6} {...selectAll} />}
              {usersLoading ? <SkeletonRows select actions widths={[3.5, 9, 5.25, 4.5]} /> : pagedChars.map((char) => {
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
          <PhoneList
            head={
              <PhoneListHead
                select={{ checked: allTicked, indeterminate: !allTicked && pageKeys.some((k) => selChars.has(k)), onChange: selectPage }}
                sortOptions={ACTIVE_SORT}
                sort={charSort}
                onSort={(next) => { setCharSort(next); setCharPage(1); }}
              />
            }
            line={!usersLoading && <SelectAllLine {...selectAll} />}
            loading={usersLoading}
            loadingLines={2}
            loadingSelect
          >
            {pagedChars.map((char) => (
              <PhoneRow
                key={charKey(char)}
                ticked={selChars.has(charKey(char))}
                onOpen={() => openCharDetail(char)}
                lead={<Checkbox checked={selChars.has(charKey(char))} onChange={() => toggleSel(selChars, charKey(char), setSelChars)} />}
                actions={<RowActionButtons deleteKind="unlink" onDelete={() => setUnlinkModal({ isOpen: true, char })} />}
              >
                <span className="text-sm text-accent truncate">{char.name}</span>
                <PhoneLine><CopyId id={char.userId} /></PhoneLine>
                <PhoneLine>
                  <span>{char.memberSince}</span>
                  <PhoneDot />
                  <span>
                    <span className={cn(char.participationRate === 100 && "text-accent")}>{char.participationRate}%</span>{" "}
                    ({char.scores.filter((s) => s.score > 0).length}/{char.scores.length})
                  </span>
                </PhoneLine>
              </PhoneRow>
            ))}
          </PhoneList>
          </>
        )}
      </ListPanel>

      <LinkCharacterModal isOpen={linkModalOpen} onClose={() => setLinkModalOpen(false)} />
    </>
  );
};
