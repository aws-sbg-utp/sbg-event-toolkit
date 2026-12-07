import { useEffect, useRef, useState } from "react";
import { createId, mediaId, record, storagePrefix } from "./model";
import { validSnapshot, type Snapshot } from "./snapshot";
import { loadMedium } from "./storage";

const interval = 5000;
const visibleExpiry = 20_000;
const hiddenExpiry = 90_000;

function connect(id: string) {
  return new BroadcastChannel(`${storagePrefix}:${id}`);
}

export function useOperatorChannel(snapshot: Snapshot, media: ReadonlyMap<string, { blob: Blob }>) {
  const current = useRef({ snapshot, media });
  const channel = useRef<BroadcastChannel>(null);
  const [available, setAvailable] = useState(typeof BroadcastChannel !== "undefined");
  const [peers, setPeers] = useState(0);

  useEffect(() => {
    const timerChanged = current.current.snapshot.timer !== snapshot.timer;
    current.current = { snapshot, media };
    const wire = channel.current;
    if (wire?.name !== `${storagePrefix}:${snapshot.id}`) return;
    const publish = () => wire.postMessage({ type: "state", snapshot });
    if (timerChanged) publish();
    else {
      const debounce = window.setTimeout(publish, 160);
      return () => clearTimeout(debounce);
    }
  }, [snapshot, media]);

  const id = snapshot.id;
  useEffect(() => {
    let wire: BroadcastChannel;
    try {
      wire = connect(id);
      channel.current = wire;
      // oxlint-disable-next-line react/set-state-in-effect -- Availability reflects construction of the external channel.
      setAvailable(true);
    } catch {
      setAvailable(false);
      return;
    }
    const lastSeen = new Map<string, { at: number; hidden: boolean }>();
    setPeers(0);
    const countPeers = () => {
      for (const [peer, receipt] of lastSeen) {
        const expiry = receipt.hidden ? hiddenExpiry : visibleExpiry;
        if (performance.now() - receipt.at > expiry) lastSeen.delete(peer);
      }
      setPeers(lastSeen.size);
    };
    const announce = () => {
      countPeers();
      wire.postMessage({ type: "operator" });
    };
    const goodbye = () => wire.postMessage({ type: "operator-left" });
    wire.onmessage = (event: MessageEvent<unknown>) => {
      const msg = event.data;
      if (!record(msg)) return;
      if (msg.type === "hello" && mediaId(msg.peer)) {
        if (mediaId(msg.previousPeer) && msg.previousPeer !== msg.peer) {
          lastSeen.delete(msg.previousPeer);
        }
        lastSeen.set(msg.peer, { at: performance.now(), hidden: msg.hidden === true });
        countPeers();
        wire.postMessage({ type: "operator" });
        if (msg.revision !== current.current.snapshot.revision) {
          wire.postMessage({ type: "state", snapshot: current.current.snapshot });
        }
      } else if (msg.type === "leave" && mediaId(msg.peer)) {
        lastSeen.delete(msg.peer);
        countPeers();
      } else if (
        msg.type === "logo-request" &&
        mediaId(msg.id) &&
        current.current.snapshot.settings.logos.some((slot) => slot.id === msg.id)
      ) {
        const logo = current.current.media.get(msg.id);
        if (logo) wire.postMessage({ type: "logo", id: msg.id, blob: logo.blob });
      }
    };
    announce();
    const pulse = window.setInterval(announce, interval);
    window.addEventListener("pagehide", goodbye);
    window.addEventListener("pageshow", announce);
    document.addEventListener("visibilitychange", announce);
    return () => {
      goodbye();
      channel.current = null;
      wire.close();
      clearInterval(pulse);
      window.removeEventListener("pagehide", goodbye);
      window.removeEventListener("pageshow", announce);
      document.removeEventListener("visibilitychange", announce);
    };
  }, [id]);

  return { available, peers };
}

