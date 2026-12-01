import { cn, FIELD_EDGE } from "../../../lib/utils";
import { FaExclamationCircle } from "react-icons/fa";
import Checkbox from "../../../components/Checkbox";
import AutocompleteInput from "../../../components/AutocompleteInput";
import { SortableHead } from "../components/SortableHead";
import { BatchPopup } from "../components/BatchPopup";
import { Pagination } from "../components/Pagination";
import { SectionHeader } from "../components/SectionHeader";
import { SearchInput } from "../components/SearchInput";
import { EmptyState } from "../components/EmptyState";
import { ListPanel } from "../components/ListPanel";
import { RowActions } from "../components/RowActions";
import { rowClass } from "../components/rows";
import { useAdminContext } from "../context";
import { Button } from "../../../components/Button";
import { useBusy } from "../../../hooks/useBusy";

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
          icon={<FaExclamationCircle size={24} />}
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
      <table className="w-full table-auto">
                <SortableHead
                  theadClassName="sticky top-0 bg-panel z-sticky"
                  cols={[
                    { label: "Character", field: "name"      },
                    { label: "Exception", field: "exception" },
                  ]}
                  sort={excSort}
                  onSort={(f) => { toggleSort(excSort, f, setExcSort); setExcPage(1); }}
                  onSelectAll={() => toggleAll(pagedExcs.map((e) => e._id), selExcs, setSelExcs)}
                  allSelected={pagedExcs.length > 0 && pagedExcs.every((e) => selExcs.has(e._id))}
                  someSelected={pagedExcs.some((e) => selExcs.has(e._id))}
                />
              <tbody>
                {pagedExcs.map((exc) => {
                const isEditing = excInlineEdit?.id === exc._id;
                const canConfirm =
                  isEditing &&
                  (excInlineEdit!.name.trim() !== exc.name || excInlineEdit!.exception !== exc.exception);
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
                        <AutocompleteInput
                          value={excInlineEdit!.name}
                          onChange={(v) => setExcInlineEdit((s) => s && { ...s, name: v })}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") saveException();
                            if (e.key === "Escape") setExcInlineEdit(null);
                          }}
                          suggestions={liveCharacters.map((c) => c.name)}
                          className="w-[175px]"
                          inputClassName={cn("w-full bg-background rounded-control px-2 py-1 text-sm text-white transition-colors", FIELD_EDGE)}
                          requireSelection
                          autoFocus
                        />
                      ) : (
                        <Button
                          variant="tertiary"
                          onClick={() => {
                            const c = liveCharacters.find((x) => x.name === exc.name);
                            if (c) openCharDetail(c, undefined, undefined, "exceptions");
                          }}
                          className="h-auto px-0 py-0 border-0 text-accent hover:text-white text-left"
                        >
                          {exc.name}
                        </Button>
                      )}
                    </td>
                    <td className="px-4 md:px-6 py-4 text-sm" onClick={(e) => e.stopPropagation()}>
                      {isEditing ? (
                        <input
                          className={cn("w-[175px] bg-background rounded-control px-2 py-1 text-sm text-white transition-colors", FIELD_EDGE)}
                          value={excInlineEdit!.exception}
                          onChange={(e) => setExcInlineEdit((s) => s && { ...s, exception: e.target.value })}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") saveException();
                            if (e.key === "Escape") setExcInlineEdit(null);
                          }}
                        />
                      ) : (
                        <span className="text-tertiary">{exc.exception}</span>
                      )}
                    </td>
                    <RowActions
                      onEdit={() => setExcInlineEdit({ id: exc._id, name: exc.name, exception: exc.exception })}
                      onDelete={() => deleteException(exc._id, exc.name)}
                      editing={
                        isEditing
                          ? { onSave: saveException, onCancel: () => setExcInlineEdit(null), canSave: canConfirm, saving: savingException, saveLabel: "exception" }
                          : undefined
                      }
                    />
                  </tr>
                );
              })}
              </tbody>
      </table>
    </ListPanel>
  );
};
