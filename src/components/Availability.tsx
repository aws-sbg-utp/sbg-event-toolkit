const labels = {
  upcoming: "Próxima herramienta",
  planned: "Planificada",
} as const;

export function Availability({ value }: { value: keyof typeof labels }) {
  const tone = value === "upcoming" ? "bg-brand/10 text-brand-readable" : "bg-canvas text-muted";

  return (
    <span className={`inline-block rounded-sm px-2.5 py-1 font-mono text-xs font-medium ${tone}`}>
      {labels[value]}
    </span>
  );
}
