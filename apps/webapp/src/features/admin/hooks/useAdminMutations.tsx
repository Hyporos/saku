import axios from "axios";
import { useNavigate } from "react-router";
import { ARCHIVE_DAYS, BOT_API } from "../constants";
import { toStoredDate } from "../utils";
import { useNotifications } from "../../../context/notifications";
import { useNotifyError } from "./useNotifyError";
import { usePendingDeletes } from "./usePendingDeletes";
import { exceptionKey, scoreKey, scoreWeek } from "../pendingDeletes";
import { ownerLabel, restoreWording } from "../archived";
import type { ArchivedRow } from "../types";
import type { useDataFetching } from "./useDataFetching";
import type { useTabState } from "./useTabState";
import type { useDetailState } from "./useDetailState";
import type { useModals } from "./useModals";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const scoreUrl = (character: string, date: string) => `${BOT_API}/bot/api/admin/scores/${encodeURIComponent(character)}/${date}`;
const scoreUrlById = (id: string) => `${BOT_API}/bot/api/admin/scores/by-id/${id}`;
const exceptionUrl = (id: string) => `${BOT_API}/bot/api/admin/exceptions/${id}`;

type ScoreRow = { character: string; date: string; id?: string };

// A delete goes by the score's id, so it can only ever remove that row. A row without one goes by name
// and date and holds its week, so a write for that week sends the delete first (flushScoreWeeks).
const scoreDelete = (rows: ScoreRow[]) => ({
  keys: rows.map((r) => scoreKey(r.character, r.date, r.id)),
  urls: rows.map((r) => (r.id ? scoreUrlById(r.id) : scoreUrl(r.character, r.date))),
  weeks: rows.filter((r) => !r.id).map((r) => scoreWeek(r.character, r.date)),
});
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;
const notAllDeleted = (n: number, noun: string) =>
  n === 1
    ? `The ${noun} could not be deleted, so it is back in the list.`
    : `Not every one of the ${count(n, noun)} could be deleted; the ones that failed are back in the list.`;

interface AdminMutationsInput {
  fetched: ReturnType<typeof useDataFetching>;
  tabs: ReturnType<typeof useTabState>;
  detail: ReturnType<typeof useDetailState>;
  modals: ReturnType<typeof useModals>;
  buildCharPath: (charName: string) => string;
  /** Reloads the Archived view, after anything that can add or remove one of its rows. */
  refreshArchived: () => Promise<void>;
}

