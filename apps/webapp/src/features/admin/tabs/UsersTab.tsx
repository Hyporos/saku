import { FaUsers } from "react-icons/fa";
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
import { useAdminContext } from "../context";
import { cn } from "../../../lib/utils";
import { openRowProps, rowClass } from "../components/rows";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export const UsersTab = () => {
  const {
    usersLoading, usersError, refreshUsers, filteredUsers, pagedUsers, userPageCount,
    userSearch, setUserSearch, userPage, setUserPage,
    userSort, setUserSort, selUsers, setSelUsers,
    userData, openUserDetail, batchDeleteUsers, deleteUser,
    toggleSort, toggleSel, toggleAll,
  } = useAdminContext();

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
          icon={<FaUsers size={24} />}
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
      <table className="w-full table-auto min-w-[580px]">
        <SortableHead
          theadClassName="sticky top-0 bg-panel z-sticky"
          cols={[
            { label: "User",       field: "username"       },
            { label: "Discord ID", field: "id"             },
            { label: "Characters", field: "characterCount" },
          ]}
          sort={userSort}
          onSort={(f) => { toggleSort(userSort, f, setUserSort); setUserPage(1); }}
          onSelectAll={() => toggleAll(pagedUsers.map((u) => u.id), selUsers, setSelUsers)}
          allSelected={pagedUsers.length > 0 && pagedUsers.every((u) => selUsers.has(u.id))}
          someSelected={pagedUsers.some((u) => selUsers.has(u.id))}
        />
        <tbody>
          {pagedUsers.map((user) => {
            const open = openRowProps(() => {
              const found = userData.find((u) => u._id === user.id);
              if (found) openUserDetail(found);
            });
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
                  <p className="text-sm text-white">{user.username ?? "Unknown"}</p>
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
    </ListPanel>
  );
};
