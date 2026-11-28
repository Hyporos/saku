import { useEffect, useState } from "react";
import { useLocation, useMatch, useNavigate } from "react-router";
import { allCharRefs, charDetailForSlug, charSlug, sectionForPath, sectionForUrl, toolSectionForPath } from "../utils";
import type { useTabState } from "./useTabState";
import type { useDetailState } from "./useDetailState";
import type { CharDetail, DrawerState, Section, ToolSection, UserDetail, UserDoc } from "../types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export type BackTrailEntry = { label: string; path: string };

const sectionLabel = (section: Section): string =>
  section === "users"
    ? "Users"
    : section === "characters"
      ? "Characters"
      : section === "scores"
        ? "Scores"
        : "Exceptions";

const toolSectionLabel = (ts: ToolSection): string => {
  if (ts === "scanner") return "Culvert Scanner";
  if (ts === "action-log") return "Action Log";
  return "Scheduled Tasks";
};

interface RouteSyncInput {
  userData: UserDoc[];
  usersLoading: boolean;
  refreshActionLog: () => Promise<void>;
  tabs: ReturnType<typeof useTabState>;
  detail: ReturnType<typeof useDetailState>;
  setDrawer: React.Dispatch<React.SetStateAction<DrawerState>>;
}

/**
 * Keeps the active section, tool section and open detail in step with the URL, and owns every
 * way of moving between them (sidebar, detail links, the back trail).
 */