/** Every admin write: drawer saves, inline edits, renames, transfers, unlinks and deletes. */
export function useAdminMutations({ fetched, tabs, detail, modals, buildCharPath, refreshArchived }: AdminMutationsInput) {
  const navigate = useNavigate();
  const { notify } = useNotifications();
  const notifyError = useNotifyError();
  const { liveUsers, liveCharacters, liveScores, exceptionsData, refreshUsers, refreshExceptions, setHiddenRows } = fetched;
  const { deleteWithUndo, flushScoreWeeks } = usePendingDeletes(setHiddenRows);
  const flushWeeks = (character: string, ...dates: string[]) => flushScoreWeeks(dates.map((d) => scoreWeek(character, d)));
  const {
    selUsers, setSelUsers, selChars, setSelChars, selScores, setSelScores, selExcs, setSelExcs,
    scoreTabInlineEdit, setScoreTabInlineEdit, excInlineEdit, setExcInlineEdit,
  } = tabs;
  const {
    charDetail, setCharDetail, userDetail, setUserDetail, prevContext,
    charEdits, charEditsDirty, setCharEditsDirty, setMemberSinceDirty, setGraphColorDirty,
    scoreInlineEdit, setScoreInlineEdit, selDetailScores, setSelDetailScores, selUserDetailChars, setSelUserDetailChars,
  } = detail;
  const {
    drawer, closeDrawer, confirm, closeModal,
    renameModal, closeRenameModal, unlinkModal, unlinkDeleteSource, closeUnlinkModal,
    transferModal, transferToInput, transferDeleteSource, closeTransferModal,
    batchUnlinkModal, batchUnlinkDeleteSource, openBatchUnlinkModal, closeBatchUnlinkModal,
  } = modals;

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
  // Drawer / CRUD actions

  const handleSave = async () => {
    const { section, mode, data } = drawer;
    try {
      if (section === "characters" && mode === "edit") {
        const memberSince = toStoredDate(String(data.memberSince ?? ""));
        const originalName = data._originalName ?? data.name;
        await axios.patch(`${BOT_API}/bot/api/admin/characters/${data.userId}/${originalName}`, { name: data.name, memberSince, avatar: data.avatar });
        await refreshUsers();
        notify("success", "Character updated");
      } else if (section === "users" && mode === "edit") {
        await axios.patch(`${BOT_API}/bot/api/admin/users/${data.id}`, { graphColor: data.graphColor });
        await refreshUsers();
        notify("success", "Graph color updated");
      } else if (section === "scores") {
        const validCharacter = liveCharacters.some((c) => c.name === String(data.character));
        if (!validCharacter) return;
        await flushWeeks(String(data.character), String(data.date));
        if (mode === "edit") {
          await axios.patch(`${BOT_API}/bot/api/admin/scores/${data.character}/${data.date}`, { score: Number(data.score) });
          notify("success", "Score updated");
        } else {
          await axios.post(`${BOT_API}/bot/api/admin/scores`, { character: data.character, date: data.date, score: Number(data.score) });
          notify("success", "Score created");
        }
        await refreshUsers();
      } else if (section === "exceptions") {
        const validCharacter = liveCharacters.some((c) => c.name === String(data.name));
        if (!validCharacter) return;
        if (mode === "edit") {
          await axios.patch(`${BOT_API}/bot/api/admin/exceptions/${data._id}`, { name: data.name, exception: data.exception });
          notify("success", "Exception updated");
        } else {
          await axios.post(`${BOT_API}/bot/api/admin/exceptions`, { name: data.name, exception: data.exception });
          notify("success", "Exception created");
        }
        await refreshExceptions();
      }
      closeDrawer();
    } catch (e) {
      notifyError(e, "Save failed");
    }
  };

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
  // Save actions (character / user detail)

  const saveCharEdits = async () => {
    if (!charDetail || !charEditsDirty) return;
    try {
      const memberSince = toStoredDate(charEdits.memberSince);
      await axios.patch(`${BOT_API}/bot/api/admin/characters/${charDetail.userId}/${charDetail.name}`, { name: charDetail.name, memberSince, avatar: charEdits.avatar });
      setCharEditsDirty(false);
      setMemberSinceDirty(false);
      await refreshUsers();
      notify("success", "Profile saved");
    } catch (e) { notifyError(e, "Failed to save profile"); }
  };

  const saveMemberSince = async () => {
    if (!charDetail) return;
    try {
      const memberSince = toStoredDate(charEdits.memberSince);
      await axios.patch(`${BOT_API}/bot/api/admin/characters/${charDetail.userId}/${charDetail.name}`, { name: charDetail.name, memberSince, avatar: charEdits.avatar });
      setMemberSinceDirty(false);
      await refreshUsers();
      notify("success", "Member Since saved");
    } catch (e) { notifyError(e, "Failed to update Member Since"); }
  };

  const saveGraphColor = async () => {
    if (!charDetail) return;
    try {
      const memberSince = toStoredDate(charEdits.memberSince);
      await axios.patch(`${BOT_API}/bot/api/admin/characters/${charDetail.userId}/${encodeURIComponent(charDetail.name)}`, {
        name: charDetail.name,
        memberSince,
        avatar: charEdits.avatar,
        graphColor: charEdits.graphColor,
      });
      setGraphColorDirty(false);
      await refreshUsers();
      notify("success", "Graph Color saved");
    } catch (e) { notifyError(e, "Failed to save graph color"); }
  };

  const renameCharacter = async (newName: string) => {
    if (!renameModal.char) return;
    const { name: oldName, userId } = renameModal.char;
    try {
      const wasViewingRenamedChar = charDetail?.name === oldName && charDetail?.userId === userId;
      await axios.patch(`${BOT_API}/bot/api/admin/characters/${userId}/${encodeURIComponent(oldName)}`, {
        name: newName,
      });
      closeRenameModal();
      await refreshUsers(true);
      notify("success", `Renamed to ${newName}`);

      if (wasViewingRenamedChar) {
        setCharDetail((prev) =>
          prev
            ? { ...prev, name: newName }
            : { ...renameModal.char!, name: newName }
        );
        navigate(buildCharPath(newName), { replace: true });
      }
    } catch (e) { notifyError(e, "Rename failed"); }
  };

  const unlinkCharacter = async () => {
    if (!unlinkModal.char) return;
    const { userId, name } = unlinkModal.char;
    try {
      const liveUser = liveUsers.find((u) => u.id === userId);
      const unlinkUsername = liveUser?.username ?? userId;
      const unlinkParams = new URLSearchParams();
      unlinkParams.set("username", unlinkUsername);
      if (unlinkDeleteSource) {
        unlinkParams.set("deleteSource", "true");
      }
      const unlinkQuery = `?${unlinkParams.toString()}`;
      await axios.delete(
        `${BOT_API}/bot/api/admin/characters/${encodeURIComponent(userId)}/${encodeURIComponent(name)}${unlinkQuery}`
      );
      closeUnlinkModal();
      if (charDetail?.name === name && charDetail?.userId === userId) {
        setCharDetail(null);
        navigate(prevContext?.type === "user" ? `/admin/users/${prevContext.userId}` : "/admin/characters");
      }
      await Promise.all([refreshUsers(), refreshArchived()]);
      notify("success", `${name} unlinked`);
    } catch (e) { notifyError(e, "Unlink failed"); }
  };

  const transferCharacter = async () => {
    if (!transferModal.char) return;
    const fromUser = liveUsers.find((u) => u.id === transferModal.char?.userId);
    const toUser = liveUsers.find((u) => u.username === transferToInput);
    if (!toUser) return;
    try {
      const transferredName = transferModal.char.name;
      const transferredFromUserId = transferModal.char.userId;
      const wasViewingTransferredChar =
        charDetail?.name === transferredName &&
        charDetail?.userId === transferredFromUserId;

      await axios.post(`${BOT_API}/bot/api/admin/characters/transfer`, {
        fromUserId: transferModal.char.userId,
        fromUsername: fromUser?.username ?? transferModal.char.userId,
        characterName: transferModal.char.name,
        toUserId: toUser.id,
        toUsername: toUser.username ?? toUser.id,
        deleteSource: transferDeleteSource,
      });
      closeTransferModal();
      await refreshUsers(true);

      if (wasViewingTransferredChar) {
        setCharDetail((prev) =>
          prev && prev.name === transferredName
            ? { ...prev, userId: toUser.id }
            : prev
        );
      }

      notify("success", `${transferModal.char.name} transferred to ${toUser.username ?? toUser.id}`);
    } catch (e) { notifyError(e, "Transfer failed"); }
  };

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
  // Inline save actions

  const inlineSaveScore = async () => {
    if (!scoreInlineEdit || !charDetail) return;
    const { scoreId, origDate, dateValue, scoreValue } = scoreInlineEdit;
    if (!dateValue.trim() || !scoreValue.trim()) return;
    if (dateValue === origDate && Number(scoreValue) === Number(charDetail.scores.find((s) => s.date === origDate)?.score ?? scoreValue)) {
      return;
    }
    try {
      await flushWeeks(charDetail.name, origDate, dateValue);
      if (scoreId) {
        await axios.patch(`${BOT_API}/bot/api/admin/scores/by-id/${scoreId}`, {
          score: Number(scoreValue),
          ...(dateValue !== origDate ? { date: dateValue } : {}),
        });
      } else {
        if (dateValue !== origDate) {
          // New date first: if it fails the original score is still there
          await axios.post(`${BOT_API}/bot/api/admin/scores`, { character: charDetail.name, date: dateValue, score: Number(scoreValue) });
          try {
            await axios.delete(`${BOT_API}/bot/api/admin/scores/${encodeURIComponent(charDetail.name)}/${origDate}`);
          } catch {
            setScoreInlineEdit(null);
            await refreshUsers();
            notify("error", `Saved the score on ${dateValue}, but the one on ${origDate} is still there. Delete it by hand.`, 8000);
            return;
          }
        } else {
          await axios.patch(`${BOT_API}/bot/api/admin/scores/${encodeURIComponent(charDetail.name)}/${origDate}`, { score: Number(scoreValue) });
        }
      }
      setScoreInlineEdit(null);
      await refreshUsers();
      notify("success", "Score updated");
    } catch (e) { notifyError(e, "Failed to update score"); }
  };

  const inlineSaveScoreTab = async () => {
    if (!scoreTabInlineEdit) return;
    const { scoreId, origCharacter, origDate, dateValue, scoreValue } = scoreTabInlineEdit;
    if (!dateValue.trim() || !scoreValue.trim()) return;
    const existing = liveScores.find((s) => s.character === origCharacter && s.date === origDate);
    if (dateValue === origDate && Number(scoreValue) === Number(existing?.score ?? scoreValue)) {
      return;
    }
    try {
      await flushWeeks(origCharacter, origDate, dateValue);
      if (scoreId) {
        await axios.patch(`${BOT_API}/bot/api/admin/scores/by-id/${scoreId}`, {
          score: Number(scoreValue),
          ...(dateValue !== origDate ? { date: dateValue } : {}),
        });
      } else {
        if (dateValue !== origDate) {
          // New date first: if it fails the original score is still there
          await axios.post(`${BOT_API}/bot/api/admin/scores`, { character: origCharacter, date: dateValue, score: Number(scoreValue) });
          try {
            await axios.delete(`${BOT_API}/bot/api/admin/scores/${encodeURIComponent(origCharacter)}/${origDate}`);
          } catch {
            setScoreTabInlineEdit(null);
            await refreshUsers();
            notify("error", `Saved the score on ${dateValue}, but the one on ${origDate} is still there. Delete it by hand.`, 8000);
            return;
          }
        } else {
          await axios.patch(`${BOT_API}/bot/api/admin/scores/${encodeURIComponent(origCharacter)}/${origDate}`, { score: Number(scoreValue) });
        }
      }
      setScoreTabInlineEdit(null);
      await refreshUsers();
      notify("success", "Score updated");
    } catch (e) { notifyError(e, "Failed to update score"); }
  };

  const inlineSaveException = async () => {
    if (!excInlineEdit) return;
    const { id, name, exception } = excInlineEdit;
    const existing = exceptionsData.find((e) => e._id === id);
    if (!name.trim()) {
      notify("error", "Character name is required");
      return;
    }
    if (!liveCharacters.some((c) => c.name === name.trim())) {
      notify("error", "Select a valid character name");
      return;
    }
    if (existing && existing.name === name.trim() && existing.exception === exception) {
      return;
    }
    try {
      await axios.patch(`${BOT_API}/bot/api/admin/exceptions/${id}`, { name, exception });
      setExcInlineEdit(null);
      await refreshExceptions();
      notify("success", "Exception updated");
    } catch (e) { notifyError(e, "Failed to update exception"); }
  };

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
  // Delete actions

  const deleteCharacter = (userId: string, name: string, label: "unlink" | "delete" = "unlink") =>
    confirm({
      variant: "sensitive",
      confirmWord: label,
      title: <span>{label === "delete" ? "Delete" : "Unlink"} <span className="text-danger-text">{name}</span>?</span>,
      description: `This removes the character from its owner. It is kept under Characters, Archived, scores included, and can be restored there for ${ARCHIVE_DAYS} days.`,
      onConfirm: async () => {
        try {
          await axios.delete(`${BOT_API}/bot/api/admin/characters/${userId}/${name}`);
          await Promise.all([refreshUsers(), refreshArchived()]);
          if (charDetail?.name === name && charDetail?.userId === userId) {
            setCharDetail(null);
            navigate(prevContext?.type === "user" ? `/admin/users/${prevContext.userId}` : "/admin/characters");
          }
          notify("success", `${name} ${label === "delete" ? "deleted" : "unlinked"}`);
        } catch (e) { notifyError(e, "Delete failed"); }
        closeModal();
      },
    });

  const deleteUser = (userId: string, username?: string | null) =>
    confirm({
      variant: "sensitive",
      title: <span>Delete <span className="text-danger-text">{username ?? userId}</span>?</span>,
      // The bot keeps a copy of each character first (Characters, Archived), so only the user record is gone for good
      description: `This removes the user for good. Each of their characters, scores included, is kept under Characters, Archived, and can be restored there for ${ARCHIVE_DAYS} days.`,
      onConfirm: async () => {
        try {
          await axios.delete(`${BOT_API}/bot/api/admin/users/${userId}`, {
            params: { username: username ?? undefined },
          });
          await Promise.all([refreshUsers(), refreshArchived()]);
          setUserDetail(null);
          setCharDetail(null);
          navigate("/admin/users");
          notify("success", `${username ?? "User"} deleted. Their characters can be restored from Archived for ${ARCHIVE_DAYS} days.`);
        } catch (e) { notifyError(e, "Delete failed"); }
        closeModal();
      },
    });

  // Scores and exceptions take nothing else with them: they go at once with an Undo toast. Users and
  // characters take their scores along, so those keep the confirm dialog.
  const deleteScore = (character: string, date: string, scoreId?: string) =>
    deleteWithUndo({
      ...scoreDelete([{ character, date, id: scoreId }]),
      done: "Score deleted",
      failed: `The score for ${character} on ${date} could not be deleted, so it is back in the list.`,
      refresh: refreshUsers,
    });

  const deleteException = (id: string, name: string) =>
    deleteWithUndo({
      keys: [exceptionKey(id)],
      urls: [exceptionUrl(id)],
      done: `Exception for ${name} deleted`,
      failed: `The exception for ${name} could not be deleted, so it is back in the list.`,
      refresh: refreshExceptions,
    });

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
  // Batch delete actions

  const batchDeleteDetailScores = () => {
    const name = charDetail!.name;
    const dates = [...selDetailScores];
    // The open character's scores as the list holds them now, so each row goes by its id
    const ids = new Map(
      (liveCharacters.find((c) => c.name === name && c.userId === charDetail!.userId) ?? charDetail!).scores.map((s) => [s.date, s._id])
    );
    setSelDetailScores(new Set());
    deleteWithUndo({
      ...scoreDelete(dates.map((date) => ({ character: name, date, id: ids.get(date) }))),
      done: `${count(dates.length, "score")} deleted`,
      failed: notAllDeleted(dates.length, "score"),
      refresh: refreshUsers,
    });
  };

  const batchDeleteUserDetailChars = () => openBatchUnlinkModal("user-detail");

  const batchDeleteUsers = () =>
    confirm({
      variant: "sensitive",
      title: `Delete ${selUsers.size} user${selUsers.size > 1 ? "s" : ""}`,
      description: `This removes the selected users for good. Each of their characters, scores included, is kept under Characters, Archived, and can be restored there for ${ARCHIVE_DAYS} days.`,
      onConfirm: async () => {
        try {
          await Promise.all(
            [...selUsers].map((id) => {
              const selectedUser = liveUsers.find((u) => u.id === id);
              return axios.delete(`${BOT_API}/bot/api/admin/users/${id}`, {
                params: { username: selectedUser?.username ?? undefined },
              });
            })
          );
          setSelUsers(new Set());
          await Promise.all([refreshUsers(), refreshArchived()]);
          notify("success", `${selUsers.size} user${selUsers.size !== 1 ? "s" : ""} deleted. Their characters can be restored from Archived for ${ARCHIVE_DAYS} days.`);
        } catch (e) { notifyError(e, "Batch delete failed"); }
        closeModal();
      },
    });

  const batchDeleteChars = () => openBatchUnlinkModal("characters-tab");

  const confirmBatchUnlink = async () => {
    try {
      if (batchUnlinkModal.target === "user-detail") {
        const uid = userDetail!._id;
        const liveUser = liveUsers.find((u) => u.id === uid);
        await axios.delete(`${BOT_API}/bot/api/admin/characters/batch`, {
          data: {
            userId: uid,
            names: [...selUserDetailChars],
            deleteSource: batchUnlinkDeleteSource,
            username: liveUser?.username ?? uid,
          },
        });
        setSelUserDetailChars(new Set());
        if (batchUnlinkDeleteSource) {
          setUserDetail(null);
          navigate("/admin/users");
        }
        await Promise.all([refreshUsers(), refreshArchived()]);
        notify("success", `${selUserDetailChars.size} character${selUserDetailChars.size !== 1 ? "s" : ""} unlinked`);
      } else {
        // Group selected chars by userId (key format: "userId|charName")
        const byUser = new Map<string, string[]>();
        for (const key of selChars) {
          const idx = key.indexOf("|");
          if (idx === -1) continue;
          const uid = key.slice(0, idx);
          const name = key.slice(idx + 1);
          if (!byUser.has(uid)) byUser.set(uid, []);
          byUser.get(uid)!.push(name);
        }
        const totalCount = selChars.size;
        await Promise.all(
          [...byUser.entries()].map(([uid, names]) => {
            const liveUser = liveUsers.find((u) => u.id === uid);
            return axios.delete(`${BOT_API}/bot/api/admin/characters/batch`, {
              data: {
                userId: uid,
                names,
                deleteSource: batchUnlinkDeleteSource,
                username: liveUser?.username ?? uid,
              },
            });
          })
        );
        setSelChars(new Set());
        await Promise.all([refreshUsers(), refreshArchived()]);
        notify("success", `${totalCount} character${totalCount !== 1 ? "s" : ""} unlinked`);
      }
    } catch (e) { notifyError(e, "Batch unlink failed"); }
    closeBatchUnlinkModal();
  };

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
  // Restore, the Archived view's row action, asked and answered in /character restore's words

  const restoreCharacter = (row: ArchivedRow) => {
    const wording = restoreWording(row);
    confirm({
      variant: "confirm",
      colorVariant: "primary",
      title: <span>Restore <span className="text-accent">{row.name}</span> to {ownerLabel(row)}?</span>,
      description: wording.details,
      confirmLabel: "Restore",
      onConfirm: async () => {
        try {
          const { data } = await axios.post<{ scoreCount?: number }>(
            `${BOT_API}/bot/api/admin/archived-characters/${encodeURIComponent(row.name)}/restore`
          );
          await Promise.all([refreshUsers(), refreshArchived()]);
          notify("success", wording.done(data?.scoreCount ?? row.scoreCount));
        } catch (e) { notifyError(e, "Restore failed"); }
        closeModal();
      },
    });
  };

  const batchDeleteScores = () => {
    const ids = new Map(liveScores.map((s) => [`${s.character}|${s.date}`, s._id]));
    const rows = [...selScores].map((key) => {
      const sepIdx = key.lastIndexOf("|");
      return { character: key.slice(0, sepIdx), date: key.slice(sepIdx + 1), id: ids.get(key) };
    });
    setSelScores(new Set());
    deleteWithUndo({
      ...scoreDelete(rows),
      done: `${count(rows.length, "score")} deleted`,
      failed: notAllDeleted(rows.length, "score"),
      refresh: refreshUsers,
    });
  };

  const batchDeleteExcs = () => {
    const ids = [...selExcs];
    setSelExcs(new Set());
    deleteWithUndo({
      keys: ids.map(exceptionKey),
      urls: ids.map(exceptionUrl),
      done: `${count(ids.length, "exception")} deleted`,
      failed: notAllDeleted(ids.length, "exception"),
      refresh: refreshExceptions,
    });
  };

  return {
    handleSave, saveCharEdits, saveMemberSince, saveGraphColor,
    renameCharacter, unlinkCharacter, transferCharacter,
    inlineSaveScore, inlineSaveScoreTab, inlineSaveException,
    deleteCharacter, deleteUser, deleteScore, deleteException,
    batchDeleteDetailScores, batchDeleteUserDetailChars, batchDeleteUsers, batchDeleteChars,
    confirmBatchUnlink, batchDeleteScores, batchDeleteExcs, restoreCharacter, flushScoreWeeks,
  };
}
