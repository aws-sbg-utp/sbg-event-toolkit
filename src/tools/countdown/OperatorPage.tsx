import { useState } from "react";
import { Link, useLocation } from "react-router";
import { assetUrl } from "../../app/assets";
import { presentationUrl, presets, readDemo, samples, type Preset } from "./demo";
import { Inspector } from "./Inspector";
import { StageScene } from "./StageScene";

export function OperatorPage() {
  const { search } = useLocation();
  const [demo, setDemo] = useState(() => readDemo(search));
  const { settings, sample, preset } = demo;
  const setSample = (next: typeof sample) => setDemo((current) => ({ ...current, sample: next }));
  const applyPreset = (next: Preset) =>
    setDemo({ preset: next, settings: { ...presets[next].settings }, sample: "ready" });
  const playing = sample === "running" || sample === "hours" || sample === "warning";
  const action = playing
    ? "Pausar muestra"
    : sample === "paused"
      ? "Reanudar muestra"
      : "Iniciar muestra";

  return (
    <div className="countdown-review">
      <a
        className="skip-link"
        href="#revision-countdown"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("revision-countdown")?.focus();
        }}
      >
        Saltar a la revisión
      </a>
      <header className="review-header">
        <div className="review-header-inner">
          <div className="review-identity">
            <Link to="/" className="review-home">
              <span aria-hidden="true">←</span> <span>Herramientas</span>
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
          <Link
            to={presentationUrl(demo)}
            target="_blank"
            rel="noopener noreferrer"
            className="review-open"
            aria-label="Abrir presentación en una pestaña nueva"
          >
            Abrir presentación <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </header>

      <main className="review-main" id="revision-countdown" tabIndex={-1}>
        <div className="review-summary">
          <span className="review-tag">Revisión visual</span>
          <p>
            Los cambios se reflejan en la vista previa. Cada ventana se abre con una copia fija.
          </p>
        </div>
        <div className="review-grid">
          <section className="review-workspace" aria-labelledby="preview-title">
            <div className="review-workspace-header">
              <div>
                <h2 id="preview-title">Vista previa</h2>
                <span>{presets[preset].name}</span>
              </div>
              <span className="review-ratio">
                16:9 <span aria-hidden="true">/</span>{" "}
                {settings.layout === "complete" ? "Completo" : "Esencial"}
              </span>
            </div>
            <div className="review-frame">
              <StageScene settings={settings} sample={sample} />
            </div>
            <div className="review-transport">
              <output className="review-status" data-sample={sample}>
                <span aria-hidden="true" />
                {sample === "hours" ? "En ejecución" : samples[sample].label}
              </output>
              <div className="review-transport-actions" aria-label="Controles de muestra">
                <button
                  type="button"
                  className="review-quiet-button"
                  onClick={() => setSample("ready")}
                >
                  Reiniciar muestra
                </button>
                <button
                  type="button"
                  className="review-transport-main"
                  onClick={() => setSample(playing ? "paused" : "running")}
                >
                  <span aria-hidden="true">{playing ? "Ⅱ" : "▶"}</span> {action}
                </button>
              </div>
            </div>
          </section>
          <Inspector
            settings={settings}
            sample={sample}
            preset={preset}
            onSample={setSample}
            onPreset={applyPreset}
            onSettings={(patch) =>
              setDemo((current) => ({ ...current, settings: { ...current.settings, ...patch } }))
            }
          />
        </div>
      </main>
    </div>
  );
}
