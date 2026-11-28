import axios from "axios";
import { useCallback, useEffect, useState } from "react";
import { apiBase } from "../config/apiBase";
import type { WeekScore } from "../lib/characterStats";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export type LoadStatus = "loading" | "error" | "ready";

export interface CharacterRecord {
  name: string;
  memberSince: string;
  scores: WeekScore[];
}

export interface CharacterRanking {
  characterImgURL: string | null;
  level: number | null;
  characterClassName: string | null;
}

interface CharacterState {
  status: LoadStatus;
  character: CharacterRecord | null;
  // The rankings are Nexon's: when they fail or don't know the name, the page still shows the scores
  rankingStatus: LoadStatus;
  ranking: CharacterRanking | null;
}

const LOADING: CharacterState = { status: "loading", character: null, rankingStatus: "loading", ranking: null };

/** One character's stored scores (from the bot) and its level, class and picture (from the rankings). */
const useCharacter = (characterName: string) => {
  const [state, setState] = useState<CharacterState>(LOADING);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    // A new name starts from nothing, and the old name's answers are cancelled so they can't land late
    setState(LOADING);
    if (!characterName) return;
    const controller = new AbortController();
    const { signal } = controller;
    const name = encodeURIComponent(characterName);

    const loadCharacter = async () => {
      try {
        const res = await axios.get<CharacterRecord>(`${apiBase}/bot/api/character/${name}`, { signal });
        const { name: shownName, memberSince, scores } = res.data;
        setState((prev) => ({
          ...prev,
          status: "ready",
          character: { name: shownName, memberSince, scores: Array.isArray(scores) ? scores : [] },
        }));
      } catch (error) {
        if (axios.isCancel(error)) return;
        console.error("Error fetching character:", error);
        setState((prev) => ({ ...prev, status: "error" }));
      }
    };

    const loadRanking = async () => {
      try {
        const res = await axios.get<CharacterRanking>(`${apiBase}/bot/api/rankings/${name}`, { signal });
        setState((prev) => ({ ...prev, rankingStatus: "ready", ranking: res.data }));
      } catch (error) {
        if (axios.isCancel(error)) return;
        // 404 is Nexon not knowing the name; anything else (busy, down) says nothing about the character
        if (axios.isAxiosError(error) && error.response?.status === 404) {
          setState((prev) => ({ ...prev, rankingStatus: "ready", ranking: null }));
          return;
        }
        console.error("Error fetching rankings:", error);
        setState((prev) => ({ ...prev, rankingStatus: "error" }));
      }
    };

    loadCharacter();
    loadRanking();

    return () => controller.abort();
  }, [characterName, attempt]);

  return { ...state, retry };
};

export default useCharacter;
