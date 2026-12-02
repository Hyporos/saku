import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { getCulvertWednesday } from "../../../lib/culvertWeek";
import { BOT_API } from "../constants";
import { useAdminData } from "../dataContext";
import { useNotifications } from "../../../context/notifications";
import { isSessionExpired } from "../../../context/auth";
import { useLightbox } from "./useLightbox";
import {
  SCAN_CONCURRENCY,
  aggregateScans,
  deriveExtras,
  duplicateToast,
  mergeRescan,
  scanWeekLabel,
  settleWithLimit,
  sortScanEntries,
} from "./logic";
import type {
  FinalizeResult,
  LearnedMain,
  SavedScan,
  ScanAggregate,
  ScanImageFile,
  ScanImageResult,
  ScanPhase,
  ScanResultEntry,
  ScanTableSort,
} from "../types";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

/**
 * Compute a fast fingerprint from the first 2 KB of a file to detect duplicates.
 * Uses file size as a seed so two different files with the same initial bytes still differ.
 */
async function computeFingerprint(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const arr = new Uint8Array(e.target!.result as ArrayBuffer);
      let hash = file.size;
      for (let i = 0; i < arr.length; i++) hash = ((hash << 5) - hash + arr[i]) | 0;
      resolve(`${hash >>> 0}-${file.size}`);
    };
    reader.readAsArrayBuffer(file.slice(0, 2048));
  });
}