export function useProjection(id: string) {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [blobs, setBlobs] = useState<Map<string, Blob>>(() => new Map());
  const [status, setStatus] = useState<"waiting" | "connected" | "lost" | "unavailable">("waiting");
  const channel = useRef<BroadcastChannel>(null);
  const latest = useRef<Snapshot>(undefined);
  useEffect(() => {
    let wire: BroadcastChannel;
    try {
      wire = connect(id);
      channel.current = wire;
    } catch {
      // oxlint-disable-next-line react/set-state-in-effect -- The browser refused to open the external channel.
      setStatus("unavailable");
      return;
    }

    const peer = createId();
    let previousPeer: string | null = null;
    try {
      const key = `${storagePrefix}:projector:${id}`;
      const navigation = performance.getEntriesByType("navigation")[0] as
        | PerformanceNavigationTiming
        | undefined;
      if (navigation?.type === "reload") previousPeer = sessionStorage.getItem(key);
      sessionStorage.setItem(key, peer);
    } catch {
      // Presence still expires if the browser blocks per-tab storage.
    }
    let lastMessage = performance.now();
    const hello = () => {
      if (latest.current && performance.now() - lastMessage > hiddenExpiry) setStatus("lost");
      wire.postMessage({
        type: "hello",
        peer,
        previousPeer,
        hidden: document.hidden,
        revision: latest.current?.revision,
      });
    };
    const leave = () => wire.postMessage({ type: "leave", peer });
    wire.onmessage = (event: MessageEvent<unknown>) => {
      const msg = event.data;
      if (!record(msg)) return;
      if (msg.type === "operator-left" && latest.current) {
        setStatus("lost");
      } else if (msg.type === "operator") {
        lastMessage = performance.now();
        if (latest.current) setStatus("connected");
      } else if (
        msg.type === "state" &&
        validSnapshot(msg.snapshot) &&
        msg.snapshot.id === id &&
        (!latest.current || msg.snapshot.revision > latest.current.revision)
      ) {
        lastMessage = performance.now();
        latest.current = msg.snapshot;
        setSnapshot(msg.snapshot);
        setStatus("connected");
        setBlobs((previous) => {
          const allowed = msg.snapshot as Snapshot;
          const retained = [...previous].filter(([key]) =>
            allowed.settings.logos.some((slot) => slot.id === key),
          );
          return retained.length === previous.size ? previous : new Map(retained);
        });
      } else if (
        msg.type === "logo" &&
        mediaId(msg.id) &&
        msg.blob instanceof Blob &&
        msg.blob.size <= 2 * 1024 * 1024 &&
        ["image/png", "image/jpeg", "image/webp"].includes(msg.blob.type) &&
        latest.current?.settings.logos.some((slot) => slot.id === msg.id)
      ) {
        const { id: key, blob } = msg;
        setBlobs((previous) => new Map(previous).set(key, blob));
      }
    };
    hello();
    const pulse = window.setInterval(hello, interval);
    document.addEventListener("visibilitychange", hello);
    window.addEventListener("pageshow", hello);
    window.addEventListener("pagehide", leave);
    return () => {
      leave();
      channel.current = null;
      wire.close();
      clearInterval(pulse);
      document.removeEventListener("visibilitychange", hello);
      window.removeEventListener("pageshow", hello);
      window.removeEventListener("pagehide", leave);
    };
  }, [id]);

  const first = snapshot?.settings.logos[0].id;
  const second = snapshot?.settings.logos[1].id;
  useEffect(() => {
    let active = true;
    const unresolved = [...new Set([first, second])].filter((key): key is string =>
      Boolean(key && !blobs.has(key)),
    );
    if (!unresolved.length) return;
    const pending = new Set<string>();
    for (const key of unresolved) {
      void loadMedium(key)
        .catch(() => undefined)
        .then((medium) => {
          if (!active) return;
          if (medium?.kind === "logo") {
            setBlobs((previous) => new Map(previous).set(key, medium.blob));
          } else {
            pending.add(key);
            channel.current?.postMessage({ type: "logo-request", id: key });
          }
        });
    }
    // A recovered operator may still be loading its local files.
    const retry = window.setInterval(() => {
      for (const key of pending) channel.current?.postMessage({ type: "logo-request", id: key });
    }, interval);
    return () => {
      active = false;
      clearInterval(retry);
    };
  }, [first, second, blobs]);
  return { snapshot, blobs, status };
}
