export const reviewPath = "/tools/countdown/review";
export const presentationPath = "/present/countdown/demo";

export const samples = {
  ready: { label: "Listo", reading: "05:00", progress: 100 },
  running: { label: "En ejecución", reading: "03:42", progress: 74 },
  paused: { label: "En pausa", reading: "02:18", progress: 46 },
  warning: { label: "Aviso de tiempo", reading: "00:24", progress: 8 },
  finished: { label: "Finalizado", reading: "00:00", progress: 0 },
  hours: { label: "En ejecución · con horas", reading: "01:08:36", progress: 67 },
} as const;

export type Sample = keyof typeof samples;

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
const textKeys = Object.keys(textFields) as TextField[];
const switches = ["grid", "progress", "showTicker", "marks", "extraMarks"] as const;

export type SceneSettings = Record<TextField, string> &
  Record<(typeof switches)[number], boolean> & {
    layout: "complete" | "essential";
    accent: "purple" | "amber" | "mint";
    clock: "countdown" | "stopwatch";
    duration: string;
  };

const initial: SceneSettings = {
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
  extraMarks: false,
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
export const sampleKeys = Object.keys(samples) as Sample[];

export const longContent = {
  event: "Encuentro de comunidades tecnológicas de Pereira",
  context: "Sesión especial",
  title: "Construyendo el futuro de la tecnología desde nuestras comunidades",
  message:
    "Comparte tu experiencia, prepara tus preguntas y conoce a las personas que están construyendo tecnología desde Pereira.",
  footer: "Comunidades invitadas · Universidad Tecnológica de Pereira",
  ticker:
    "En unos minutos inicia nuestra sesión. Consulta la agenda y comparte tus preguntas con el equipo organizador en el chat.",
  showTicker: true,
  extraMarks: true,
};

type Demo = { preset: Preset; sample: Sample; settings: SceneSettings };

export function readDemo(search: string): Demo {
  const params = new URLSearchParams(search);
  const presetParam = params.get("preset");
  const sampleParam = params.get("sample");
  const preset = presetKeys.find((key) => key === presetParam) ?? "inicio";
  const sample = sampleKeys.find((key) => key === sampleParam) ?? "ready";
  const settings: SceneSettings = {
    ...presets[preset].settings,
    ...(params.get("content") === "long" ? longContent : {}),
  };

  for (const key of textKeys) {
    const value = params.get(key);
    if (value !== null) settings[key] = value.slice(0, textFields[key].limit);
  }
  for (const key of switches) {
    const value = params.get(key);
    if (value === "1" || value === "0") settings[key] = value === "1";
  }
  const layout = params.get("layout");
  if (layout === "complete" || layout === "essential") settings.layout = layout;
  const accent = params.get("accent");
  if (accent === "purple" || accent === "amber" || accent === "mint") settings.accent = accent;
  const clock = params.get("clock");
  if (clock === "countdown" || clock === "stopwatch") settings.clock = clock;
  const duration = params.get("duration");
  if (duration && /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(duration)) {
    settings.duration = duration;
  }

  return { preset, sample, settings };
}

export function presentationUrl({ preset, sample, settings }: Demo) {
  const params = new URLSearchParams({ preset, sample });
  const defaults: SceneSettings = presets[preset].settings;

  for (const key of Object.keys(settings) as (keyof SceneSettings)[]) {
    const value = settings[key];
    if (value !== defaults[key]) {
      params.set(key, typeof value === "boolean" ? (value ? "1" : "0") : value);
    }
  }

  return `${presentationPath}?${params}`;
}

const stopwatchReadings: Record<Sample, string> = {
  ready: "00:00:00",
  running: "00:12:48",
  paused: "00:12:48",
  warning: "00:24:00",
  finished: "00:30:12",
  hours: "01:08:36",
};

export function sampleReading(settings: SceneSettings, sample: Sample) {
  if (settings.clock === "stopwatch") return stopwatchReadings[sample];
  if (sample === "ready") {
    return settings.duration.startsWith("00:") ? settings.duration.slice(3) : settings.duration;
  }
  return samples[sample].reading;
}