/** Convert a File to { data: base64, mimeType } for the scan API. */
function fileToBase64(file: File): Promise<{ data: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve({ data: result.split(",")[1], mimeType: file.type || "image/png" });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const scanImage = async (img: ScanImageFile, week: string) => {
  const payload = await fileToBase64(img.file);
  const { data } = await axios.post<ScanImageResult>(
    `${BOT_API}/bot/api/admin/scanner/scan`,
    { image: payload, week },
    { withCredentials: true, timeout: 120_000 }
  );
  return data;
};

const EXCEPTION_FAILED = "Failed to create exception";
const CORRECT_FAILED = "Failed to correct score";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

export function useScanner() {
  const { refreshUsers, refreshActionLog, activeToolSection, flushScoreWeeks } = useAdminData();
  // A scan saves scores for the week, so a delete still waiting on its Undo for that week goes first
  const flushWeek = (w: string) => flushScoreWeeks((held) => held.endsWith(`|${w}`));
  const { notify } = useNotifications();

  const [images, setImages] = useState<ScanImageFile[]>([]);
  const [week, setWeek] = useState<string>(() => getCulvertWednesday(-1));
  const [phase, setPhase] = useState<ScanPhase>("idle");
  const [progress, setProgress] = useState({ current: 0, total: 0, message: "", imageName: "" });
  const [results, setResults] = useState<ScanAggregate | null>(null);
  const [failedImages, setFailedImages] = useState<ScanImageFile[]>([]);
  const [finalizing, setFinalizing] = useState(false);
  const [removeConfirmIdx, setRemoveConfirmIdx] = useState<number | null>(null);
  const [scanDuration, setScanDuration] = useState<number | null>(null);
  const [tableSort, setTableSort] = useState<ScanTableSort>(null);
  const [rescanningSingle, setRescanningSingle] = useState<Set<string>>(new Set());
  const [imageHasNotFound, setImageHasNotFound] = useState<Set<string>>(new Set());
  const [correctModal, setCorrectModal] = useState<{ name: string; week: string; currentScore: number } | null>(null);
  const [correctInput, setCorrectInput] = useState("");
  const [correcting, setCorrecting] = useState(false);
  const [exceptionModal, setExceptionModal] = useState<{ exception: string; fingerprint?: string } | null>(null);
  const [exceptionCharInput, setExceptionCharInput] = useState("");
  const [exceptionSaving, setExceptionSaving] = useState(false);
  // A failed save, shown under the dialog's field as well as in a toast
  const [exceptionError, setExceptionError] = useState<string | null>(null);
  const [correctError, setCorrectError] = useState<string | null>(null);
  // Every image failed: the images stay, with the error block and Retry in the upload card
  const [scanFailed, setScanFailed] = useState(false);
  const [mainBusy, setMainBusy] = useState<Set<string>>(new Set());
  const [finalizeWarnModal, setFinalizeWarnModal] = useState<{ notFound: string[]; anomalies: string[]; missing: string[] } | null>(null);
  const [lastScan, setLastScan] = useState<SavedScan | null>(null);
  const [viewingLastScan, setViewingLastScan] = useState(false);
  const lightbox = useLightbox(images.length);

  const fingerprintsRef = useRef<Set<string>>(new Set());
  // Fingerprint → the OCR names that image could not match. A rescan after an exception returns
  // the DB name, so the old OCR name can only be resolved through this map.
  const imageNotFoundNamesRef = useRef<Map<string, string[]>>(new Map());
  // Names corrected by hand this session, so a rescan doesn't put the bad OCR score back
  const manuallyCorrectedRef = useRef<Set<string>>(new Set());

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
  // Image handling

  const addImages = useCallback(async (files: FileList | File[]) => {
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith("image/"));
    const duplicateNames: string[] = [];
    const toAdd: ScanImageFile[] = [];

    for (const file of imageFiles) {
      const fp = await computeFingerprint(file);
      if (fingerprintsRef.current.has(fp)) {
        duplicateNames.push(file.name || "pasted image");
      } else {
        fingerprintsRef.current.add(fp);
        toAdd.push({ file, preview: URL.createObjectURL(file), fingerprint: fp });
      }
    }

    // One toast for the whole drop, however many were already there
    if (duplicateNames.length > 0) notify("error", duplicateToast(duplicateNames.length));

    if (toAdd.length > 0) {
      setScanFailed(false);
      setImages((prev) => [...prev, ...toAdd]);
    }
  }, [notify]);

  const removeImage = (index: number) => {
    setScanFailed(false);
    setImages((prev) => {
      fingerprintsRef.current.delete(prev[index].fingerprint);
      URL.revokeObjectURL(prev[index].preview);
      return prev.filter((_, i) => i !== index);
    });
  };

  // Paste anywhere on the page to add an image
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) return;
      if (phase !== "idle") return;

      const items = Array.from(e.clipboardData?.items ?? []);
      const imageFiles = items
        .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
        .map((item) => item.getAsFile())
        .filter((f): f is File => f !== null);

      if (imageFiles.length > 0) {
        addImages(imageFiles);
      }
    };

    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  }, [phase, addImages]);

  // Reset week selector to default when returning to scanner while idle
  useEffect(() => {
    if (activeToolSection === "scanner" && phase === "idle") {
      setWeek(getCulvertWednesday(-1));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeToolSection]);

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
  // Scan

  const startScan = async () => {
    if (images.length === 0) return;
    setScanFailed(false);
    setPhase("scanning");
    setResults(null);
    setFailedImages([]);
    setScanDuration(null);
    const startedAt = Date.now();
    setProgress({ current: 0, total: images.length, message: "Starting scan...", imageName: "" });

    // A few at a time, so a big batch doesn't hit the bot's OCR provider all at once
    let completedCount = 0;
    await flushWeek(week);
    const scanResults = await settleWithLimit(images, SCAN_CONCURRENCY, async (img, i) => {
      const data = await scanImage(img, week);
      setProgress({
        current: ++completedCount,
        total: images.length,
        message: `Analyzed ${completedCount} of ${images.length} images`,
        imageName: img.file.name || `Image ${i + 1}`,
      });
      return { img, data };
    });

    const scanned: { fingerprint: string; data: ScanImageResult }[] = [];
    const failed: ScanImageFile[] = [];
    const notFoundFps = new Set<string>();
    for (let i = 0; i < scanResults.length; i++) {
      const result = scanResults[i];
      if (result.status === "fulfilled") {
        const { img, data } = result.value;
        scanned.push({ fingerprint: img.fingerprint, data });
        if (data.notFound.length > 0) {
          notFoundFps.add(img.fingerprint);
          imageNotFoundNamesRef.current.set(img.fingerprint, data.notFound.map((nf) => nf.name));
        }
      } else {
        console.error("Scan failed for image", i, result.reason);
        failed.push(images[i]);
      }
    }
    const aggregated = aggregateScans(scanned);

    setScanDuration(parseFloat(((Date.now() - startedAt) / 1000).toFixed(2)));

    if (aggregated.totalScanned > 0) {
      try {
        await axios.post(
          `${BOT_API}/bot/api/admin/scanner/log`,
          {
            weekLabel: scanWeekLabel(aggregated.week),
            imageCount: images.length - failed.length,
            matched: aggregated.success,
            notFound: aggregated.notFound,
            nanScores: aggregated.nanScores,
            zeroScores: aggregated.zeroScores,
            anomalies: aggregated.anomalies,
          },
          { withCredentials: true }
        );
      } catch {
        // Non-critical — log silently
      }
    }

    if (aggregated.totalScanned === 0 && failed.length === images.length) {
      // A session that ended mid-scan goes to the login page, which says so
      if (!scanResults.some((r) => r.status === "rejected" && isSessionExpired(r.reason))) {
        notify("error", "No data could be retrieved from the uploaded images");
      }
      setPhase("idle");
      setScanFailed(true);
      return;
    }

    setResults(aggregated);
    setFailedImages(failed);
    setImageHasNotFound(notFoundFps);
    setPhase("done");
    setProgress({ current: images.length, total: images.length, message: "Scan complete", imageName: "" });
    refreshUsers();
    refreshActionLog();
  };

  const rescanSingle = async (img: ScanImageFile) => {
    setRescanningSingle((prev) => new Set(prev).add(img.fingerprint));
    try {
      await flushWeek(week);
      const data = await scanImage(img, week);
      const prevNotFoundForImage = imageNotFoundNamesRef.current.get(img.fingerprint) ?? [];
      setResults((prev) => prev && mergeRescan(prev, data, img.fingerprint, prevNotFoundForImage, manuallyCorrectedRef.current));
      imageNotFoundNamesRef.current = new Map(imageNotFoundNamesRef.current);
      if (data.notFound.length > 0) {
        imageNotFoundNamesRef.current.set(img.fingerprint, [...new Set(data.notFound.map((nf) => nf.name))]);
      } else {
        imageNotFoundNamesRef.current.delete(img.fingerprint);
      }
      setFailedImages((prev) => prev.filter((f) => f.fingerprint !== img.fingerprint));
      setImageHasNotFound((prev) => { const n = new Set(prev); if (data.notFound.length === 0) n.delete(img.fingerprint); return n; });
      notify("success", `${img.file.name || "Image"} rescanned successfully`);
      refreshUsers();
      refreshActionLog();
    } catch (e) {
      if (!isSessionExpired(e)) notify("error", `Failed to rescan ${img.file.name || "image"}`);
    } finally {
      setRescanningSingle((prev) => { const n = new Set(prev); n.delete(img.fingerprint); return n; });
    }
  };

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
  // Main mappings: link a row's bracketed name to a character, or undo one Saku learned

  const withBusy = async (id: string, work: () => Promise<void>) => {
    setMainBusy((prev) => new Set(prev).add(id));
    try {
      await work();
    } finally {
      setMainBusy((prev) => { const n = new Set(prev); n.delete(id); return n; });
    }
  };

  const linkMain = (main: string, character: string, fingerprint: string | undefined) =>
    withBusy(`${main}:${character}`, async () => {
      try {
        await axios.post(
          `${BOT_API}/bot/api/admin/exceptions`,
          { kind: "main", name: character, exception: main },
          { withCredentials: true }
        );
        notify("success", `Linked main "${main}" to ${character}`);
        refreshActionLog();
        const img = images.find((i) => i.fingerprint === fingerprint);
        if (img) await rescanSingle(img);
      } catch (e) {
        if (!isSessionExpired(e)) notify("error", `Failed to link "${main}" to ${character}`);
      }
    });

  const undoLearned = (item: LearnedMain) =>
    withBusy(item.id, async () => {
      try {
        await axios.delete(`${BOT_API}/bot/api/admin/exceptions/${item.id}`, { withCredentials: true });
        if (item.replaces) {
          await axios.post(
            `${BOT_API}/bot/api/admin/exceptions`,
            { kind: "main", name: item.replaces.name, exception: item.replaces.key },
            { withCredentials: true }
          );
        }
        setResults((prev) => (prev ? { ...prev, learned: prev.learned.filter((l) => l.id !== item.id) } : prev));
        notify("success", `Undid "${item.key}" → ${item.name}. Its score this week stays.`);
        refreshActionLog();
      } catch (e) {
        if (!isSessionExpired(e)) notify("error", `Failed to undo "${item.key}"`);
      }
    });

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
  // Exceptions, corrections, finalize

  const closeExceptionModal = () => { setExceptionModal(null); setExceptionCharInput(""); setExceptionError(null); };
  const closeCorrectModal = () => { setCorrectModal(null); setCorrectInput(""); setCorrectError(null); };
  const changeExceptionCharInput = (v: string) => { setExceptionCharInput(v); setExceptionError(null); };
  const changeCorrectInput = (v: string) => { setCorrectInput(v); setCorrectError(null); };

  const handleCreateException = async () => {
    if (!exceptionModal || !exceptionCharInput.trim()) return;
    setExceptionSaving(true);
    setExceptionError(null);
    try {
      await axios.post(
        `${BOT_API}/bot/api/admin/exceptions`,
        { name: exceptionCharInput.trim(), exception: exceptionModal.exception },
        { withCredentials: true }
      );
      notify("success", `Exception created: "${exceptionModal.exception}" → ${exceptionCharInput.trim()}`);
      refreshActionLog();

      const resolvedOcrName = exceptionModal.exception;
      setResults((prev) => {
        if (!prev) return prev;
        const updatedNotFound = prev.notFound.filter((nf) => nf.name !== resolvedOcrName);
        return {
          ...prev,
          notFound: updatedNotFound,
          totalFailure: updatedNotFound.length,
          totalScanned: prev.success.length + updatedNotFound.length,
        };
      });

      closeExceptionModal();

      // Give the backend cache and db a tiny moment to cleanly flip
      await new Promise(r => setTimeout(r, 600));

      // Rescan only the image(s) that contained this specific OCR name
      const imagesToRescan = images.filter((img) =>
        imageNotFoundNamesRef.current.get(img.fingerprint)?.includes(resolvedOcrName)
      );
      for (const img of imagesToRescan) {
        rescanSingle(img);
      }
    } catch (e) {
      if (!isSessionExpired(e)) {
        setExceptionError(EXCEPTION_FAILED);
        notify("error", EXCEPTION_FAILED);
      }
    } finally {
      setExceptionSaving(false);
    }
  };

  const handleCorrect = async () => {
    if (!correctModal) return;
    const newScore = Number(correctInput);
    if (!Number.isFinite(newScore) || newScore < 0) return;
    setCorrecting(true);
    setCorrectError(null);
    try {
      await flushWeek(correctModal.week);
      await axios.patch(
        `${BOT_API}/bot/api/admin/scores/${encodeURIComponent(correctModal.name)}/${correctModal.week}`,
        { score: newScore },
        { withCredentials: true }
      );
      manuallyCorrectedRef.current.add(correctModal.name);
      setResults((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          success: prev.success.map((e) => e.name === correctModal.name ? { ...e, score: newScore } : e),
          anomalies: prev.anomalies.filter((a) => a.name !== correctModal.name),
        };
      });
      notify("success", `${correctModal.name} score corrected to ${newScore.toLocaleString()}`);
      refreshUsers();
      closeCorrectModal();
    } catch (e) {
      if (!isSessionExpired(e)) {
        setCorrectError(CORRECT_FAILED);
        notify("error", CORRECT_FAILED);
      }
    } finally {
      setCorrecting(false);
    }
  };

  const handleFinalize = async () => {
    setFinalizing(true);
    try {
      await flushWeek(week);
      const { data } = await axios.post<FinalizeResult>(
        `${BOT_API}/bot/api/admin/scanner/finalize`,
        { week, override: true },
        { withCredentials: true }
      );

      if (data.success) {
        notify("success", `Finalized: ${data.submitted}/${data.total} scores submitted`);
        refreshActionLog();
        resetAll();
        return;
      }
      notify("info", `${data.missedCharacters.length} characters still missing scores`);
    } catch (err) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.error : "Finalize failed";
      if (!isSessionExpired(err)) notify("error", msg ?? "Finalize failed");
    } finally {
      setFinalizing(false);
    }
  };

  // ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //
  // Reset and saved scan

  const resetAll = () => {
    // Save this scan's data for later review — skip if we're already viewing a saved scan
    if (results && !viewingLastScan) {
      setLastScan({ result: results, duration: scanDuration });
    }
    images.forEach((img) => URL.revokeObjectURL(img.preview));
    fingerprintsRef.current.clear();
    setScanFailed(false);
    setImages([]);
    setPhase("idle");
    setResults(null);
    setViewingLastScan(false);
    setFailedImages([]);
    setScanDuration(null);
    setTableSort(null);
    setRescanningSingle(new Set());
    setImageHasNotFound(new Set());
    closeCorrectModal();
    closeExceptionModal();
    setRemoveConfirmIdx(null);
    setFinalizeWarnModal(null);
    lightbox.resetLightbox();
    setProgress({ current: 0, total: 0, message: "", imageName: "" });
    imageNotFoundNamesRef.current = new Map();
    manuallyCorrectedRef.current = new Set();
  };

  const viewLastScan = () => {
    if (!lastScan) return;
    setResults(lastScan.result);
    setScanDuration(lastScan.duration);
    setPhase("done");
    setViewingLastScan(true);
  };

  const toggleTableSort = (field: "name" | "score" | "status") => {
    setTableSort((prev) => {
      if (prev?.field === field) {
        if (prev.dir === "asc") return { field, dir: "desc" };
        return null;
      }
      return { field, dir: "asc" };
    });
  };

  const anomalyNames = new Set((results?.anomalies ?? []).map((a) => a.name));
  const allTableEntries: ScanResultEntry[] = results
    ? [...results.success, ...(results.absentScores ?? [])]
    : [];
  const sortedSuccess = sortScanEntries(allTableEntries, tableSort, anomalyNames);
  const extras = deriveExtras(results?.perImage ?? {});

  return {
    images, week, setWeek, phase, progress, results, failedImages, finalizing,
    removeConfirmIdx, setRemoveConfirmIdx, scanDuration, tableSort, rescanningSingle, imageHasNotFound,
    correctModal, setCorrectModal, correctInput, setCorrectInput: changeCorrectInput, correcting, closeCorrectModal, correctError,
    exceptionModal, setExceptionModal, exceptionCharInput, setExceptionCharInput: changeExceptionCharInput, exceptionSaving, closeExceptionModal, exceptionError,
    scanFailed,
    mainBusy, finalizeWarnModal, setFinalizeWarnModal, lastScan, viewingLastScan, lightbox,
    addImages, removeImage, startScan, rescanSingle, linkMain, undoLearned,
    handleCreateException, handleCorrect, handleFinalize, resetAll, viewLastScan, toggleTableSort, setTableSort,
    anomalyNames, sortedSuccess, extras,
  };
}

export type ScannerState = ReturnType<typeof useScanner>;
