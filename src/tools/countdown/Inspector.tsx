import { useState } from "react";
import type { ReactNode } from "react";
import {
  longContent,
  presets,
  presetKeys,
  sampleKeys,
  samples,
  textFields,
  type Preset,
  type Sample,
  type SceneSettings,
} from "./demo";

const sections = {
  time: "Tiempo",
  content: "Contenido",
  appearance: "Apariencia",
  media: "Medios",
  presets: "Presets",
} as const;

type Section = keyof typeof sections;
const sectionKeys = Object.keys(sections) as Section[];
const textKeys = Object.keys(textFields) as (keyof typeof textFields)[];

function Toggle({
  checked,
  onChange,
  children,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <label className="review-toggle">
      <span>{children}</span>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

type InspectorProps = {
  settings: SceneSettings;
  sample: Sample;
  preset: Preset;
  onSample: (sample: Sample) => void;
  onPreset: (preset: Preset) => void;
  onSettings: (patch: Partial<SceneSettings>) => void;
};

export function Inspector({
  settings,
  sample,
  preset,
  onSample,
  onPreset,
  onSettings,
}: InspectorProps) {
  const [section, setSection] = useState<Section>("time");
  const [volume, setVolume] = useState(50);
  const [loop, setLoop] = useState(false);
  const duration = settings.duration.split(":");

  return (
    <aside className="review-inspector" aria-labelledby="inspector-title">
      <div className="review-inspector-header">
        <h2 id="inspector-title">Configuración</h2>
        <button type="button" className="review-link" onClick={() => setSection("presets")}>
          Ver presets <span aria-hidden="true">↗</span>
        </button>
      </div>
      <nav className="review-sections" aria-label="Secciones de configuración">
        {sectionKeys.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={section === key}
            onClick={() => setSection(key)}
          >
            {sections[key]}
          </button>
        ))}
      </nav>

      <div className="review-panel" key={section}>
        {section === "time" && (
          <>
            <label className="review-field">
              <span>Modo temporal</span>
              <select
                value={settings.clock}
                onChange={(event) => {
                  onSettings({
                    clock: event.target.value === "stopwatch" ? "stopwatch" : "countdown",
                  });
                  onSample("ready");
                }}
              >
                <option value="countdown">Cuenta regresiva</option>
                <option value="stopwatch">Cronómetro</option>
              </select>
            </label>
            {settings.clock === "countdown" && (
              <fieldset className="review-duration">
                <legend>Duración inicial</legend>
                <div>
                  {["Horas", "Minutos", "Segundos"].map((label, index) => (
                    <label key={label} className="review-field">
                      <input
                        type="number"
                        min={0}
                        max={index === 0 ? 23 : 59}
                        step={1}
                        inputMode="numeric"
                        value={duration[index]}
                        onChange={(event) => {
                          const limit = index === 0 ? 23 : 59;
                          const value = Math.min(
                            limit,
                            Math.max(0, Math.trunc(event.target.valueAsNumber || 0)),
                          );
                          const next = duration.map((part, partIndex) =>
                            partIndex === index ? String(value).padStart(2, "0") : part,
                          );
                          onSettings({ duration: next.join(":") });
                          onSample("ready");
                        }}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <label className="review-field review-sample-field">
              <span>Estado de muestra</span>
              <select value={sample} onChange={(event) => onSample(event.target.value as Sample)}>
                {sampleKeys.map((key) => (
                  <option key={key} value={key}>
                    {samples[key].label}
                  </option>
                ))}
              </select>
            </label>
            <p className="review-help">Los estados usan lecturas fijas para la revisión visual.</p>
          </>
        )}

        {section === "content" && (
          <>
            <button
              type="button"
              className="review-quiet-button"
              onClick={() => onSettings(longContent)}
            >
              Probar contenido extenso
            </button>
            {textKeys.map((key) => (
              <label key={key} className="review-field">
                <span>{textFields[key].label}</span>
                {textFields[key].limit >= 100 ? (
                  <textarea
                    rows={2}
                    maxLength={textFields[key].limit}
                    value={settings[key]}
                    onChange={(event) => onSettings({ [key]: event.target.value })}
                  />
                ) : (
                  <input
                    type="text"
                    maxLength={textFields[key].limit}
                    value={settings[key]}
                    onChange={(event) => onSettings({ [key]: event.target.value })}
                  />
                )}
              </label>
            ))}
          </>
        )}

        {section === "appearance" && (
          <>
            <fieldset className="review-layout-options">
              <legend>Composición</legend>
              <div>
                <label>
                  <input
                    name="visual-layout"
                    type="radio"
                    checked={settings.layout === "complete"}
                    onChange={() => onSettings({ layout: "complete" })}
                  />
                  <span>Completo</span>
                </label>
                <label>
                  <input
                    name="visual-layout"
                    type="radio"
                    checked={settings.layout === "essential"}
                    onChange={() => onSettings({ layout: "essential" })}
                  />
                  <span>Esencial</span>
                </label>
              </div>
            </fieldset>
            <label className="review-field">
              <span>Acento institucional</span>
              <select
                value={settings.accent}
                onChange={(event) =>
                  onSettings({ accent: event.target.value as SceneSettings["accent"] })
                }
              >
                <option value="purple">Morado</option>
                <option value="amber">Ámbar</option>
                <option value="mint">Menta</option>
              </select>
            </label>
            <div className="review-toggle-stack">
              <Toggle
                checked={settings.grid}
                disabled={settings.layout === "essential"}
                onChange={(grid) => onSettings({ grid })}
              >
                Cuadrícula de fondo
              </Toggle>
              <Toggle
                checked={settings.progress}
                disabled={settings.clock === "stopwatch"}
                onChange={(progress) => onSettings({ progress })}
              >
                Barra de progreso
              </Toggle>
              <Toggle
                checked={settings.showTicker}
                disabled={settings.layout === "essential"}
                onChange={(showTicker) => onSettings({ showTicker })}
              >
                Mostrar ticker
              </Toggle>
            </div>
          </>
        )}

        {section === "media" && (
          <>
            <h3>Logos</h3>
            <div className="review-toggle-stack">
              <Toggle checked={settings.marks} onChange={(marks) => onSettings({ marks })}>
                Marca del SBG UTP
              </Toggle>
              <Toggle
                checked={settings.extraMarks}
                disabled={settings.layout === "essential"}
                onChange={(extraMarks) => onSettings({ extraMarks })}
              >
                Logos adicionales de muestra
              </Toggle>
            </div>
            <h3 className="review-media-heading">Audio ambiente</h3>
            <p className="review-help">
              Controles de muestra. La reproducción y carga de archivos se integrarán en la fase
              funcional.
            </p>
            <label className="review-field review-volume">
              <span>
                Volumen <strong>{volume}%</strong>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={volume}
                onChange={(event) => setVolume(event.target.valueAsNumber)}
              />
            </label>
            <Toggle checked={loop} onChange={setLoop}>
              Repetir en bucle
            </Toggle>
          </>
        )}

        {section === "presets" && (
          <>
            <p className="review-help">
              Selecciona una configuración para cargar su muestra visual.
            </p>
            <div className="review-presets">
              {presetKeys.map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={preset === key}
                  onClick={() => onPreset(key)}
                >
                  <span>
                    <strong>{presets[key].name}</strong>
                    <small>{presets[key].hint}</small>
                  </span>
                  <span className="review-preset-indicator" aria-hidden="true">
                    {preset === key ? "✓" : "↗"}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
