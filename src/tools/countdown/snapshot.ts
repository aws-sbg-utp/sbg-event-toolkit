import { mediaId, record, validSettings, type SceneSettings } from "./model";
import { countdownLimit, stopwatchLimit, type Timer } from "./timer";

export const recoveryLifetime = 24 * 60 * 60 * 1000;
export type Snapshot = {
  version: 1;
  id: string;
  revision: number;
  settings: SceneSettings;
  timer: Timer;
};
export type Checkpoint = Snapshot & { wall: number; mono: number };
export type CustomPreset = { id: string; name: string; settings: SceneSettings };

function finite(value: unknown, limit = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= limit;
}

function validTimer(value: unknown): value is Timer {
  return (
    record(value) &&
    (value.mode === "countdown" || value.mode === "stopwatch") &&
    (value.phase === "ready" ||
      value.phase === "running" ||
      value.phase === "paused" ||
      value.phase === "finished") &&
    finite(value.anchor) &&
    finite(value.remaining, countdownLimit) &&
    finite(value.elapsed, value.mode === "stopwatch" ? stopwatchLimit : Number.MAX_SAFE_INTEGER) &&
    typeof value.hours === "boolean" &&
    (value.mode === "countdown" || value.remaining === 0) &&
    (value.phase !== "running" ||
      (value.anchor > 0 &&
        (value.mode === "countdown" ? value.remaining > 0 : value.elapsed < stopwatchLimit)))
  );
}

export function validSnapshot(value: unknown): value is Snapshot {
  return (
    record(value) &&
    value.version === 1 &&
    mediaId(value.id) &&
    finite(value.revision) &&
    Number.isInteger(value.revision) &&
    validSettings(value.settings) &&
    validTimer(value.timer) &&
    value.timer.mode === value.settings.clock
  );
}

export function validCheckpoint(value: unknown): value is Checkpoint {
  return (
    validSnapshot(value) &&
    "wall" in value &&
    finite(value.wall) &&
    "mono" in value &&
    finite(value.mono) &&
    value.timer.anchor <= value.mono
  );
}

export function validPreset(value: unknown): value is CustomPreset {
  return (
    record(value) &&
    mediaId(value.id) &&
    typeof value.name === "string" &&
    value.name.trim().length > 0 &&
    value.name.length <= 60 &&
    validSettings(value.settings)
  );
}
