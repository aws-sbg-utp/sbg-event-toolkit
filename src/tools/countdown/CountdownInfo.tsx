import { Link } from "react-router";
import { assetUrl } from "../../app/assets";
import { Availability } from "../../components/Availability";
import { reviewPath } from "./demo";

export function CountdownInfo() {
  return (
    <article className="max-w-3xl pt-7 pb-16 sm:pt-10 sm:pb-20">
      <Link to="/" className="text-link">
        <span aria-hidden="true">←</span> Volver a herramientas
      </Link>

      <header className="mt-7 border-b border-line pb-8 sm:mt-10">
        <div className="flex flex-wrap items-center gap-3">
          <img
            src={assetUrl("icons/pixel/clock/clock-purple.svg")}
            width="32"
            height="32"
            alt=""
            className="box-content size-8 rounded-button bg-panel p-3"
          />
          <Availability value="upcoming" />
        </div>
        <h1 className="mt-5 text-[clamp(2.5rem,6vw,4rem)] leading-tight font-semibold tracking-[-0.04em]">
          Stage Countdown
        </h1>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed text-muted">
          Un temporizador para mostrar a los asistentes cuánto falta para iniciar, regresar de una
          pausa o pasar a la siguiente actividad.
        </p>
      </header>

      <section className="pt-8" aria-labelledby="usos">
        <h2 id="usos" className="text-xl font-semibold">
          Usos previstos
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-6 leading-relaxed text-muted marker:text-brand">
          <li>Marcar la hora de inicio y la duración de los descansos.</li>
          <li>Medir turnos de ponencias, talleres y actividades.</li>
          <li>Mostrar el reloj en una ventana independiente para transmitir o proyectar.</li>
        </ul>
        <p className="mt-6 rounded-button border border-line bg-panel p-4 text-sm leading-relaxed text-muted">
          La revisión visual ya está disponible con datos de muestra. El temporizador se integrará
          en la fase funcional.
        </p>
        <Link to={reviewPath} className="action-link mt-5">
          Abrir revisión visual <span aria-hidden="true">→</span>
        </Link>
      </section>
    </article>
  );
}
