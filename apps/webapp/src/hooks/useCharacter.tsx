import axios from "axios";
import { useEffect, useState } from "react";
import { apiBase } from "../config/apiBase";

// Route through server.js proxy to avoid Mixed Content / CORS issues
const BOT_API = apiBase;

interface CharacterData {
  name: string;
  characterClassName: string;
  level?: number;
  characterImgURL?: string;
  memberSince: string;
  scores: { score: number; date: string }[];
}

const EMPTY_CHARACTER: CharacterData = {
  name: "",
  characterClassName: "",
  level: NaN,
  characterImgURL: "",
  memberSince: "",
  scores: [],
};

const useCharacter = (characterName: string) => {
  const [characterData, setCharacterData] = useState<CharacterData>(EMPTY_CHARACTER);

  useEffect(() => {
    // A new name starts from nothing, and the old name's answers are cancelled so they can't land late
    setCharacterData(EMPTY_CHARACTER);
    if (!characterName) return;
    const controller = new AbortController();
    const { signal } = controller;

    // Saku Bot API (MongoDB)
    axios
      .get(`${BOT_API}/bot/api/character/${encodeURIComponent(characterName)}`, { signal })
      .then((res) => {
        setCharacterData((prevData) => ({
          ...prevData,
          name: res.data.name,
          memberSince: res.data.memberSince,
          scores: res.data.scores,
        }));
      })
      .catch((error) => {
        if (!axios.isCancel(error)) console.error("Error fetching character:", error);
      });

    // Saku Bot API (MapleStory Rankings)
    axios
      .get(`${BOT_API}/bot/api/rankings/${encodeURIComponent(characterName)}`, { signal })
      .then((res) => {
        setCharacterData((prevData) => ({
          ...prevData,
          characterImgURL: res.data.characterImgURL,
          level: res.data.level,
          characterClassName: res.data.characterClassName ?? "",
        }));
      })
      .catch((error) => {
        if (!axios.isCancel(error)) console.error("Error fetching character:", error);
      });

    return () => controller.abort();
  }, [characterName]);

  return characterData;
};

export default useCharacter;
