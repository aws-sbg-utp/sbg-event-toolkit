import { Link } from "react-router";
import { Availability } from "../components/Availability";
import { assetUrl } from "./assets";
import { tools } from "./catalog";

export function Home() {
  return (
    <>
      <header className="home-heading border-b border-line">
        <h1 className="max-w-4xl text-[clamp(2.5rem,5.6vw,4.5rem)] leading-none font-semibold tracking-[-0.055em]">
          SBG Event Toolkit
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">
          Herramientas para preparar y presentar contenido en tus eventos tecnológicos.
        </p>
      </header>

      <section className="pt-9 pb-14 sm:pt-11 sm:pb-20" aria-labelledby="catalogo">
        <h2 id="catalogo" className="mb-5 text-2xl font-semibold tracking-tight sm:mb-6">
          Herramientas
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => {
            const isAvailable = tool.availability === "available";

            return (
              <li key={tool.id} className="flex">
                <article
                  className={`flex w-full flex-col rounded-panel border bg-panel p-5 sm:p-6 ${isAvailable ? "border-brand/55" : "border-line"}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <img
                      src={assetUrl(tool.icon)}
                      width="28"
                      height="28"
                      alt=""
                      className="box-content size-7 shrink-0 rounded-button bg-canvas p-2.5"
                    />
                    <Availability value={tool.availability} />
                  </div>
                  <h3 className="mt-6 text-xl leading-tight font-semibold sm:text-2xl">
                    {tool.name}
                  </h3>
                  <p className="mt-2.5 max-w-xs leading-relaxed text-muted">{tool.description}</p>
                  {isAvailable && (
                    <div className="mt-auto pt-6">
                      <Link
                        className="action-link"
                        to={tool.path}
                        aria-label={`Abrir ${tool.name}`}
                      >
                        Abrir herramienta <span aria-hidden="true">→</span>
                      </Link>
                    </div>
                  )}
                </article>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
