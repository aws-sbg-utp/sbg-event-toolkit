type Tool = {
  id: string;
  name: string;
  icon: string;
  description: string;
} & (
  | { availability: "upcoming"; infoPath: string }
  | { availability: "planned"; infoPath?: never }
);

export const countdownPath = "/tools/countdown";

export const tools: readonly Tool[] = [
  {
    id: "countdown",
    name: "Stage Countdown",
    icon: "icons/pixel/clock/clock-purple.svg",
    description: "Temporizadores para inicios de evento, descansos y transiciones.",
    availability: "upcoming",
    infoPath: countdownPath,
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
