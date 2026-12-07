import { assetUrl } from "../../app/assets";
import { useObjectUrl } from "./media";
import type { SceneSettings } from "./model";
import type { Reading } from "./timer";

export function StageScene({
  settings,
  reading,
  logos,
  disconnected = false,
}: {
  settings: SceneSettings;
  reading: Reading;
  logos: Record<string, Blob | undefined>;
  disconnected?: boolean;
}) {
  const essential = settings.layout === "essential";
  const { warning, phase, text } = reading;
  const finished = phase === "finished";
  const first = useObjectUrl(settings.logos[0].id ? logos[settings.logos[0].id] : undefined);
  const second = useObjectUrl(settings.logos[1].id ? logos[settings.logos[1].id] : undefined);
  const marks = [first, second];
  const title = settings.title.trim();
  const message = (finished ? settings.end : settings.message).trim();
  const ticker = !essential && settings.showTicker && settings.ticker.trim();
  const footer = !essential && settings.footer.trim();
  const progress = settings.progress && settings.clock === "countdown";

  return (
    <div
      className="stage-scene"
      data-layout={settings.layout}
      data-accent={settings.accent}
      data-grid={!essential && settings.grid}
      data-warning={warning}
      data-finished={finished}
      data-dense={
        (title.length > 30 && (message.length > 65 || Boolean(ticker))) ||
        (title.length > 55 && (warning || finished || phase === "paused"))
      }
    >
      <div className="scene-content">
        <div className="scene-top">
          {settings.marks && (
            <div className="scene-brand">
              <img src={assetUrl("branding/sbg/sbg-chip-white.svg")} alt="" />
              <div>
                <strong>{essential ? "AWS SBG UTP" : "AWS Student Builder Group"}</strong>
                {!essential && <small>Universidad Tecnológica de Pereira</small>}
              </div>
            </div>
          )}
          {!essential && settings.event.trim() && (
            <p className="scene-event">{settings.event.trim()}</p>
          )}
        </div>

        {!essential && (
          <div className="scene-graphic" aria-hidden="true">
            <div className="scene-graphic-main" />
            <span className="scene-graphic-pixel scene-graphic-pixel--one" />
            <span className="scene-graphic-pixel scene-graphic-pixel--two" />
            <span className="scene-graphic-pixel scene-graphic-pixel--three" />
            <span className="scene-graphic-cross">+</span>
          </div>
        )}
        <div className="scene-body">
          <div className="scene-intro">
            {settings.context.trim() && <p className="scene-context">{settings.context.trim()}</p>}
            {title && (
              <p className="scene-title" data-long={title.length > 33}>
                {title}
              </p>
            )}
          </div>
          <div className="scene-timing">
            <span
              aria-label={
                settings.clock === "stopwatch" ? "Tiempo transcurrido" : "Tiempo restante"
              }
              role="timer"
              className="scene-clock"
              data-hours={text.length > 5}
            >
              {text}
            </span>
            {progress && (
              <div className="scene-progress" aria-hidden="true">
                <span style={{ width: `${reading.progress}%` }} />
              </div>
            )}
            {(warning || finished || phase === "paused" || message) && (
              <div className="scene-caption">
                {warning && <span className="scene-state">Tiempo por terminar</span>}
                {finished && <span className="scene-state">Finalizado</span>}
                {phase === "paused" && <span className="scene-state">En pausa</span>}
                {message && <p>{message}</p>}
              </div>
            )}
          </div>
        </div>

        <div
          className="scene-bottom"
          data-empty={!ticker && !footer && !disconnected && (essential || !marks.some(Boolean))}
        >
          <div className="scene-footer-text">
            {ticker && (
              <p className="scene-ticker">
                <span aria-hidden="true">▪</span>
                {ticker}
              </p>
            )}
            {footer && <p>{footer}</p>}
            {disconnected && (
              <span className="scene-connection-label">Presentación sin actualización</span>
            )}
          </div>
          {!essential && marks.some(Boolean) && (
            <div className="scene-marks" aria-label="Logos adicionales">
              {marks.map(
                (url, index) =>
                  url && (
                    <div
                      key={index}
                      className="scene-mark"
                      data-backing={settings.logos[index].backing}
                    >
                      <img src={url} alt={`Logo adicional ${index + 1}`} />
                    </div>
                  ),
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
