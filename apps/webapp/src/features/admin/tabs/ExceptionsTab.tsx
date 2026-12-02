import { SkeletonRows } from "../../../components/Skeleton";
import { IconAlertCircle } from "../../../components/icons";
import { cn, FIELD_EDGE } from "../../../lib/utils";
import Checkbox from "../../../components/Checkbox";
import AutocompleteInput from "../../../components/AutocompleteInput";
import { SortableHead } from "../components/SortableHead";
import { BatchPopup } from "../components/BatchPopup";
import { Pagination } from "../components/Pagination";
import { SectionHeader } from "../components/SectionHeader";
import { SearchInput } from "../components/SearchInput";
import { EmptyState } from "../components/EmptyState";
import { ListPanel } from "../components/ListPanel";
import { RowActionButtons, RowActions } from "../components/RowActions";
import { PhoneLine, PhoneList, PhoneListHead, PhoneRow, SelectAllLine, SelectAllRow, TABLE_ONLY } from "../components/PhoneList";
import { rowClass } from "../components/rows";
import { useAdminContext } from "../context";
import { Button } from "../../../components/Button";
import { useBusy } from "../../../hooks/useBusy";

const EXCEPTION_SORT = [
  { label: "Character", value: "name" },
  { label: "Exception", value: "exception" },
];

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export const ExceptionsTab = () => {
  const {
    exceptionsLoading, exceptionsError, refreshExceptions, filteredExceptions, pagedExcs, excPageCount,
    excSearch, setExcSearch, excPage, setExcPage,
    excSort, setExcSort, selExcs, setSelExcs,
    excInlineEdit, setExcInlineEdit,
    batchDeleteExcs, deleteException, openCharDetail,
    liveCharacters,
    toggleSort, toggleSel, toggleAll,
    inlineSaveException,
  } = useAdminContext();
  const [savingException, runSave] = useBusy();
  const saveException = () => runSave(inlineSaveException);

  const pageKeys = pagedExcs.map((e) => e._id);
  const matchingKeys = filteredExceptions.map((e) => e._id);
  const allTicked = pageKeys.length > 0 && pageKeys.every((k) => selExcs.has(k));
  const selectPage = () => toggleAll(pageKeys, selExcs, setSelExcs);
  const selectAll = { pageKeys, matchingKeys, selected: selExcs, onSelect: setSelExcs };
  const openChar = (name: string) => {
    const c = liveCharacters.find((x) => x.name === name);
    if (c) openCharDetail(c, undefined, undefined, "exceptions");
  };
  const canSave = (exc: (typeof pagedExcs)[number]) =>
    excInlineEdit?.id === exc._id &&
    (excInlineEdit.name.trim() !== exc.name || excInlineEdit.exception !== exc.exception);
  const editProps = (exc: (typeof pagedExcs)[number]) => ({
    onEdit: () => setExcInlineEdit({ id: exc._id, name: exc.name, exception: exc.exception }),
    onDelete: () => deleteException(exc._id, exc.name),
    editing:
      excInlineEdit?.id === exc._id
        ? { onSave: saveException, onCancel: () => setExcInlineEdit(null), canSave: canSave(exc), saving: savingException, saveLabel: "exception" }
        : undefined,
  });
  const nameField = (cls: string) => (
    <AutocompleteInput
      value={excInlineEdit!.name}
      onChange={(v) => setExcInlineEdit((s) => s && { ...s, name: v })}
      onKeyDown={(e) => {
        if (e.key === "Enter") saveException();
        if (e.key === "Escape") setExcInlineEdit(null);
      }}
      suggestions={liveCharacters.map((c) => c.name)}
      className={cls}
      inputClassName={cn("w-full bg-background rounded-control px-2 py-1 text-sm text-white transition-colors", FIELD_EDGE)}
      requireSelection
      autoFocus
    />
  );
  const exceptionField = (cls: string) => (
    <input
      aria-label="Exception"
      className={cn(cls, "bg-background rounded-control px-2 py-1 text-sm text-white transition-colors", FIELD_EDGE)}
      value={excInlineEdit!.exception}
      onChange={(e) => setExcInlineEdit((s) => s && { ...s, exception: e.target.value })}
      onKeyDown={(e) => {
        if (e.key === "Enter") saveException();
        if (e.key === "Escape") setExcInlineEdit(null);
      }}
    />
  );

  return (
    <ListPanel
      header={
        <SectionHeader
          title="Exceptions"
          count={filteredExceptions.length}
          loading={exceptionsLoading}
          createSection="exceptions"
        />
      }
      filter={
        <SearchInput
          value={excSearch}
          onChange={(v) => { setExcSearch(v); setExcPage(1); }}
          placeholder="Filter by character or exception..."
        />
      }
      loading={exceptionsLoading}
      error={exceptionsError}
      onRetry={() => refreshExceptions()}
      isEmpty={pagedExcs.length === 0}
      empty={
        <EmptyState
          icon={<IconAlertCircle size="state" />}
          message={excSearch ? `No exceptions matching "${excSearch}"` : "No exceptions found"}
        />
      }
      batchBar={
        <BatchPopup
          count={selExcs.size}
          onDelete={batchDeleteExcs}
          onClear={() => setSelExcs(new Set())}
        />
      }
      pagination={
        <Pagination
          page={excPage}
          total={filteredExceptions.length}
          pageCount={excPageCount}
          onPrev={() => setExcPage((p) => p - 1)}
          onNext={() => setExcPage((p) => p + 1)}
        />
      }
    >
      <table className={cn("w-full table-auto", TABLE_ONLY)}>
                <SortableHead
                  theadClassName="sticky top-0 bg-panel z-sticky"
                  cols={[
                    { label: "Character", field: "name"      },
                    { label: "Exception", field: "exception" },
                  ]}
                  sort={excSort}
                  onSort={(f) => { toggleSort(excSort, f, setExcSort); setExcPage(1); }}
                  onSelectAll={selectPage}
                  allSelected={allTicked}
                  someSelected={pageKeys.some((k) => selExcs.has(k))}
                />
              <tbody>
                {!exceptionsLoading && <SelectAllRow colSpan={4} {...selectAll} />}
                {exceptionsLoading ? <SkeletonRows select actions widths={[4.75, 4.75]} /> : pagedExcs.map((exc) => {
                const isEditing = excInlineEdit?.id === exc._id;
                return (
                  <tr
                    key={exc._id}
                    className={rowClass({ ticked: selExcs.has(exc._id), editing: isEditing })}
                  >
                    <td className="pl-4 md:pl-6 pr-2 py-4 w-10">
                      <Checkbox
                        checked={selExcs.has(exc._id)}
                        onChange={() => toggleSel(selExcs, exc._id, setSelExcs)}
                      />
                    </td>
                    <td className="px-4 md:px-6 py-4 text-sm" onClick={(e) => e.stopPropagation()}>
                      {isEditing ? (
                        nameField("w-[175px]")
                      ) : (
                        <Button
                          variant="tertiary"
                          onClick={() => openChar(exc.name)}
                          className="h-auto px-0 py-0 border-0 text-accent hover:text-white text-left"
                        >
                          {exc.name}
                        </Button>
                      )}
                    </td>
                    <td className="px-4 md:px-6 py-4 text-sm" onClick={(e) => e.stopPropagation()}>
                      {isEditing ? (
                        exceptionField("w-[175px]")
                      ) : (
                        <span className="text-tertiary">{exc.exception}</span>
                      )}
                    </td>
                    <RowActions {...editProps(exc)} />
                  </tr>
                );
              })}
              </tbody>
      </table>
      <PhoneList
        head={
          <PhoneListHead
            select={{ checked: allTicked, indeterminate: !allTicked && pageKeys.some((k) => selExcs.has(k)), onChange: selectPage }}
            sortOptions={EXCEPTION_SORT}
            sort={excSort}
            onSort={(next) => { setExcSort(next); setExcPage(1); }}
          />
        }
        line={!exceptionsLoading && <SelectAllLine {...selectAll} />}
        loading={exceptionsLoading}
        loadingSelect
      >
        {pagedExcs.map((exc) => {
          const isEditing = excInlineEdit?.id === exc._id;
          return (
            <PhoneRow
              key={exc._id}
              ticked={selExcs.has(exc._id)}
              editing={isEditing}
              lead={<Checkbox checked={selExcs.has(exc._id)} onChange={() => toggleSel(selExcs, exc._id, setSelExcs)} />}
              actions={<RowActionButtons {...editProps(exc)} />}
            >
              {isEditing ? (
                <div className="flex flex-col gap-2" onClick={(e) => e.stopPropagation()}>
                  {nameField("w-full")}
                  {exceptionField("w-full")}
                </div>
              ) : (
                <>
                  <Button
                    variant="tertiary"
                    onClick={() => openChar(exc.name)}
                    className="self-start h-auto px-0 py-0 border-0 text-sm text-accent hover:text-white text-left"
                  >
                    {exc.name}
                  </Button>
                  <PhoneLine>{exc.exception}</PhoneLine>
                </>
              )}
            </PhoneRow>
          );
        })}
      </PhoneList>
    </ListPanel>
  );
};
