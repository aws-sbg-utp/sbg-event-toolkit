import { useEffect, useRef, useState } from "react";
import { Link, useHref, useLocation, useNavigate } from "react-router";
import { assetUrl } from "../../app/assets";
import { useOperatorChannel } from "./channel";
import { Inspector } from "./Inspector";
import { useAudio, validateMedium } from "./media";
import {
  createId,
  initial,
  mediaId,
  presentationUrl,
  presets,
  references,
  storagePrefix,
  type Preset,
  type SceneSettings,
} from "./model";
import { recoveryLifetime, type Checkpoint, type CustomPreset, type Snapshot } from "./snapshot";
import { StageScene } from "./StageScene";
import {
  collectUnreferencedMedia,
  deletePreset,
  loadWorkspace,
  mediaLimit,
  presetLimit,
  savePreset,
} from "./storage";
import { monotonicNow, readTimer, recoverTimer, type Command } from "./timer";
import { claimSession, useClock } from "./useClock";
import { createSnapshot, useWorkspace } from "./useWorkspace";

const phaseLabels = {
  ready: "Listo",
  running: "En ejecución",
  paused: "En pausa",
  finished: "Finalizado",
};

type Boot = { snapshot: Snapshot; presets: CustomPreset[]; notice: string; recovered?: boolean };

export function OperatorPage() {
  const { search } = useLocation();
  const [boot, setBoot] = useState<Boot>();
  const [offer, setOffer] = useState<{ checkpoint: Checkpoint; presets: CustomPreset[] }>();
  const [starting, setStarting] = useState(false);
  const locks = useRef<AbortController>(undefined);
  const navigate = useNavigate();
  const route = useRef(search);

  useEffect(() => {
    let active = true;
    locks.current = new AbortController();
    const controller = locks.current;
    let hint = new URLSearchParams(route.current).get("session");
    if (!hint) {
      try {
        hint = localStorage.getItem(`${storagePrefix}:last-session`);
      } catch {
        /* The database also indexes recent sessions. */
      }
    }
    const fallback = (notice: string) => {
      if (active) setBoot({ snapshot: createSnapshot(createId()), presets: [], notice });
    };
    const timeout = window.setTimeout(() => {
      fallback("El almacenamiento tarda en responder. Puedes operar en esta ventana.");
      active = false;
    }, 2700);

    void loadWorkspace(mediaId(hint) ? hint : null)
      .then(({ latest, presets: saved, invalid }) => {
        if (!active) return;
        clearTimeout(timeout);
        const age = latest ? Date.now() - latest.wall : Number.POSITIVE_INFINITY;
        if (latest && latest.timer.phase !== "ready" && age <= recoveryLifetime) {
          setOffer({ checkpoint: latest, presets: saved });
        } else {
          setBoot({
            snapshot: createSnapshot(createId(), latest?.settings),
            presets: saved,
            notice: invalid ? "Se omitieron datos locales que no se pudieron leer." : "",
          });
        }
      })
      .catch(() => {
        clearTimeout(timeout);
        fallback("No se pudieron leer los datos locales. Puedes operar en esta ventana.");
      });

    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (!boot) return;
    navigate(`?session=${boot.snapshot.id}`, { replace: true });
    document.getElementById("countdown-operator")?.focus();
  }, [boot, navigate]);

  function start(recover: boolean) {
    if (!offer || starting || !locks.current) return;
    const { checkpoint, presets: saved } = offer;
    function open(snapshot: Snapshot, notice = "") {
      setBoot({ snapshot, presets: saved, notice, recovered: snapshot.id === checkpoint.id });
      setOffer(undefined);
    }
    if (!recover) {
      open(createSnapshot(createId(), checkpoint.settings));
      return;
    }
    setStarting(true);
    claimSession(checkpoint.id, locks.current.signal, (granted) => {
      if (!granted) {
        open(
          createSnapshot(createId(), checkpoint.settings),
          "La sesión anterior no se pudo reclamar. Se abrió una sesión nueva con su configuración.",
        );
        return;
      }
      const recovered = recoverTimer(checkpoint.timer, checkpoint, {
        mono: monotonicNow(),
        wall: Date.now(),
      });
      open(
        {
          version: 1,
          id: checkpoint.id,
          revision: Math.max(checkpoint.revision + 1, Math.floor(monotonicNow() * 1000)),
          settings: checkpoint.settings,
          timer: recovered.timer,
        },
        recovered.uncertain
          ? "Las referencias del reloj cambiaron. Revisa la última lectura, recuperada en pausa."
          : "Sesión recuperada. Puedes activar el audio desde Medios.",
      );
    });
  }

  if (boot) return <ActiveOperator key={boot.snapshot.id} boot={boot} />;
  return (
    <main id="countdown-operator" className="review-main review-loading" tabIndex={-1}>
      <Link className="review-home" to="/">
        ← Herramientas
      </Link>
      <h1>Stage Countdown</h1>
      {offer ? (
        <section aria-labelledby="recover-title">
          <h2 id="recover-title">Hay una sesión reciente</h2>
          <p>
            Recupera el reloj de «{offer.checkpoint.settings.title.trim() || "Stage Countdown"}» o
            prepara una cuenta nueva con su configuración.
          </p>
          <div className="review-inline">
            <button className="review-open" disabled={starting} onClick={() => start(true)}>
              Recuperar sesión
            </button>
            <button
              className="review-quiet-button"
              disabled={starting}
              onClick={() => start(false)}
            >
              Empezar de cero
            </button>
          </div>
        </section>
      ) : (
        <output>Preparando Stage Countdown…</output>
      )}
    </main>
  );
}

