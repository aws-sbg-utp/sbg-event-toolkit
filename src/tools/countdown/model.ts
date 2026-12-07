import { countdownLimit } from "./timer";

export type LogoSlot = { id: string | null; backing: "light" | "dark" };

const textFields = {
  event: { label: "Nombre del evento", limit: 60 },
  context: { label: "Etiqueta contextual", limit: 24 },
  title: { label: "Título", limit: 72 },
  message: { label: "Mensaje secundario", limit: 120 },
  footer: { label: "Mensaje inferior", limit: 80 },
  ticker: { label: "Texto del ticker", limit: 120 },
  end: { label: "Mensaje final", limit: 100 },
} as const;

export { textFields };
type TextField = keyof typeof textFields;
export const textKeys = Object.keys(textFields) as TextField[];
const switches = ["grid", "progress", "showTicker", "marks", "loop", "linked"] as const;

export type SceneSettings = Record<TextField, string> &
  Record<(typeof switches)[number], boolean> & {
    layout: "complete" | "essential";
    accent: "purple" | "amber" | "mint";
    clock: "countdown" | "stopwatch";
    duration: string;
    threshold: number;
    audio: string | null;
    volume: number;
    logos: [LogoSlot, LogoSlot];
  };

export const initial: SceneSettings = {
  event: "AWS Community Sessions",
  context: "Inicio de evento",
  title: "Estamos por comenzar",
  message: "Acomódate. En unos minutos nos vemos en el escenario.",
  footer: "Una sesión de AWS Student Builder Group · UTP",
  ticker: "Prepara tus preguntas y déjalas en el chat durante la sesión.",
  end: "Bienvenidos. Comenzamos.",
  layout: "complete",
  accent: "purple",
  clock: "countdown",
  duration: "00:05:00",
  grid: true,
  progress: true,
  showTicker: false,
  marks: true,
  threshold: 30,
  audio: null,
  volume: 50,
  loop: false,
  linked: false,
  logos: [
    { id: null, backing: "dark" },
    { id: null, backing: "dark" },
  ],
};

export const presets = {
  inicio: {
    name: "Inicio de evento",
    hint: "Antesala · 5 min",
    settings: initial,
  },
  descanso: {
    name: "Descanso",
    hint: "Pausa · 10 min",
    settings: {
      ...initial,
      context: "Descanso",
      title: "Tomemos un descanso",
      message: "Estira las piernas. Volvemos en unos minutos.",
      duration: "00:10:00",
      accent: "amber",
      end: "Volvemos al escenario.",
    },
  },
  ponencia: {
    name: "Ponencia",
    hint: "Escenario esencial · 30 min",
    settings: {
      ...initial,
      context: "Ponencia",
      title: "Tiempo de ponencia",
      message: "Arquitecturas que crecen con tu comunidad",
      duration: "00:30:00",
      layout: "essential",
      end: "Tiempo de ponencia finalizado.",
    },
  },
  workshop: {
    name: "Workshop",
    hint: "Sesión práctica · 60 min",
    settings: {
      ...initial,
      event: "AWS SBG UTP · Builder Lab",
      context: "Workshop",
      title: "Es hora de construir",
      message: "Abre el laboratorio y comparte tus avances con el grupo.",
      duration: "01:00:00",
      accent: "mint",
      end: "Es momento de compartir lo que construiste.",
    },
  },
  cronometro: {
    name: "Cronómetro",
    hint: "Tiempo transcurrido",
    settings: {
      ...initial,
      context: "Cronómetro",
      title: "Tiempo de actividad",
      message: "",
      footer: "",
      layout: "essential",
      clock: "stopwatch",
      progress: false,
      end: "Actividad finalizada.",
    },
  },
} as const satisfies Record<string, { name: string; hint: string; settings: SceneSettings }>;

export type Preset = keyof typeof presets;
export const presetKeys = Object.keys(presets) as Preset[];

export const presentationPath = "/present/countdown/:sessionId";
export const presentationUrl = (id: string) => `/present/countdown/${id}`;
export const storagePrefix = "sbg-event-toolkit:countdown";

export function durationMs(value: string) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(value)) return null;
  const [hours, minutes, seconds] = value.split(":").map(Number);
  const result = (hours * 3600 + minutes * 60 + seconds) * 1000;
  return result > 0 && result <= countdownLimit ? result : null;
}

export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function mediaId(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9-]{16,80}$/i.test(value);
}

export function createId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (value) =>
    value.toString(16).padStart(2, "0"),
  ).join("");
}

function integer(value: unknown, min: number, max: number) {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

export function validSettings(value: unknown): value is SceneSettings {
  return (
    record(value) &&
    textKeys.every(
      (key) => typeof value[key] === "string" && value[key].length <= textFields[key].limit,
    ) &&
    switches.every((key) => typeof value[key] === "boolean") &&
    (value.layout === "complete" || value.layout === "essential") &&
    (value.accent === "purple" || value.accent === "amber" || value.accent === "mint") &&
    (value.clock === "countdown" || value.clock === "stopwatch") &&
    typeof value.duration === "string" &&
    durationMs(value.duration) !== null &&
    integer(value.volume, 0, 100) &&
    integer(value.threshold, 0, 600) &&
    (value.audio === null || mediaId(value.audio)) &&
    Array.isArray(value.logos) &&
    value.logos.length === 2 &&
    value.logos.every(
      (logo: unknown) =>
        record(logo) &&
        (logo.id === null || mediaId(logo.id)) &&
        (logo.backing === "light" || logo.backing === "dark"),
    )
  );
}

export function references(settings: SceneSettings) {
  return [settings.audio, ...settings.logos.map((logo) => logo.id)].filter(
    (id): id is string => id !== null,
  );
}
