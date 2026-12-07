import { references, type SceneSettings } from "./model";
import {
  checkpointExpired,
  validCheckpoint,
  validPreset,
  type Checkpoint,
  type CustomPreset,
} from "./snapshot";
import { monotonicNow } from "./timer";

export type Medium = { id: string; kind: "logo" | "audio"; name: string; blob: Blob };
const stores = { sessions: "countdownState", presets: "countdownPresets", media: "countdownMedia" };
export const mediaLimit = 64 * 1024 * 1024;
export const presetLimit = 30;
let connection: Promise<IDBDatabase> | undefined;

function openDatabase() {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("sbg-event-toolkit", 1);
    let blocked = false;
    request.onupgradeneeded = () => {
      for (const name of Object.values(stores)) {
        if (!request.result.objectStoreNames.contains(name))
          request.result.createObjectStore(name, { keyPath: "id" });
      }
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      blocked = true;
      reject(new Error("Almacenamiento ocupado"));
    };
    request.onsuccess = () => {
      const db = request.result;
      // A blocked request can complete after a different caller has retried.
      if (blocked) {
        db.close();
        return;
      }
      db.onversionchange = () => {
        db.close();
        connection = undefined;
      };
      resolve(db);
    };
  }).catch((error: unknown) => {
    connection = undefined;
    throw error;
  });
  return connection;
}

function result<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transact<T>(
  names: string[],
  mode: IDBTransactionMode,
  operation: (transaction: IDBTransaction) => Promise<T>,
) {
  const transaction = (await openDatabase()).transaction(names, mode);
  const done = new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("Operación cancelada"));
  });
  const [value] = await Promise.all([
    operation(transaction).catch((error: unknown) => {
      try {
        transaction.abort();
      } catch {
        /* May already have aborted. */
      }
      throw error;
    }),
    done,
  ]);
  return value;
}

export function loadWorkspace(id: string | null) {
  return transact([stores.sessions, stores.presets], "readonly", async (tx) => {
    const [sessions, presets] = await Promise.all([
      result(tx.objectStore(stores.sessions).getAll()),
      result(tx.objectStore(stores.presets).getAll()),
    ]);
    const valid = sessions.filter(validCheckpoint).sort((a, b) => b.wall - a.wall);
    const latest = valid.find((session) => session.id === id) ?? valid[0];
    return {
      latest,
      presets: presets.filter(validPreset),
      invalid: valid.length !== sessions.length || presets.some((entry) => !validPreset(entry)),
    };
  });
}

export function loadMedium(id: string): Promise<Medium | undefined> {
  return transact([stores.media], "readonly", async (tx) => {
    const medium = (await result(tx.objectStore(stores.media).get(id))) as Medium | undefined;
    if (
      medium?.id === id &&
      medium.blob instanceof Blob &&
      typeof medium.name === "string" &&
      ((medium.kind === "logo" &&
        medium.blob.size <= 2 * 1024 * 1024 &&
        ["image/png", "image/jpeg", "image/webp"].includes(medium.blob.type)) ||
        (medium.kind === "audio" &&
          medium.blob.size <= 25 * 1024 * 1024 &&
          ["audio/mpeg", "audio/wav"].includes(medium.blob.type)))
    )
      return medium;
    return undefined;
  });
}

async function retainMedia(
  tx: IDBTransaction,
  settings: SceneSettings,
  media: ReadonlyMap<string, Medium>,
) {
  const store = tx.objectStore(stores.media);
  const known = await result(store.getAllKeys());
  const missing = references(settings).filter((id) => !known.includes(id));
  const additions = [...new Set(missing)].map((id) => media.get(id));
  // Missing legacy references are preserved in configurations as recoverable placeholders.
  const available = additions.filter((item) => item !== undefined);
  if (!available.length) return;
  const current = (await result(store.getAll())) as Medium[];
  if (
    [...current, ...available].reduce((sum, item) => sum + (item.blob?.size ?? 0), 0) > mediaLimit
  ) {
    throw new Error("Se alcanzaron los 64 MiB de medios");
  }
  await Promise.all(available.map((item) => result(store.put(item))));
}

export function saveCheckpoint(checkpoint: Checkpoint, media: ReadonlyMap<string, Medium>) {
  return transact([stores.sessions, stores.media], "readwrite", async (tx) => {
    const workspace = tx.objectStore(stores.sessions);
    const previous = await result(workspace.get(checkpoint.id));
    if (validCheckpoint(previous) && previous.revision > checkpoint.revision) return;
    await retainMedia(tx, checkpoint.settings, media);
    await result(workspace.put(checkpoint));
  });
}

export function savePreset(preset: CustomPreset, media: ReadonlyMap<string, Medium>) {
  return transact([stores.presets, stores.media], "readwrite", async (tx) => {
    const store = tx.objectStore(stores.presets);
    const keys = await result(store.getAllKeys());
    if (!keys.includes(preset.id) && keys.length >= presetLimit)
      throw new Error("Límite de presets");
    await retainMedia(tx, preset.settings, media);
    await result(store.put(preset));
  });
}

export function deletePreset(id: string) {
  return transact([stores.presets], "readwrite", async (tx) => {
    await result(tx.objectStore(stores.presets).delete(id));
  });
}

export function collectUnreferencedMedia(now: number) {
  const mono = monotonicNow();
  return transact(Object.values(stores), "readwrite", async (tx) => {
    const workspaces = tx.objectStore(stores.sessions);
    const media = tx.objectStore(stores.media);
    const [saved, presets, keys] = await Promise.all([
      result(workspaces.getAll()),
      result(tx.objectStore(stores.presets).getAll()),
      result(media.getAllKeys()),
    ]);
    const all = saved.filter(validCheckpoint).sort((a, b) => b.wall - a.wall);
    // Only expire a checkpoint when both clocks agree it is older than the retention period.
    const keep = all.filter((item, index) => index === 0 || !checkpointExpired(item, now, mono));
    const referenced = new Set(
      [...keep, ...presets.filter(validPreset)].flatMap((entry) => references(entry.settings)),
    );
    // Preserve media if an invalid record prevents us from determining its ownership.
    if (saved.length !== all.length || presets.some((preset) => !validPreset(preset))) return;
    await Promise.all([
      ...all
        .filter((item) => !keep.includes(item))
        .map((item) => result(workspaces.delete(item.id))),
      ...keys
        .filter((key) => typeof key === "string" && !referenced.has(key))
        .map((key) => result(media.delete(key))),
    ]);
  });
}