export function useRouteSync({ userData, usersLoading, refreshActionLog, tabs, detail, setDrawer }: RouteSyncInput) {
  const navigate = useNavigate();
  const location = useLocation();
  const charMatch = useMatch("/admin/characters/:charName");
  const userMatch = useMatch("/admin/users/:userId");
  const urlCharName = charMatch?.params.charName;
  const urlUserId = userMatch?.params.userId;
  const { charDetail, setCharDetail, userDetail, setUserDetail, setPrevContext } = detail;

  const [backTrail, setBackTrail] = useState<BackTrailEntry[]>([]);
  const [activeSection, setActiveSection] = useState<Section>(() => sectionForPath(location.pathname));
  const [activeToolSection, setActiveToolSection] = useState<ToolSection | null>(() => toolSectionForPath(location.pathname));

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
  // URL → state

  useEffect(() => {
    if (!urlCharName || usersLoading || userData.length === 0) return;
    const found = charDetailForSlug(userData, decodeURIComponent(urlCharName));
    setCharDetail(found);
    if (found) {
      setUserDetail(null);
      setActiveSection("characters");
    }
  }, [userData, usersLoading, urlCharName, setCharDetail, setUserDetail]);

  useEffect(() => {
    if (!urlUserId || usersLoading || userData.length === 0) return;
    const found = userData.find((u) => String(u._id) === urlUserId);
    if (found) {
      setUserDetail(found);
      setCharDetail(null);
      setActiveSection("users");
    } else {
      setUserDetail(null);
    }
  }, [userData, usersLoading, urlUserId, setCharDetail, setUserDetail]);

  // Direct loads and browser navigation onto a tool route or a section
  useEffect(() => {
    if (location.pathname.startsWith("/admin/action-log")) {
      setActiveToolSection("action-log");
      setCharDetail(null);
      setUserDetail(null);
      refreshActionLog();
      return;
    }
    if (location.pathname.startsWith("/admin/scanner")) {
      setActiveToolSection("scanner");
      setCharDetail(null);
      setUserDetail(null);
      return;
    }
    if (location.pathname.startsWith("/admin/scheduled-tasks")) {
      setActiveToolSection("scheduled-tasks");
      setCharDetail(null);
      setUserDetail(null);
      return;
    }
    setActiveToolSection(null);
    // A plain section URL (Back or Forward between sections, or out of a detail page) shows that section
    const section = sectionForUrl(location.pathname);
    if (section) {
      setActiveSection(section);
      setCharDetail(null);
      setUserDetail(null);
      setPrevContext(null);
      setBackTrail([]);
    }
  }, [location.pathname, refreshActionLog, setCharDetail, setUserDetail, setPrevContext]);

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
  // Back trail

  const buildCharPath = (charName: string) =>
    `/admin/characters/${encodeURIComponent(charSlug(charName, allCharRefs(userData)))}`;

  const pushBackEntry = (entry: BackTrailEntry) => {
    setBackTrail((prev) => {
      if (prev.length > 0 && prev[prev.length - 1].path === entry.path) return prev;
      return [...prev, entry];
    });
  };

  const pushCurrentToBackTrail = () => {
    if (charDetail) {
      pushBackEntry({ label: charDetail.name, path: buildCharPath(charDetail.name) });
      return;
    }
    if (userDetail) {
      pushBackEntry({ label: userDetail.username ?? "User", path: `/admin/users/${userDetail._id}` });
      return;
    }
    if (activeToolSection) {
      pushBackEntry({ label: toolSectionLabel(activeToolSection), path: location.pathname });
      return;
    }
    pushBackEntry({ label: sectionLabel(activeSection), path: location.pathname });
  };

  const backTargetLabel = backTrail.length > 0 ? backTrail[backTrail.length - 1].label : "Characters";

  const hydrateDetailFromPath = (path: string): boolean => {
    const userPath = path.match(/^\/admin\/users\/([^/]+)$/);
    if (userPath) {
      const userId = decodeURIComponent(userPath[1]);
      const foundUser = userData.find((u) => String(u._id) === userId);
      if (foundUser) {
        setUserDetail(foundUser);
        setCharDetail(null);
        return true;
      }
      return false;
    }

    const charPath = path.match(/^\/admin\/characters\/([^/]+)$/);
    if (charPath) {
      const found = charDetailForSlug(userData, decodeURIComponent(charPath[1]));
      if (!found) return false;
      setCharDetail(found);
      setUserDetail(null);
      return true;
    }

    return false;
  };

  const goBackFromTrail = () => {
    const target = backTrail[backTrail.length - 1];
    setPrevContext(null);
    if (target) {
      setBackTrail((prev) => prev.slice(0, -1));
      const toolSec = toolSectionForPath(target.path);
      if (toolSec) {
        setCharDetail(null);
        setUserDetail(null);
        setActiveToolSection(toolSec);
        navigate(target.path);
        return;
      }
      setActiveSection(sectionForPath(target.path));
      setActiveToolSection(null);
      const hydrated = hydrateDetailFromPath(target.path);
      if (!hydrated) {
        setCharDetail(null);
        setUserDetail(null);
      }
      navigate(target.path);
      return;
    }
    setCharDetail(null);
    setUserDetail(null);
    setActiveSection("characters");
    navigate("/admin/characters");
  };

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
  // Navigation

  const navigateToSection = (id: Section) => {
    const paths: Record<Section, string> = {
      users: "/admin/users",
      characters: "/admin/characters",
      scores: "/admin/scores",
      exceptions: "/admin/exceptions",
    };
    setActiveSection(id);
    setActiveToolSection(null);
    navigate(paths[id]);
    tabs.setUserSearch(""); tabs.setCharSearch(""); tabs.setScoreSearch(""); tabs.setExcSearch("");
    tabs.setUserPage(1); tabs.setCharPage(1); tabs.setScorePage(1); tabs.setExcPage(1);
    tabs.setUserSort({ field: "username", dir: "asc" });
    tabs.setCharSort({ field: "memberSince", dir: "desc" });
    tabs.setArchPage(1); tabs.setArchSort({ field: "daysLeft", dir: "asc" });
    tabs.setScoreSort({ field: "date", dir: "desc" });
    // defaults: exceptions should start sorted by character descending
    tabs.setExcSort(id === "exceptions" ? { field: "name", dir: "desc" } : null);
    tabs.setScoreDateFilter("");
    tabs.setExcInlineEdit(null); tabs.setScoreTabInlineEdit(null);
    setCharDetail(null); setUserDetail(null); setPrevContext(null);
    setBackTrail([]);
    tabs.setSelUsers(new Set()); tabs.setSelChars(new Set()); tabs.setSelScores(new Set()); tabs.setSelExcs(new Set());
    setDrawer((prev) => ({ ...prev, isOpen: false }));
  };

  const navigateToToolSection = (id: ToolSection) => {
    setActiveToolSection(id);
    setCharDetail(null);
    setUserDetail(null);
    setBackTrail([]);
    if (id === "action-log") {
      refreshActionLog();
      navigate("/admin/action-log");
    } else if (id === "scanner") {
      navigate("/admin/scanner");
    } else if (id === "scheduled-tasks") {
      navigate("/admin/scheduled-tasks");
    }
  };

  const openCharDetail = (char: CharDetail, fromUser?: UserDetail, fromChar?: CharDetail, fromSection?: "scores" | "exceptions") => {
    pushCurrentToBackTrail();
    if (fromUser) {
      setPrevContext({ type: "user", userId: String(fromUser._id), username: fromUser.username ?? null });
    } else if (fromChar) {
      setPrevContext({ type: "char", charName: fromChar.name });
    } else if (fromSection) {
      setPrevContext({ type: "section", section: fromSection });
    } else {
      setPrevContext(null);
    }
    setCharDetail(char);
    navigate(buildCharPath(char.name));
  };

  const openUserDetail = (user: UserDetail) => {
    pushCurrentToBackTrail();
    setCharDetail(null);
    setPrevContext(null);
    setUserDetail(user);
    setActiveSection("users");
    navigate(`/admin/users/${user._id}`);
  };

  return {
    activeSection, activeToolSection, backTrail, backTargetLabel, buildCharPath,
    goBackFromTrail, navigateToSection, navigateToToolSection, openCharDetail, openUserDetail,
  };
}
