import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  durationMs,
  presets,
  presetKeys,
  textFields,
  type Preset,
  type SceneSettings,
} from "./model";
import type { CustomPreset } from "./snapshot";
import type { Medium } from "./storage";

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
  locked: boolean;
  activePreset: string | null;
  configKey: number;
  savedPresets: CustomPreset[];
  temporary: ReadonlySet<string>;
  onDurationInvalid: (invalid: boolean) => void;
  onPreset: (preset: Preset | CustomPreset) => void;
  onSavePreset: (name: string, action: "new" | "update" | "duplicate") => Promise<boolean>;
  onDeletePreset: () => void;
  onRestore: () => void;
  onSettings: (patch: Partial<SceneSettings>) => void;
  onMedium: (file: File | null, slot: 0 | 1 | "audio") => void;
  media: ReadonlyMap<string, Medium>;
  audio: {
    playing: boolean;
    source?: string;
    play: () => void;
    pause: () => void;
    stop: () => void;
  };
};

function DurationFields({ settings, onSettings, locked, onDurationInvalid }: InspectorProps) {
  const [draft, setDraft] = useState<string[]>(() => settings.duration.split(":"));
  const parsed = draft
    .map((part) => (/^\d{1,2}$/.test(part) ? part.padStart(2, "0") : "-"))
    .join(":");
  const invalid = durationMs(parsed) === null;
  useEffect(() => () => onDurationInvalid(false), [onDurationInvalid]);
  return (
    <fieldset
      className="review-duration"
      disabled={locked}
      aria-describedby={invalid ? "duration-error" : undefined}
    >
      <legend>Duración inicial</legend>
      <div>
        {["Horas", "Minutos", "Segundos"].map((label, index) => (
          <label key={label} className="review-field">
            <input
              type="text"
              maxLength={2}
              inputMode="numeric"
              aria-invalid={invalid}
              value={draft[index]}
              onChange={(event) => {
                const value = event.target.value;
                const next = draft.map((part, position) => (position === index ? value : part));
                setDraft(next);
                const duration = next
                  .map((part) => (/^\d{1,2}$/.test(part) ? part.padStart(2, "0") : "-"))
                  .join(":");
                const valid = durationMs(duration) !== null;
                onDurationInvalid(!valid);
                if (valid) onSettings({ duration });
              }}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
      {invalid && (
        <p id="duration-error" className="review-help">
          Introduce entre 00:00:01 y 23:59:59. Mientras tanto se conserva la última duración válida.
        </p>
      )}
    </fieldset>
  );
}

function ThresholdField({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  const valid = /^\d{1,3}$/.test(draft) && Number(draft) <= 600;
  return (
    <label className="review-field review-threshold-field">
      <span>Aviso de tiempo restante (segundos)</span>
      <input
        type="text"
        inputMode="numeric"
        maxLength={3}
        value={draft}
        aria-invalid={!valid}
        aria-describedby={!valid ? "threshold-error" : undefined}
        onChange={(event) => {
          const next = event.target.value;
          setDraft(next);
          if (/^\d{1,3}$/.test(next) && Number(next) <= 600) onChange(Number(next));
        }}
      />
      {!valid && (
        <small id="threshold-error" className="review-help">
          Introduce un valor de 0 a 600 segundos. Se conserva el último umbral válido.
        </small>
      )}
    </label>
  );
}

function FileSlot({
  name,
  accept,
  medium,
  referenced,
  onFile,
}: {
  name: string;
  accept: string;
  medium?: Medium;
  referenced: boolean;
  onFile: (file: File | null) => void;
}) {
  return (
    <div className="review-file-slot">
      <label className="review-field">
        <span>{name}</span>
        <input
          type="file"
          accept={accept}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) onFile(file);
          }}
        />
      </label>
      {referenced && (
        <div className="review-inline">
          <span className="review-help review-filename">
            {medium?.name ?? "Archivo no disponible"}
          </span>
          <button
            type="button"
            className="review-link"
            onClick={() => onFile(null)}
            aria-label={`Quitar ${name}`}
          >
            Quitar
          </button>
        </div>
      )}
    </div>
  );
}

export function Inspector(props: InspectorProps) {
  const {
    settings,
    locked,
    activePreset,
    savedPresets,
    temporary,
    onPreset,
    onSavePreset,
    onDeletePreset,
    onRestore,
    onSettings,
    onMedium,
    media,
    audio,
  } = props;
  const [section, setSection] = useState<Section>("time");
  const [name, setName] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const selected = savedPresets.find((item) => item.id === activePreset);
  const grouped = name ?? selected?.name ?? "";
  async function save(action: "new" | "update" | "duplicate") {
    setSaving(true);
    try {
      if (await onSavePreset(grouped, action)) setName(null);
    } finally {
      setSaving(false);
    }
  }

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
                disabled={locked}
                onChange={(event) =>
                  onSettings({
                    clock: event.target.value === "stopwatch" ? "stopwatch" : "countdown",
                  })
                }
              >
                <option value="countdown">Cuenta regresiva</option>
                <option value="stopwatch">Cronómetro</option>
              </select>
            </label>
            {settings.clock === "countdown" && (
              <>
                <DurationFields key={props.configKey} {...props} />
                <ThresholdField
                  key={props.configKey}
                  value={settings.threshold}
                  onChange={(threshold) => onSettings({ threshold })}
                />
                <p className="review-help">
                  Usa 0 para desactivar el aviso. Durante la cuenta puedes ajustar ±1 min desde los
                  controles.
                </p>
              </>
            )}
            {locked && (
              <p className="review-help">
                Reinicia el reloj para cambiar el modo o la duración inicial.
              </p>
            )}
          </>
        )}

        {section === "content" && (
          <>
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
            <Toggle checked={settings.marks} onChange={(marks) => onSettings({ marks })}>
              Marca del SBG UTP
            </Toggle>
            {([0, 1] as const).map((index) => {
              const slot = settings.logos[index];
              return (
                <div key={index} className="review-file-group">
                  <FileSlot
                    name={`Logo ${index + 1}`}
                    accept="image/png,image/jpeg,image/webp"
                    medium={slot.id ? media.get(slot.id) : undefined}
                    referenced={slot.id !== null}
                    onFile={(file) => onMedium(file, index)}
                  />
                  {slot.id && (
                    <label className="review-field">
                      <span>Soporte del logo {index + 1}</span>
                      <select
                        value={slot.backing}
                        onChange={(event) => {
                          const logos: SceneSettings["logos"] = [...settings.logos];
                          logos[index] = {
                            ...slot,
                            backing: event.target.value === "light" ? "light" : "dark",
                          };
                          onSettings({ logos });
                        }}
                      >
                        <option value="dark">Oscuro</option>
                        <option value="light">Claro</option>
                      </select>
                    </label>
                  )}
                </div>
              );
            })}
            <p className="review-help">
              PNG, JPEG o WebP. Hasta 2 MiB y 2048 × 2048 px por logo. Los logos adicionales se
              muestran en Completo.
            </p>
            <h3 className="review-media-heading">Audio ambiente</h3>
            <FileSlot
              name="Archivo de audio"
              accept=".mp3,.wav,audio/mpeg,audio/wav"
              medium={settings.audio ? media.get(settings.audio) : undefined}
              referenced={settings.audio !== null}
              onFile={(file) => onMedium(file, "audio")}
            />
            <p className="review-help">
              MP3 o WAV, hasta 25 MiB. El sonido sale de esta ventana. Comprueba la captura de audio
              en tu videollamada.
            </p>
            <div className="review-inline">
              <button
                type="button"
                className="review-quiet-button"
                disabled={!audio.source}
                onClick={audio.play}
              >
                {settings.linked ? "Probar audio" : "Reproducir audio"}
              </button>
              <button
                type="button"
                className="review-link"
                disabled={!audio.playing}
                onClick={audio.pause}
              >
                Pausar audio
              </button>
              <button
                type="button"
                className="review-link"
                disabled={!audio.source}
                onClick={audio.stop}
              >
                Detener audio
              </button>
            </div>
            <label className="review-field review-volume">
              <span>
                Volumen <strong>{settings.volume}%</strong>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.volume}
                onChange={(event) => onSettings({ volume: event.target.valueAsNumber })}
              />
            </label>
            <Toggle checked={settings.loop} onChange={(loop) => onSettings({ loop })}>
              Repetir en bucle
            </Toggle>
            <Toggle checked={settings.linked} onChange={(linked) => onSettings({ linked })}>
              Vincular al reloj
            </Toggle>
          </>
        )}

        {section === "presets" && (
          <>
            <p className="review-help">
              {locked
                ? "Reinicia el reloj para cargar otra configuración."
                : "Selecciona un preset para preparar una cuenta."}
            </p>
            <div className="review-presets">
              {presetKeys.map((key) => (
                <button
                  key={key}
                  type="button"
                  disabled={locked}
                  aria-pressed={activePreset === key}
                  onClick={() => {
                    setName(null);
                    onPreset(key);
                  }}
                >
                  <span>
                    <strong>{presets[key].name}</strong>
                    <small>{presets[key].hint}</small>
                  </span>
                  <span className="review-preset-indicator" aria-hidden="true">
                    {activePreset === key ? "✓" : "↗"}
                  </span>
                </button>
              ))}
            </div>
            <h3>Presets propios</h3>
            {savedPresets.length > 0 && (
              <div className="review-presets">
                {savedPresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={locked}
                    aria-pressed={activePreset === preset.id}
                    onClick={() => {
                      setName(null);
                      onPreset(preset);
                    }}
                  >
                    <span className="review-filename">
                      {preset.name}
                      {temporary.has(preset.id) && <small>Sólo en esta sesión</small>}
                    </span>
                  </button>
                ))}
              </div>
            )}
            <label className="review-field">
              <span>Nombre del preset</span>
              <input
                type="text"
                maxLength={60}
                value={grouped}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <div className="review-inline">
              <button
                className="review-quiet-button"
                type="button"
                disabled={saving || !grouped.trim()}
                onClick={() => void save(selected ? "update" : "new")}
              >
                {selected ? "Actualizar" : "Guardar preset"}
              </button>
              {selected && (
                <>
                  <button
                    className="review-link"
                    type="button"
                    disabled={saving}
                    onClick={() => void save("duplicate")}
                  >
                    Duplicar
                  </button>
                  <button
                    className="review-link"
                    type="button"
                    disabled={saving}
                    onClick={onDeletePreset}
                  >
                    Eliminar
                  </button>
                </>
              )}
            </div>
            <button
              className="review-quiet-button"
              type="button"
              onClick={() => {
                setName(null);
                onRestore();
              }}
            >
              Restaurar configuración inicial
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
