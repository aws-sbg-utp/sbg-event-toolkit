type Tool = {
  id: string;
  name: string;
  icon: string;
  description: string;
} & ({ availability: "available"; path: string } | { availability: "planned"; infoPath?: never });

export const countdownPath = "/tools/countdown";

export const tools: readonly Tool[] = [
  {
    id: "countdown",
    name: "Stage Countdown",
    icon: "icons/pixel/clock/clock-purple.svg",
    description:
      "Cuenta regresiva y cronómetro con presentación independiente, presets y medios locales.",
    availability: "available",
    path: countdownPath,
  },
  {
    id: "roulette",
    name: "Swag Roulette",
    icon: "icons/pixel/trophy/trophy-purple.svg",
    description: "Sorteos de premios entre los asistentes durante un evento.",
    availability: "planned",
  },
  {
    id: "display",
    name: "Stage Display",
    icon: "icons/pixel/speaker/speaker-purple.svg",
    description: "Pantallas de bienvenida, anuncios y próximas charlas.",
    availability: "planned",
  },
];
