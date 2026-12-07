import { useEffect, useState } from "react";
import { monotonicNow, type Phase } from "./timer";

export function useClock(phase: Phase | undefined) {
  const [now, setNow] = useState(monotonicNow);
  useEffect(() => {
    const update = () => setNow(monotonicNow());
    update();
    if (phase !== "running") return;
    const tick = window.setInterval(update, 100);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(tick);
      document.removeEventListener("visibilitychange", update);
    };
  }, [phase]);
  return now;
}

export function claimSession(
  id: string,
  signal: AbortSignal,
  onGranted: (granted: boolean) => void,
) {
  if (!navigator.locks) {
    onGranted(false);
    return;
  }
  void navigator.locks
    .request(`sbg-event-toolkit:countdown:operator:${id}`, { ifAvailable: true }, async (lock) => {
      if (signal.aborted) return;
      onGranted(Boolean(lock));
      if (lock)
        await new Promise<void>((resolve) =>
          signal.addEventListener("abort", () => resolve(), { once: true }),
        );
    })
    .catch(() => {
      if (!signal.aborted) onGranted(false);
    });
}