function ActiveOperator({ boot }: { boot: Boot }) {
  const workspace = useWorkspace(boot.snapshot);
  const { snapshot, media, current, missing, saveState } = workspace;
  const { settings, timer } = snapshot;
  const [savedPresets, setSavedPresets] = useState(boot.presets);
  const [temporary, setTemporary] = useState<ReadonlySet<string>>(() => new Set());
  const [invalidDuration, setInvalidDuration] = useState(false);
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const [configKey, setConfigKey] = useState(0);
  const [notice, setNotice] = useState(boot.notice);
  const [issue, setIssue] = useState("");
  const generations = useRef(new Map<string | number, number>());
  const peerState = useOperatorChannel(snapshot, media);
  const now = useClock(timer.phase);
  const reading = readTimer(timer, now, settings.threshold);
  const locked = timer.phase === "running" || timer.phase === "paused";
  const projected = useHref(presentationUrl(snapshot.id));
  const audio = useAudio(
    settings.audio ? media.get(settings.audio)?.blob : undefined,
    settings.volume,
    settings.loop,
    setIssue,
  );
  const stop = audio.stop;
  const retainCachedMedia = workspace.retainCachedMedia;
  useEffect(() => {
    retainCachedMedia(
      new Set([
        ...references(settings),
        ...savedPresets.flatMap((preset) => references(preset.settings)),
      ]),
    );
  }, [retainCachedMedia, settings, savedPresets]);

  useEffect(() => {
    // A recovered session already holds its lock. A generated session acquires it for its lifetime.
    if (boot.recovered) return;
    const controller = new AbortController();
    claimSession(snapshot.id, controller.signal, () => {});
    return () => controller.abort();
  }, [boot.recovered, snapshot.id]);

  function run(action: Command) {
    if (action === "start" && invalidDuration) return;
    if (action === "reset" && locked && !window.confirm("¿Reiniciar el reloj de esta sesión?"))
      return;
    const phase = workspace.run(action);
    if (!settings.linked) return;
    if (action === "start" && phase === "running") audio.play();
    else if (action === "reset" || phase === "finished") audio.stop();
    else if (phase === "paused") audio.pause();
  }

  const finish = useRef(() => {});
  useEffect(() => {
    finish.current = () => run("tick");
  });
  useEffect(() => {
    if (timer.phase === "running" && reading.phase === "finished") finish.current();
  }, [reading.phase, timer.phase]);

  const toggle = useRef(() => {});
  useEffect(() => {
    toggle.current = () => {
      if (timer.phase === "running" || timer.phase === "paused" || timer.phase === "ready") {
        run(timer.phase === "running" ? "pause" : "start");
      }
    };
  });
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        event.code !== "Space" ||
        event.defaultPrevented ||
        event.repeat ||
        event.altKey ||
        event.shiftKey ||
        event.ctrlKey ||
        event.metaKey ||
        target?.isContentEditable ||
        target?.closest(
          "a, button, input, textarea, select, [role=button], [role=dialog], [tabindex]:not(main)",
        ) ||
        document.querySelector("dialog[open]")
      )
        return;
      event.preventDefault();
      toggle.current();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function apply(settings: SceneSettings, id: string | null) {
    generations.current.clear();
    stop();
    workspace.change(settings, true);
    setActivePreset(id);
    setConfigKey((key) => key + 1);
  }

  function pickPreset(preset: Preset | CustomPreset) {
    if (locked) return;
    if (typeof preset === "string") apply(presets[preset].settings, preset);
    else apply(preset.settings, preset.id);
    setNotice("");
  }

  async function writePreset(name: string, action: "new" | "update" | "duplicate") {
    setIssue("");
    if (!name.trim() || name.trim().length > 60) return false;
    if (action !== "update" && savedPresets.length >= presetLimit) {
      setIssue("Puedes guardar hasta 30 presets. Elimina uno antes de crear otro.");
      return false;
    }
    if (
      action === "update" &&
      !window.confirm("¿Actualizar este preset con la configuración actual?")
    )
      return false;
    const selected = savedPresets.find((item) => item.id === activePreset);
    const preset: CustomPreset = {
      id: action === "update" && selected ? selected.id : createId(),
      name:
        action === "duplicate" && name === selected?.name
          ? `${name.slice(0, 53)} (copia)`
          : name.trim(),
      settings: action === "duplicate" && selected ? selected.settings : current.current.settings,
    };
    if (workspace.hasUnsavedMedia(preset.settings)) {
      setIssue("Hay un medio sin recuperar. Vuelve a seleccionarlo o quítalo antes de guardar.");
      return false;
    }
    try {
      await savePreset(preset, workspace.files.current);
      setTemporary((ids) => new Set([...ids].filter((id) => id !== preset.id)));
      setSavedPresets((items) => [...items.filter((item) => item.id !== preset.id), preset]);
      if (action !== "duplicate") setActivePreset(preset.id);
      setNotice(
        action === "duplicate" ? "Preset duplicado." : "Preset guardado en este navegador.",
      );
      if (action === "update") void collectUnreferencedMedia(Date.now()).catch(() => {});
      return true;
    } catch (error) {
      if (error instanceof Error && error.message === "Límite de presets") {
        setIssue("Puedes guardar hasta 30 presets. Elimina uno antes de crear otro.");
        return false;
      }
      setSavedPresets((items) => [...items.filter((item) => item.id !== preset.id), preset]);
      setTemporary((ids) => new Set(ids).add(preset.id));
      if (action !== "duplicate") setActivePreset(preset.id);
      setNotice(
        "El preset sólo está disponible en esta ventana. El navegador no guardó los cambios.",
      );
      return true;
    }
  }

  async function removePreset() {
    if (!activePreset || !window.confirm("¿Eliminar este preset guardado?")) return;
    try {
      if (temporary.has(activePreset)) {
        setTemporary((ids) => new Set([...ids].filter((id) => id !== activePreset)));
      } else {
        await deletePreset(activePreset);
      }
      setSavedPresets((items) => items.filter((item) => item.id !== activePreset));
      setActivePreset(null);
      setNotice(
        temporary.has(activePreset)
          ? "Se retiró el preset de esta ventana. Cualquier versión guardada se conserva."
          : "Preset eliminado. La configuración actual se conserva.",
      );
      void collectUnreferencedMedia(Date.now()).catch(() => {});
    } catch {
      setIssue("No se pudo eliminar el preset.");
    }
  }

  async function pickMedium(file: File | null, slot: "audio" | 0 | 1) {
    setIssue("");
    const token = performance.now();
    generations.current.set(slot, token);
    try {
      const medium = file ? await validateMedium(file, slot === "audio" ? "audio" : "logo") : null;
      if (generations.current.get(slot) !== token) return;
      if (medium) {
        const config = current.current.settings;
        const retained = new Set([
          ...savedPresets.flatMap((preset) => references(preset.settings)),
          ...(slot === "audio" ? [] : [config.audio]),
          ...config.logos.filter((_, index) => slot !== index).map((logo) => logo.id),
        ]);
        const retainedBytes = [...workspace.files.current.values()]
          .filter((item) => retained.has(item.id))
          .reduce((sum, item) => sum + item.blob.size, 0);
        if (retainedBytes + medium.blob.size > mediaLimit)
          throw new Error("Se alcanzaron los 64 MiB de medios. Quita recursos que ya no uses.");
      }
      if (slot === "audio") stop();
      workspace.updateMedium(medium, slot);
      setNotice("");
    } catch (error) {
      if (generations.current.get(slot) === token)
        setIssue(error instanceof Error ? error.message : "No se pudo incorporar el archivo.");
    }
  }

  const presetName =
    savedPresets.find((item) => item.id === activePreset)?.name ??
    (activePreset && activePreset in presets
      ? presets[activePreset as Preset].name
      : "Configuración actual");
  const state = reading.warning ? "warning" : reading.phase;

  return (
    <div className="countdown-review">
      <a
        className="skip-link"
        href="#countdown-operator"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("countdown-operator")?.focus();
        }}
      >
        Saltar a los controles
      </a>
      <header className="review-header">
        <div className="review-header-inner">
          <div className="review-identity">
            <Link to="/" className="review-home">
              <span aria-hidden="true">←</span> Herramientas
            </Link>
            <div className="review-heading">
              <img
                src={assetUrl("icons/pixel/clock/clock-purple.svg")}
                alt=""
                width="25"
                height="25"
              />
              <h1>Stage Countdown</h1>
            </div>
          </div>
          <a
            href={projected}
            target="_blank"
            rel="noopener noreferrer"
            className="review-open"
            aria-label="Abrir presentación en una pestaña nueva"
          >
            Abrir presentación <span aria-hidden="true">↗</span>
          </a>
        </div>
      </header>

      <main className="review-main" id="countdown-operator" tabIndex={-1}>
        <div className="review-summary">
          <span className="review-tag">
            {peerState.peers > 0 ? "Presentación conectada" : "Sin presentación conectada"}
          </span>
          <span>
            {saveState === "saved"
              ? "Configuración guardada"
              : saveState === "saving"
                ? "Guardando…"
                : "Cambios sólo en esta sesión"}
          </span>
          {!peerState.available && (
            <span>La comunicación entre ventanas no está disponible en este navegador.</span>
          )}
          {missing.length > 0 && <span>Hay archivos que no se pudieron recuperar.</span>}
        </div>
        {issue && (
          <p className="review-notice" role="alert">
            <span>{issue}</span>
            <button type="button" aria-label="Cerrar aviso de error" onClick={() => setIssue("")}>
              ×
            </button>
          </p>
        )}
        {notice && (
          <output className="review-notice">
            <span>{notice}</span>
            <button type="button" aria-label="Cerrar mensaje" onClick={() => setNotice("")}>
              ×
            </button>
          </output>
        )}
        <div className="review-grid">
          <section className="review-workspace" aria-labelledby="preview-title">
            <div className="review-workspace-header">
              <div>
                <h2 id="preview-title">Vista previa</h2>
                <span>{presetName}</span>
              </div>
              <span className="review-ratio">
                16:9 <span aria-hidden="true">/</span>{" "}
                {settings.layout === "complete" ? "Completo" : "Esencial"}
              </span>
            </div>
            <div className="review-frame">
              <StageScene
                settings={settings}
                reading={reading}
                logos={Object.fromEntries([...media].map(([id, value]) => [id, value.blob]))}
              />
            </div>
            <div className="review-transport">
              <output className="review-status" data-phase={state}>
                <span aria-hidden="true" />
                {reading.warning ? "Tiempo por terminar" : phaseLabels[reading.phase]}
              </output>
              <div className="review-transport-actions" aria-label="Controles temporales">
                {settings.clock === "countdown" && locked && (
                  <>
                    <button
                      className="review-quiet-button"
                      aria-label="Restar un minuto"
                      onClick={() => run("subtract")}
                    >
                      −1 min
                    </button>
                    <button
                      className="review-quiet-button"
                      aria-label="Añadir un minuto"
                      onClick={() => run("add")}
                    >
                      +1 min
                    </button>
                  </>
                )}
                <button
                  className="review-quiet-button"
                  disabled={timer.phase === "ready"}
                  onClick={() => run("reset")}
                >
                  Reiniciar
                </button>
                {settings.clock === "stopwatch" && timer.phase === "paused" && (
                  <button className="review-quiet-button" onClick={() => run("finish")}>
                    Finalizar
                  </button>
                )}
                {timer.phase !== "finished" && (
                  <button
                    className="review-transport-main"
                    disabled={invalidDuration}
                    onClick={() => run(timer.phase === "running" ? "pause" : "start")}
                  >
                    <span aria-hidden="true">{timer.phase === "running" ? "Ⅱ" : "▶"}</span>
                    {timer.phase === "running"
                      ? "Pausar"
                      : timer.phase === "paused"
                        ? "Reanudar"
                        : "Iniciar"}
                  </button>
                )}
              </div>
            </div>
          </section>
          <Inspector
            settings={settings}
            locked={locked}
            configKey={configKey}
            activePreset={activePreset}
            savedPresets={savedPresets}
            temporary={temporary}
            onDurationInvalid={setInvalidDuration}
            onPreset={pickPreset}
            onSavePreset={writePreset}
            onDeletePreset={() => void removePreset()}
            media={media}
            audio={audio}
            onRestore={() => {
              if (
                window.confirm(
                  "¿Restaurar la configuración inicial y reiniciar el reloj? Los presets guardados se conservan.",
                )
              )
                apply(initial, null);
            }}
            onSettings={(patch) => {
              if ((patch.duration !== undefined || patch.clock !== undefined) && locked) return;
              workspace.change(patch);
            }}
            onMedium={(file, slot) => void pickMedium(file, slot)}
          />
        </div>
        {/* oxlint-disable-next-line jsx-a11y/media-has-caption -- Operates user-supplied ambient audio through the labelled inspector controls. */}
        <audio
          ref={audio.element}
          aria-hidden="true"
          src={audio.source}
          preload="auto"
          onPlay={() => audio.setPlaying(true)}
          onPause={() => audio.setPlaying(false)}
          onEnded={() => audio.setPlaying(false)}
          onError={() => {
            if (audio.source) setIssue("El navegador no pudo reproducir el archivo de audio.");
          }}
        />
      </main>
    </div>
  );
}
