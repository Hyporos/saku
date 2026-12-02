import { IconShield, IconTrash, IconUser } from "../../../components/icons";
import { cn } from "../../../lib/utils";
import dayjs from "dayjs";
import Checkbox from "../../../components/Checkbox";
import CopyId from "../../../components/CopyId";
import { DetailHeader } from "../components/DetailHeader";
import { SortableHead } from "../components/SortableHead";
import { BatchPopup } from "../components/BatchPopup";
import { RowActionButtons, RowActions } from "../components/RowActions";
import { PhoneDot, PhoneLine, PhoneList, PhoneListHead, PhoneRow, TABLE_ONLY } from "../components/PhoneList";
import { useAdminContext } from "../context";
import { plural } from "../archived";
import Divider from "../../../components/Divider";
import { SectionHeader } from "../components/SectionHeader";
import { EmptyState } from "../components/EmptyState";
import { DetailBack, DetailFallback } from "../components/DetailFallback";
import { openRowProps, rowClass } from "../components/rows";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// One labelled line of the info card, its label in the Field style
const InfoRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="px-4 md:px-6 py-4 flex items-center gap-4">
    <span className="text-xs text-tertiary uppercase tracking-wide font-medium w-32 shrink-0">{label}</span>
    {children}
  </div>
);

// The Sort select on a phone names the columns the table sorts by
const LINKED_SORT = [
  { label: "Name", value: "name" },
  { label: "Member Since", value: "memberSince" },
  { label: "Participation", value: "participationRate" },
  { label: "Scores", value: "scores" },
];

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export const UserDetail = () => {
  const {
    userDetail, setUserDetail,
    goBackFromTrail,
    userMemberData, userDetailCharSort, setUserDetailCharSort,
    selUserDetailChars, setSelUserDetailChars,
    deleteUser, setUnlinkModal, batchDeleteUserDetailChars,
    openCharDetail,
    toggleSort, toggleSel, toggleAll,
  } = useAdminContext();

  if (!userDetail) return <DetailFallback notFound={{ icon: <IconUser size="state" />, message: "No user found" }} />;

  // Sort characters — derive participation rate per character
  const rawUserChars = userDetail.characters.map((c) => {
    const participated = c.scores.filter((s) => s.score > 0).length;
    const total = c.scores.length;
    return { ...c, participationRate: total > 0 ? Math.round((participated / total) * 100) : 0 };
  });
  const userChars = userDetailCharSort
    ? [...rawUserChars].sort((a, b) => {
        const dir = userDetailCharSort.dir === "asc" ? 1 : -1;
        switch (userDetailCharSort.field) {
          case "name":              return dir * a.name.localeCompare(b.name);
          case "memberSince":       return dir * (dayjs(a.memberSince).valueOf() - dayjs(b.memberSince).valueOf());
          case "participationRate": return dir * (a.participationRate - b.participationRate);
          case "scores":            return dir * (a.scores.length - b.scores.length);
          default:                  return 0;
        }
      })
    : rawUserChars;

  type LinkedChar = (typeof userChars)[number];
  const asDetail = (char: LinkedChar) => ({
    ...char,
    userId: userDetail._id,
    scoreCount: char.scores.length,
    participationRate: char.participationRate,
  });
  const openChar = (char: LinkedChar) => openCharDetail(asDetail(char), userDetail);
  const unlinkChar = (char: LinkedChar) => setUnlinkModal({ isOpen: true, char: asDetail(char) });
  const played = (char: LinkedChar) => char.scores.filter((s) => s.score > 0).length;
  const allTicked = userChars.length > 0 && userChars.every((c) => selUserDetailChars.has(c.name));
  const selectAllChars = () => toggleAll(userChars.map((c) => c.name), selUserDetailChars, setSelUserDetailChars);

  return (
    <div className="flex flex-col gap-6">
      <DetailBack onBack={() => { setUserDetail(null); goBackFromTrail(); }} />

      <DetailHeader
        picture={{ src: userDetail.avatarUrl ?? null, alt: userDetail.username ?? "", shape: "round" }}
        name={<h2 className="text-xl font-medium truncate">{userDetail.username ?? "Unknown User"}</h2>}
        line={userDetail.nickname}
        actions={[
          { label: "Delete", icon: <IconTrash size="button" />, danger: true, onClick: () => deleteUser(userDetail._id, userDetail.username) },
        ]}
      />

      {/* Condensed info */}
      <div className="bg-panel rounded-panel divide-y divide-tertiary/[6%]">
        <InfoRow label="Discord ID">
          <span className="text-xs text-tertiary/50"><CopyId id={userDetail._id} /></span>
        </InfoRow>
        <InfoRow label="Role">
          <div className="flex items-center gap-1.5 text-sm text-tertiary">
            {(userMemberData?.role ?? userDetail.role) === "bee" ? (
              <IconShield size="button" className="text-tertiary-heading" />
            ) : (
              <IconUser size="button" className="text-tertiary-heading" />
            )}
            <span className="capitalize">{userMemberData?.role ?? userDetail.role ?? "—"}</span>
          </div>
        </InfoRow>
        <InfoRow label="Member Since">
          <span className="text-sm text-tertiary">
            {(userMemberData?.joinedAt ?? userDetail.joinedAt)
              ? dayjs(userMemberData?.joinedAt ?? userDetail.joinedAt).format("MMM DD, YYYY")
              : "—"}
          </span>
        </InfoRow>
        <InfoRow label="Birthday">
          <span className="text-sm text-tertiary">
            {/* Month only, which is all /birthday stores. Set from Discord, not editable here. */}
            {userMemberData?.birthdayMonth
              ? dayjs().month(userMemberData.birthdayMonth - 1).format("MMMM")
              : "—"}
          </span>
        </InfoRow>
      </div>

      {/* Characters table */}
      <div className="bg-panel rounded-panel overflow-visible flex-shrink-0">
        <SectionHeader title="Linked Characters" level="h3" count={rawUserChars.length} canCreate={false} />
        <Divider />
        <BatchPopup
          count={selUserDetailChars.size}
          onDelete={batchDeleteUserDetailChars}
          unlink
          onClear={() => setSelUserDetailChars(new Set())}
        />
        {userChars.length === 0 ? (
          <EmptyState icon={<IconUser size="state" />} message="No characters linked" className="py-12" />
        ) : (
          // The head sticks while the page scrolls where the table fits without its own sideways scroll
          <>
          <div className={cn("overflow-x-auto lg:overflow-visible", TABLE_ONLY)}>
          <table className="w-full table-auto min-w-[600px]">
            <SortableHead
              theadClassName="sticky top-0 bg-panel z-sticky"
              cols={[
                { label: "Name",          field: "name"              },
                { label: "Member Since",  field: "memberSince"       },
                { label: "Participation", field: "participationRate" },
                { label: "Scores",        field: "scores"            },
              ]}
              sort={userDetailCharSort}
              onSort={(f) => toggleSort(userDetailCharSort, f, setUserDetailCharSort)}
              onSelectAll={selectAllChars}
              allSelected={allTicked}
              someSelected={userChars.some((c) => selUserDetailChars.has(c.name))}
            />
            <tbody>
              {userChars.map((char) => {
              const open = openRowProps(() => openChar(char));
              return (
              <tr
                key={char.name}
                {...open}
                className={cn(rowClass({ ticked: selUserDetailChars.has(char.name) }), open.className)}
              >
                <td className="pl-4 md:pl-6 pr-2 py-4" onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={selUserDetailChars.has(char.name)}
                    onChange={() => toggleSel(selUserDetailChars, char.name, setSelUserDetailChars)}
                  />
                </td>
                <td className="px-4 md:px-6 py-4 text-sm text-accent">{char.name}</td>
                <td className="px-4 md:px-6 py-4 text-sm text-tertiary">{char.memberSince}</td>
                <td className="px-4 md:px-6 py-4 text-sm">
                  <span className={cn(char.participationRate === 100 && "text-accent")}>
                    {char.participationRate}%
                  </span>
                  <span className="text-tertiary/50 ml-1 text-xs">
                    ({played(char)}/{char.scores.length})
                  </span>
                </td>
                <td className="px-4 md:px-6 py-4 text-sm">{char.scores.length}</td>
                <RowActions deleteKind="unlink" onDelete={() => unlinkChar(char)} />
              </tr>
              );
              })}
            </tbody>
          </table>
          </div>
          <PhoneList
            head={
              <PhoneListHead
                select={{ checked: allTicked, indeterminate: !allTicked && userChars.some((c) => selUserDetailChars.has(c.name)), onChange: selectAllChars }}
                sortOptions={LINKED_SORT}
                sort={userDetailCharSort}
                onSort={setUserDetailCharSort}
              />
            }
          >
            {userChars.map((char) => (
              <PhoneRow
                key={char.name}
                ticked={selUserDetailChars.has(char.name)}
                onOpen={() => openChar(char)}
                lead={<Checkbox checked={selUserDetailChars.has(char.name)} onChange={() => toggleSel(selUserDetailChars, char.name, setSelUserDetailChars)} />}
                actions={<RowActionButtons deleteKind="unlink" onDelete={() => unlinkChar(char)} />}
              >
                <span className="text-sm text-accent truncate">{char.name}</span>
                <PhoneLine>
                  <span>{char.memberSince}</span>
                  <PhoneDot />
                  <span>
                    <span className={cn(char.participationRate === 100 && "text-accent")}>{char.participationRate}%</span>{" "}
                    ({played(char)}/{char.scores.length})
                  </span>
                  <PhoneDot />
                  <span>{plural(char.scores.length, "score")}</span>
                </PhoneLine>
              </PhoneRow>
            ))}
          </PhoneList>
          </>
        )}
      </div>
    </div>
  );
};
