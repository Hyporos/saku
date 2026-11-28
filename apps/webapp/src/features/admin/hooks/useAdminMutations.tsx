import axios from "axios";
import { useNavigate } from "react-router-dom";
import { BOT_API } from "../constants";
import { toStoredDate } from "../utils";
import { useNotifications } from "../../../context/notifications";
import { useNotifyError } from "./useNotifyError";
import type { useDataFetching } from "./useDataFetching";
import type { useTabState } from "./useTabState";
import type { useDetailState } from "./useDetailState";
import type { useModals } from "./useModals";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

interface AdminMutationsInput {
  fetched: ReturnType<typeof useDataFetching>;
  tabs: ReturnType<typeof useTabState>;
  detail: ReturnType<typeof useDetailState>;
  modals: ReturnType<typeof useModals>;
  buildCharPath: (charName: string) => string;
}

/** Every admin write: drawer saves, inline edits, renames, transfers, unlinks and deletes. */
export function useAdminMutations({ fetched, tabs, detail, modals, buildCharPath }: AdminMutationsInput) {
  const navigate = useNavigate();
  const { notify } = useNotifications();
  const notifyError = useNotifyError();
  const { liveUsers, liveCharacters, liveScores, exceptionsData, refreshUsers, refreshExceptions } = fetched;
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
      await refreshUsers();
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
      title: <span>{label === "delete" ? "Delete" : "Unlink"} <span className="text-danger">{name}</span>?</span>,
      description: "This will permanently remove the character and all of their scores.",
      onConfirm: async () => {
        try {
          await axios.delete(`${BOT_API}/bot/api/admin/characters/${userId}/${name}`);
          await refreshUsers();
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
      title: <span>Delete <span className="text-danger">{username ?? userId}</span>?</span>,
      description: "This will permanently remove the user and all of their linked characters and scores.",
      onConfirm: async () => {
        try {
          await axios.delete(`${BOT_API}/bot/api/admin/users/${userId}`, {
            params: { username: username ?? undefined },
          });
          await refreshUsers();
          setUserDetail(null);
          setCharDetail(null);
          navigate("/admin/users");
          notify("success", `${username ?? "User"} deleted`);
        } catch (e) { notifyError(e, "Delete failed"); }
        closeModal();
      },
    });

  const deleteScore = (character: string, date: string, scoreId?: string) =>
    confirm({
      variant: "confirm",
      confirmDanger: true,
      title: "Delete score",
      description: `Delete the score for ${character} on ${date}?`,
      onConfirm: async () => {
        try {
          if (scoreId) {
            await axios.delete(`${BOT_API}/bot/api/admin/scores/by-id/${scoreId}`);
          } else {
            await axios.delete(`${BOT_API}/bot/api/admin/scores/${character}/${date}`);
          }
          await refreshUsers();
          notify("success", "Score deleted");
        } catch (e) { notifyError(e, "Delete failed"); }
        closeModal();
      },
    });

  const deleteException = (id: string, name: string) =>
    confirm({
      variant: "confirm",
      confirmDanger: true,
      title: "Delete exception",
      description: `Delete the exception for ${name}?`,
      onConfirm: async () => {
        try {
          await axios.delete(`${BOT_API}/bot/api/admin/exceptions/${id}`);
          await refreshExceptions();
          notify("success", `Exception for ${name} deleted`);
        } catch (e) { notifyError(e, "Delete failed"); }
        closeModal();
      },
    });

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
  // Batch delete actions

  const batchDeleteDetailScores = () =>
    confirm({
      variant: "confirm",
      confirmDanger: true,
      title: `Delete ${selDetailScores.size} score${selDetailScores.size > 1 ? "s" : ""}`,
      description: "This will permanently remove the selected scores.",
      onConfirm: async () => {
        try {
          await Promise.all(
            [...selDetailScores].map((date) =>
              axios.delete(`${BOT_API}/bot/api/admin/scores/${encodeURIComponent(charDetail!.name)}/${date}`)
            )
          );
          setSelDetailScores(new Set());
          await refreshUsers();
          notify("success", `${selDetailScores.size} score${selDetailScores.size !== 1 ? "s" : ""} deleted`);
        } catch (e) { notifyError(e, "Batch delete failed"); }
        closeModal();
      },
    });

  const batchDeleteUserDetailChars = () => openBatchUnlinkModal("user-detail");

  const batchDeleteUsers = () =>
    confirm({
      variant: "sensitive",
      title: `Delete ${selUsers.size} user${selUsers.size > 1 ? "s" : ""}`,
      description: "This will permanently remove the selected users and all of their linked characters and scores.",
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
          await refreshUsers();
          notify("success", `${selUsers.size} user${selUsers.size !== 1 ? "s" : ""} deleted`);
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
        await refreshUsers();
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
        await refreshUsers();
        notify("success", `${totalCount} character${totalCount !== 1 ? "s" : ""} unlinked`);
      }
    } catch (e) { notifyError(e, "Batch unlink failed"); }
    closeBatchUnlinkModal();
  };

  const batchDeleteScores = () =>
    confirm({
      variant: "confirm",
      confirmDanger: true,
      title: `Delete ${selScores.size} score${selScores.size > 1 ? "s" : ""}`,
      description: "This will permanently remove the selected scores.",
      onConfirm: async () => {
        try {
          await Promise.all(
            [...selScores].map((key) => {
              const sepIdx = key.lastIndexOf("|");
              const character = key.slice(0, sepIdx);
              const date = key.slice(sepIdx + 1);
              return axios.delete(`${BOT_API}/bot/api/admin/scores/${character}/${date}`);
            })
          );
          setSelScores(new Set());
          await refreshUsers();
          notify("success", `${selScores.size} score${selScores.size !== 1 ? "s" : ""} deleted`);
        } catch (e) { notifyError(e, "Batch delete failed"); }
        closeModal();
      },
    });

  const batchDeleteExcs = () =>
    confirm({
      variant: "confirm",
      confirmDanger: true,
      title: `Delete ${selExcs.size} exception${selExcs.size > 1 ? "s" : ""}`,
      description: "This will permanently remove the selected exceptions.",
      onConfirm: async () => {
        try {
          await Promise.all([...selExcs].map((id) => axios.delete(`${BOT_API}/bot/api/admin/exceptions/${id}`)));
          setSelExcs(new Set());
          await refreshExceptions();
          notify("success", `${selExcs.size} exception${selExcs.size !== 1 ? "s" : ""} deleted`);
        } catch (e) { notifyError(e, "Batch delete failed"); }
        closeModal();
      },
    });

  return {
    handleSave, saveCharEdits, saveMemberSince, saveGraphColor,
    renameCharacter, unlinkCharacter, transferCharacter,
    inlineSaveScore, inlineSaveScoreTab, inlineSaveException,
    deleteCharacter, deleteUser, deleteScore, deleteException,
    batchDeleteDetailScores, batchDeleteUserDetailChars, batchDeleteUsers, batchDeleteChars,
    confirmBatchUnlink, batchDeleteScores, batchDeleteExcs,
  };
}
