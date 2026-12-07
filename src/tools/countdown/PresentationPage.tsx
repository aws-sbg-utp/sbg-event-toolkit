import { useEffect } from "react";
import { useProjection } from "./channel";
import { StageScene } from "./StageScene";
import { readTimer } from "./timer";
import { useClock } from "./useClock";

export function PresentationPage({ id }: { id: string }) {
  const { snapshot, blobs, status } = useProjection(id);
  const now = useClock(snapshot?.timer.phase);

  useEffect(() => {
    function toggleFullscreen(event: KeyboardEvent) {
      if (
        event.key.toLowerCase() !== "f" ||
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      )
        return;
      const element = document.documentElement;
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      else if (element.requestFullscreen) void element.requestFullscreen().catch(() => {});
    }
    window.addEventListener("keydown", toggleFullscreen);
    return () => window.removeEventListener("keydown", toggleFullscreen);
  }, []);

  return (
    <main className="presentation-window" aria-label="Presentación de Stage Countdown">
      {snapshot ? (
        <StageScene
          settings={snapshot.settings}
          reading={readTimer(snapshot.timer, now, snapshot.settings.threshold)}
          logos={Object.fromEntries(blobs)}
          disconnected={status === "lost"}
        />
      ) : (
        <div className="presentation-wait">
          <h1>Stage Countdown</h1>
          <p>
            {status === "unavailable"
              ? "El navegador no permite conectar con el operador."
              : "Esperando al operador. Abre la presentación desde la ventana que controla esta sesión."}
          </p>
        </div>
      )}
    </main>
  );
}
