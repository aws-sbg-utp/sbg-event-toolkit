import { useCallback, useEffect, useRef, useState } from "react";
import { durationMs, initial, references, storagePrefix, type SceneSettings } from "./model";
import type { Checkpoint, Snapshot } from "./snapshot";
import { collectUnreferencedMedia, loadMedium, saveCheckpoint, type Medium } from "./storage";
import { command, monotonicNow, ready, type Command } from "./timer";

export function createSnapshot(id: string, settings: SceneSettings = initial): Snapshot {
  return {
    version: 1,
    id,
    revision: Math.floor(monotonicNow() * 1000),
    settings,
    timer: ready(settings.clock, durationMs(settings.duration)!),
  };
}

export function useWorkspace(start: Snapshot) {
  const [snapshot, setSnapshot] = useState(start);
  const current = useRef(start);
  const [media, setMedia] = useState<Map<string, Medium>>(() => new Map());
  const files = useRef(media);
  const [saveState, setSaveState] = useState<"saving" | "saved" | "memory">("saving");
  const [unavailable, setMissing] = useState<string[]>([]);
  const savedRevision = useRef(0);
  const savedAt = useRef(monotonicNow());
  const checkpointAttempt = useRef(0);

  const mounted = useRef(true);
  const checkpoint = useCallback(async () => {
    const attempt = ++checkpointAttempt.current;
    const latest = current.current;
    const entry: Checkpoint = { ...latest, wall: Date.now(), mono: monotonicNow() };
    try {
      await saveCheckpoint(entry, files.current);
      if (latest.revision >= savedRevision.current) {
        savedRevision.current = latest.revision;
        savedAt.current = entry.mono;
        try {
          localStorage.setItem(`${storagePrefix}:last-session`, latest.id);
        } catch {
          /* IndexedDB provides recovery. */
        }
      }
      if (
        mounted.current &&
        checkpointAttempt.current === attempt &&
        latest.revision === current.current.revision
      ) {
        setSaveState("saved");
      }
    } catch {
      if (mounted.current && checkpointAttempt.current === attempt) setSaveState("memory");
    }
  }, []);

  function addMedium(medium: Medium) {
    files.current = new Map(files.current).set(medium.id, medium);
    setMedia(files.current);
  }

  function update(next: Pick<Snapshot, "settings" | "timer">) {
    current.current = { ...current.current, ...next, revision: current.current.revision + 1 };
    setSnapshot(current.current);
    setSaveState("saving");
  }

  function change(patch: Partial<SceneSettings>, reset = false) {
    const previous = current.current;
    const settings = { ...previous.settings, ...patch };
    const timer =
      reset ||
      previous.settings.clock !== settings.clock ||
      previous.settings.duration !== settings.duration
        ? ready(settings.clock, durationMs(settings.duration)!)
        : previous.timer;
    update({ settings, timer });
  }

  function run(action: Command) {
    const previous = current.current;
    const timer = command(
      previous.timer,
      action,
      monotonicNow(),
      durationMs(previous.settings.duration)!,
    );
    if (timer !== previous.timer) {
      update({ settings: previous.settings, timer });
      // Keep commands durable even when a reload follows immediately.
      void checkpoint();
    }
    return timer.phase;
  }

  useEffect(() => {
    mounted.current = true;
    const interval = window.setInterval(() => {
      if (
        current.current.timer.phase === "running" ||
        monotonicNow() - savedAt.current >= 60 * 60 * 1000
      )
        void checkpoint();
    }, 30_000);
    const saveOnVisibilityChange = () => void checkpoint();
    document.addEventListener("visibilitychange", saveOnVisibilityChange);
    window.addEventListener("pagehide", checkpoint);
    return () => {
      mounted.current = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", saveOnVisibilityChange);
      window.removeEventListener("pagehide", checkpoint);
      if (savedRevision.current !== current.current.revision) void checkpoint();
    };
  }, [checkpoint]);

  useEffect(() => {
    const debounce = window.setTimeout(() => {
      if (savedRevision.current !== snapshot.revision) void checkpoint();
    }, 200);
    return () => clearTimeout(debounce);
  }, [checkpoint, snapshot]);

  const first = snapshot.settings.logos[0].id;
  const second = snapshot.settings.logos[1].id;
  const audio = snapshot.settings.audio;
  useEffect(() => {
    let active = true;
    const ids = new Set([first, second, audio].filter((id): id is string => id !== null));
    for (const id of ids) {
      if (files.current.has(id)) continue;
      void loadMedium(id)
        .catch(() => undefined)
        .then((medium) => {
          if (!active) return;
          if (medium) {
            addMedium(medium);
            setMissing((previous) => previous.filter((key) => key !== id));
          } else {
            setMissing((previous) => [...new Set([...previous, id])]);
          }
        });
    }
    return () => {
      active = false;
    };
  }, [first, second, audio]);

  // Delete detached files only after the new references are durable.
  useEffect(() => {
    if (saveState !== "saved") return;
    const pending = window.setTimeout(() => {
      void collectUnreferencedMedia(Date.now()).catch(() => {
        // A failed collection retains files for a later pass.
      });
    }, 550);
    return () => clearTimeout(pending);
  }, [first, second, audio, saveState]);

  const retainCachedMedia = useCallback((ids: ReadonlySet<string>) => {
    const previous = files.current;
    if ([...previous.keys()].every((id) => ids.has(id))) return;
    files.current = new Map([...previous].filter(([id]) => ids.has(id)));
    setMedia(files.current);
  }, []);

  function updateMedium(medium: Medium | null, slot: "audio" | 0 | 1) {
    if (medium) addMedium(medium);
    const id = medium?.id ?? null;
    const settings = current.current.settings;
    if (slot === "audio") {
      change({ audio: id });
    } else {
      const logos: SceneSettings["logos"] = [...settings.logos];
      logos[slot] = { ...logos[slot], id };
      change({ logos });
    }
  }
  const missing = references(snapshot.settings).filter(
    (id) => unavailable.includes(id) && !media.has(id),
  );

  function hasUnsavedMedia(settings: SceneSettings) {
    return references(settings).some((id) => missing.includes(id));
  }

  return {
    snapshot,
    media,
    retainCachedMedia,
    saveState,
    missing,
    change,
    run,
    updateMedium,
    hasUnsavedMedia,
    current,
    files,
  };
}
