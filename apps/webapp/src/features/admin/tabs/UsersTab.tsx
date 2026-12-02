import { SkeletonRows } from "../../../components/Skeleton";
import { IconUsers } from "../../../components/icons";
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
import { PhoneLine, PhoneList, PhoneListHead, PhoneRow, SelectAllLine, SelectAllRow, TABLE_ONLY } from "../components/PhoneList";
import { useAdminContext } from "../context";
import { cn } from "../../../lib/utils";
import { openRowProps, rowClass } from "../components/rows";

const USER_SORT = [
  { label: "User", value: "username" },
  { label: "Discord ID", value: "id" },
  { label: "Characters", value: "characterCount" },
];

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export const UsersTab = () => {
  const {
    usersLoading, usersError, refreshUsers, filteredUsers, pagedUsers, userPageCount,
    userSearch, setUserSearch, userPage, setUserPage,
    userSort, setUserSort, selUsers, setSelUsers,
    userData, openUserDetail, batchDeleteUsers, deleteUser,
    toggleSort, toggleSel, toggleAll,
  } = useAdminContext();

  const pageKeys = pagedUsers.map((u) => u.id);
  const matchingKeys = filteredUsers.map((u) => u.id);
  const allTicked = pageKeys.length > 0 && pageKeys.every((k) => selUsers.has(k));
  const selectPage = () => toggleAll(pageKeys, selUsers, setSelUsers);
  const selectAll = { pageKeys, matchingKeys, selected: selUsers, onSelect: setSelUsers };
  const openUser = (id: string) => {
    const found = userData.find((u) => u._id === id);
    if (found) openUserDetail(found);
  };

  return (
    <ListPanel
      header={<SectionHeader title="Users" count={filteredUsers.length} loading={usersLoading} canCreate={false} />}
      filter={
        <SearchInput
          value={userSearch}
          onChange={(v) => { setUserSearch(v); setUserPage(1); }}
          placeholder="Filter by username or Discord ID..."
        />
      }
      loading={usersLoading}
      error={usersError}
      onRetry={() => refreshUsers()}
      isEmpty={pagedUsers.length === 0}
      empty={
        <EmptyState
          icon={<IconUsers size="state" />}
          message={userSearch ? `No users matching "${userSearch}"` : "No users found"}
        />
      }
      batchBar={
        <BatchPopup
          count={selUsers.size}
          onDelete={batchDeleteUsers}
          onClear={() => setSelUsers(new Set())}
        />
      }
      pagination={
        <Pagination
          page={userPage}
          total={filteredUsers.length}
          pageCount={userPageCount}
          onPrev={() => setUserPage((p) => p - 1)}
          onNext={() => setUserPage((p) => p + 1)}
        />
      }
    >
      <table className={cn("w-full table-auto min-w-[580px]", TABLE_ONLY)}>
        <SortableHead
          theadClassName="sticky top-0 bg-panel z-sticky"
          cols={[
            { label: "User",       field: "username"       },
            { label: "Discord ID", field: "id"             },
            { label: "Characters", field: "characterCount" },
          ]}
          sort={userSort}
          onSort={(f) => { toggleSort(userSort, f, setUserSort); setUserPage(1); }}
          onSelectAll={selectPage}
          allSelected={allTicked}
          someSelected={pageKeys.some((k) => selUsers.has(k))}
        />
        <tbody>
          {!usersLoading && <SelectAllRow colSpan={5} {...selectAll} />}
          {usersLoading ? <SkeletonRows select actions widths={[5, 9, 4.5]} /> : pagedUsers.map((user) => {
            const open = openRowProps(() => openUser(user.id));
            return (
            <tr
              key={user.id}
              {...open}
              className={cn(rowClass({ ticked: selUsers.has(user.id) }), open.className)}
            >
              <td className="pl-4 md:pl-6 pr-2 py-4" onClick={(e) => e.stopPropagation()}>
                <Checkbox
                  checked={selUsers.has(user.id)}
                  onChange={() => toggleSel(selUsers, user.id, setSelUsers)}
                />
              </td>
              <td className="px-4 md:px-6 py-4">
                <div className="flex items-center gap-2">
                  <p className="text-sm text-accent">{user.username ?? "Unknown"}</p>
                  {user.nickname && <p className="text-xs text-tertiary-heading">{user.nickname}</p>}
                </div>
              </td>
              <td className="px-4 md:px-6 py-4 text-xs text-tertiary/50 font-mono">
                <CopyId id={user.id} />
              </td>
              <td className="px-4 md:px-6 py-4 text-sm">
                <span className="text-accent">{user.characterCount}</span>
                <span className="text-tertiary"> linked</span>
              </td>
              <RowActions
                onDelete={() => deleteUser(user.id, user.username)}
              />
            </tr>
            );
          })}
        </tbody>
      </table>
      <PhoneList
        head={
          <PhoneListHead
            select={{ checked: allTicked, indeterminate: !allTicked && pageKeys.some((k) => selUsers.has(k)), onChange: selectPage }}
            sortOptions={USER_SORT}
            sort={userSort}
            onSort={(next) => { setUserSort(next); setUserPage(1); }}
          />
        }
        line={!usersLoading && <SelectAllLine {...selectAll} />}
        loading={usersLoading}
        loadingLines={2}
        loadingSelect
      >
        {pagedUsers.map((user) => (
          <PhoneRow
            key={user.id}
            ticked={selUsers.has(user.id)}
            onOpen={() => openUser(user.id)}
            lead={<Checkbox checked={selUsers.has(user.id)} onChange={() => toggleSel(selUsers, user.id, setSelUsers)} />}
            actions={<RowActionButtons onDelete={() => deleteUser(user.id, user.username)} />}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm text-accent truncate">{user.username ?? "Unknown"}</span>
              {user.nickname && <span className="text-xs text-tertiary-heading truncate">{user.nickname}</span>}
            </div>
            <PhoneLine><CopyId id={user.id} /></PhoneLine>
            <PhoneLine>
              <span><span className="text-accent">{user.characterCount}</span> linked</span>
            </PhoneLine>
          </PhoneRow>
        ))}
      </PhoneList>
    </ListPanel>
  );
};
