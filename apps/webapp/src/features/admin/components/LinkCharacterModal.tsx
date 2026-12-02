import { Bar } from "../../../components/Skeleton";
import { FieldBox } from "../../../components/InvalidMark";
import { IconChevronDown } from "../../../components/icons";
import { useState, useEffect, useMemo, useRef } from "react";
import axios from "axios";
import dayjs from "dayjs";
import { cn } from "../../../lib/utils";
import { useAdminContext } from "../context";
import { inputCls, BOT_API } from "../constants";
import { useNotifications } from "../../../context/notifications";
import DatePicker from "../../../components/DatePicker";
import { Button } from "../../../components/Button";
import Drawer from "../../../components/Drawer";
import { usePresence } from "../../../hooks/usePresence";
import { Field } from "./Field";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

// Discord CDN serves GIF avatars for animated profile pictures — static is enforced server-side via forceStatic

type GuildMember = {
  id: string;
  username: string;
  nickname: string;
  avatarUrl: string;
};

type VerifyState = "idle" | "loading" | "found" | "error";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export const LinkCharacterModal = ({ isOpen, onClose }: Props) => {
  const { refreshUsers, refreshActionLog, refreshArchived, liveCharacters } = useAdminContext();
  const { notify } = useNotifications();

  // Guild members for autocomplete
  const [guildMembers, setGuildMembers] = useState<GuildMember[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [membersError, setMembersError] = useState(false);

  const fetchGuildMembers = () => {
    setMembersLoading(true);
    setMembersError(false);
    axios
      .get<GuildMember[]>(`${BOT_API}/bot/api/admin/guild-members`, { withCredentials: true })
      .then((res) => setGuildMembers(Array.isArray(res.data) ? res.data : []))
      .catch(() => setMembersError(true))
      .finally(() => setMembersLoading(false));
  };

  // Form state
  const [userSearch, setUserSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState<GuildMember | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const picker = usePresence(dropdownOpen, "popover");
  const [charInput, setCharInput] = useState("");
  const [memberSince, setMemberSince] = useState(dayjs().format("YYYY-MM-DD"));
  const [verifyState, setVerifyState] = useState<VerifyState>("idle");
  const [verifiedName, setVerifiedName] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [creating, setCreating] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Auto-focus search input once the list is drawn
  useEffect(() => {
    if (dropdownOpen && picker.mounted) searchInputRef.current?.focus();
  }, [dropdownOpen, picker.mounted]);

  // Fetch guild members on open
  useEffect(() => {
    if (!isOpen) return;
    fetchGuildMembers();
  }, [isOpen]);

  // Reset state on close
  useEffect(() => {
    if (!isOpen) {
      setUserSearch("");
      setSelectedUser(null);
      setDropdownOpen(false);
      setCharInput("");
      setMemberSince(dayjs().format("YYYY-MM-DD"));
      setVerifyState("idle");
      setVerifiedName("");
      setErrorMsg("");
      setCreating(false);
      setGuildMembers([]);
      setMembersError(false);
    }
  }, [isOpen]);

  // Reset verify state on character input change
  useEffect(() => {
    setVerifyState("idle");
    setVerifiedName("");
    setErrorMsg("");
  }, [charInput]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!dropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [dropdownOpen]);

  const filteredMembers = useMemo(() => {
    if (!userSearch.trim()) return guildMembers;
    const q = userSearch.toLowerCase();
    return guildMembers.filter(
      (m) =>
        m.username.toLowerCase().includes(q) ||
        m.nickname.toLowerCase().includes(q) ||
        m.id.includes(q)
    );
  }, [guildMembers, userSearch]);

  const handleSelectUser = (member: GuildMember) => {
    setSelectedUser(member);
    setUserSearch(member.nickname || member.username);
    setDropdownOpen(false);
  };

  const handleVerify = async () => {
    const name = charInput.trim();
    if (!name) return;

    // Check if already linked
    const exists = liveCharacters.some(
      (c) => c.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (exists) {
      setVerifyState("error");
      setErrorMsg("This character is already linked to a user.");
      return;
    }

    setVerifyState("loading");
    try {
      const res = await axios.get(`${BOT_API}/bot/api/rankings/${encodeURIComponent(name)}`);
      const rankedName = res.data?.ranks?.[0]?.characterName ?? res.data?.ranks?.[0]?.character_name ?? name;
      setVerifiedName(rankedName);
      setVerifyState("found");
    } catch {
      setVerifyState("error");
      setErrorMsg("Character not found on MapleStory rankings.");
    }
  };

  const handleCreate = async () => {
    if (!selectedUser || !verifiedName) return;
    setCreating(true);
    try {
      await axios.post(`${BOT_API}/bot/api/admin/characters`, {
        userId: selectedUser.id,
        name: verifiedName,
        memberSince,
        username: selectedUser.username,
      });
      notify("success", `Linked ${verifiedName} to ${selectedUser.nickname || selectedUser.username}`);
      await Promise.all([refreshUsers(true), refreshArchived()]);
      await refreshActionLog();
      onClose();
    } catch (e) {
      if (axios.isAxiosError(e) && e.response?.status === 409) {
        setVerifyState("error");
        setErrorMsg("This character is already linked to a user.");
      } else {
        const ax = e as import("axios").AxiosError<{ error?: string }>;
        notify("error", ax?.response?.data?.error ?? "Failed to link character");
      }
    } finally {
      setCreating(false);
    }
  };

  const canVerify = charInput.trim().length > 0 && verifyState !== "loading" && !!selectedUser;
  // The first field still empty, named as its label reads
  const missingField = !selectedUser ? "Discord User" : !charInput.trim() ? "Character Name" : null;
  const isVerified = verifyState === "found";
  const submitDisabled = isVerified ? creating : !canVerify;

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title="Link Character"
      subtitle="Link a new character for a member of Saku."
      footer={
        <div className="flex flex-col gap-3 w-full">
          {missingField && <p className="text-xs text-tertiary/50">Fill in {missingField} first.</p>}
          <div className="flex gap-3">
            <Button
              variant="primary"
              size="lg"
              disabled={submitDisabled}
              loading={verifyState === "loading" || creating}
              onClick={isVerified ? handleCreate : handleVerify}
              className="flex-1"
            >
              {isVerified ? "Create" : "Verify Name"}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={onClose}
              className="flex-1"
            >
              Cancel
            </Button>
          </div>
        </div>
      }
    >

          {/* Discord user select with autocomplete */}
          <Field label="Discord User">
            <div className="relative" ref={dropdownRef}>
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className={cn(
                  "w-full justify-between gap-2",
                  dropdownOpen && "bg-tertiary/[8%] border-tertiary/40 text-white"
                )}
              >
                {selectedUser ? (
                  <>
                    <img
                      src={selectedUser.avatarUrl}
                      alt=""
                      className="w-4 h-4 rounded-full flex-shrink-0"
                    />
                    <span className="flex-1 text-left truncate">{selectedUser.nickname || selectedUser.username}</span>
                    <span className="text-xs text-tertiary/50 flex-shrink-0">{selectedUser.username}</span>
                  </>
                ) : (
                  <span className="flex-1 text-left">Select user...</span>
                )}
                <IconChevronDown
                  size="chevron"
                  aria-hidden
                  className={cn(
                    "flex-shrink-0 ml-auto text-current opacity-50 transition-[transform,opacity] duration-fast motion-reduce:transition-none",
                    dropdownOpen && "rotate-180 opacity-80"
                  )}
                />
              </Button>
              {picker.mounted && (
              <div
                className={cn(
                  "absolute top-full left-0 right-0 mt-1 bg-panel border border-tertiary/[8%] rounded-panel shadow-popover z-popover overflow-hidden flex flex-col max-h-[240px] origin-top",
                  "transition-opacity duration-popover",
                  picker.shown
                    ? "opacity-100"
                    : "opacity-0 pointer-events-none"
                )}
              >
                <div className="px-3 py-2 border-b border-tertiary/[6%]">
                  <input
                    ref={searchInputRef}
                    type="text"
                    placeholder="Search members..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    className="bg-transparent text-sm text-white placeholder-tertiary/50 focus:outline-none w-full"
                  />
                </div>
                <div className="overflow-y-auto flex-1">
                  {membersLoading ? (
                    <div role="status" aria-label="Loading members">
                      {[5, 4.25, 5.5, 3.75, 4.75].map((w, i) => (
                        <div key={i} className="flex items-center gap-2.5 px-3 py-2">
                          <Bar className="w-5 h-5 rounded-full flex-shrink-0" />
                          <span className="flex items-center h-5"><Bar className="h-2.5" style={{ width: `${w}rem` }} /></span>
                        </div>
                      ))}
                    </div>
                  ) : membersError ? (
                    <div className="px-3 py-4 text-center">
                      <p className="text-sm text-danger-text mb-2">Failed to load members</p>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={fetchGuildMembers}
                        className="px-2.5"
                      >
                        Retry
                      </Button>
                    </div>
                  ) : filteredMembers.length === 0 ? (
                    <p className="px-3 py-4 text-sm text-tertiary/50 text-center">No members found</p>
                  ) : (
                    filteredMembers.slice(0, 50).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => handleSelectUser(m)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-background/60 transition-colors text-left"
                      >
                        <img
                          src={m.avatarUrl}
                          alt=""
                          className="w-5 h-5 rounded-full flex-shrink-0"
                        />
                        <span className="text-sm text-white truncate flex-1">
                          {m.nickname || m.username}
                        </span>
                        {m.nickname !== m.username && (
                          <span className="text-xs text-tertiary/50">{m.username}</span>
                        )}
                      </button>
                    ))
                  )}
                </div>
              </div>
              )}
            </div>
          </Field>

          {/* Character name input */}
          <Field label="Character Name">
            <FieldBox invalid={verifyState === "error"}>
            <input
              className={cn(inputCls)}
              placeholder="Character name..."
              aria-invalid={verifyState === "error" || undefined}
              value={charInput}
              onChange={(e) => setCharInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  if (isVerified) handleCreate();
                  else if (canVerify) handleVerify();
                }
              }}
            />
            </FieldBox>
            {verifyState === "error" && (
              <p className="text-xs text-danger-text">{errorMsg}</p>
            )}
            {verifyState === "found" && (
              <p className="text-xs text-success">Character found ({verifiedName}). Click Create to confirm.</p>
            )}
          </Field>

          {/* Member Since */}
          <Field label="Member Since">
            <DatePicker
              value={memberSince}
              onChange={setMemberSince}
              placeholder="Select Date"
              subtle
              dropUp
              align="right"
              className="w-full"
            />
          </Field>

    </Drawer>
  );
};
