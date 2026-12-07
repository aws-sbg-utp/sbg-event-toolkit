export type Mode = "countdown" | "stopwatch";
export type Phase = "ready" | "running" | "paused" | "finished";

export const countdownLimit = 86_399_000;
export const stopwatchLimit = 359_999_000;

export type Timer = {
  mode: Mode;
  phase: Phase;
  remaining: number;
  elapsed: number;
  anchor: number;
  hours: boolean;
};

export type Command = "start" | "pause" | "reset" | "finish" | "tick" | "subtract" | "add";

export const monotonicNow = () => performance.timeOrigin + performance.now();
const showsHours = (remaining: number) => Math.ceil(remaining / 1000) >= 3600;

export function ready(mode: Mode, duration: number): Timer {
  const remaining = mode === "countdown" ? duration : 0;
  return {
    mode,
    phase: "ready",
    remaining,
    elapsed: 0,
    anchor: 0,
    hours: mode === "stopwatch" || showsHours(remaining),
  };
}

export function settle(timer: Timer, now: number): Timer {
  if (timer.phase !== "running") return timer;
  const available = timer.mode === "countdown" ? timer.remaining : stopwatchLimit - timer.elapsed;
  const elapsed = Math.min(available, Math.max(0, now - timer.anchor));
  return {
    ...timer,
    phase: elapsed >= available ? "finished" : "running",
    elapsed: timer.elapsed + elapsed,
    remaining: timer.mode === "countdown" ? timer.remaining - elapsed : 0,
    anchor: Math.max(now, timer.anchor),
    hours: timer.hours || showsHours(timer.remaining),
  };
}

export function command(timer: Timer, action: Command, now: number, duration: number): Timer {
  const current = settle(timer, now);
  if (action === "tick") return current.phase === "finished" ? current : timer;
  if (action === "reset") return ready(current.mode, duration);
  if (action === "start" && (current.phase === "ready" || current.phase === "paused")) {
    return { ...current, phase: "running", anchor: now };
  }
  if (action === "pause" && current.phase === "running") return { ...current, phase: "paused" };
  if (action === "finish" && current.mode === "stopwatch" && current.phase === "paused") {
    return { ...current, phase: "finished" };
  }
  if (
    (action === "add" || action === "subtract") &&
    current.mode === "countdown" &&
    (current.phase === "running" || current.phase === "paused")
  ) {
    const remaining = Math.max(
      0,
      Math.min(countdownLimit, current.remaining + (action === "add" ? 60_000 : -60_000)),
    );
    return {
      ...current,
      remaining,
      phase: remaining === 0 ? "finished" : current.phase,
      hours: current.hours || showsHours(current.remaining) || showsHours(remaining),
    };
  }
  return current.phase !== timer.phase ? current : timer;
}

export function readTimer(timer: Timer, now: number, threshold: number) {
  const current = settle(timer, now);
  const countdown = current.mode === "countdown";
  const seconds = countdown
    ? Math.ceil(current.remaining / 1000)
    : Math.floor(current.elapsed / 1000);
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  const total = current.remaining + current.elapsed;
  return {
    phase: current.phase,
    text: parts
      .slice(current.hours || seconds >= 3600 ? 0 : 1)
      .map((part) => String(part).padStart(2, "0"))
      .join(":"),
    progress: total && countdown ? (100 * current.remaining) / total : 0,
    warning:
      countdown &&
      current.phase === "running" &&
      threshold > 0 &&
      current.remaining <= threshold * 1000,
  };
}

export type Reading = ReturnType<typeof readTimer>;

export function recoverTimer(
  timer: Timer,
  saved: { wall: number; mono: number },
  now: { wall: number; mono: number },
) {
  if (timer.phase !== "running") return { timer, uncertain: false };
  const wallElapsed = now.wall - saved.wall;
  const monoElapsed = now.mono - saved.mono;
  const uncertain =
    wallElapsed < 0 || monoElapsed < 0 || Math.abs(wallElapsed - monoElapsed) > 5000;
  const previous = settle(timer, saved.mono);
  if (uncertain)
    return {
      timer: previous.phase === "running" ? { ...previous, phase: "paused" as const } : previous,
      uncertain,
    };
  return { timer: settle(previous, saved.mono + monoElapsed), uncertain };
}
