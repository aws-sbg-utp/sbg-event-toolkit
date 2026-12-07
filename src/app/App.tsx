import { useEffect, useRef } from "react";
import { Link, Route, Routes, matchPath, useLocation } from "react-router";
import { CountdownInfo } from "../tools/countdown/CountdownInfo";
import { OperatorPage } from "../tools/countdown/OperatorPage";
import { PresentationPage } from "../tools/countdown/PresentationPage";
import { presentationPath, reviewPath } from "../tools/countdown/demo";
import "../tools/countdown/countdown.css";
import { assetUrl } from "./assets";
import { countdownPath } from "./catalog";
import { Home } from "./Home";

const appName = "SBG Event Toolkit";

export function App() {
  const { pathname, search } = useLocation();
  const isPresentation = Boolean(matchPath(presentationPath, pathname));
  const isReview = Boolean(matchPath(reviewPath, pathname));
  const previousPath = useRef(pathname);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    const title = isPresentation
      ? "Stage Countdown · muestra de presentación"
      : isReview
        ? "Stage Countdown · revisión visual"
        : matchPath(countdownPath, pathname)
          ? "Stage Countdown"
          : pathname === "/"
            ? null
            : "Página no encontrada";

    document.title = title ? `${title} · ${appName}` : appName;

    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      window.scrollTo(0, 0);
      (main.current ?? document.getElementById("revision-countdown"))?.focus();
    }
  }, [isPresentation, isReview, pathname]);

  if (isPresentation) return <PresentationPage />;
  if (isReview) return <OperatorPage key={search} />;

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        className="skip-link"
        href="#contenido"
        onClick={(event) => {
          event.preventDefault();
          main.current?.focus();
        }}
      >
        Saltar al contenido
      </a>

      <header className="border-b border-line">
        <div className="page-width flex min-h-18 items-center justify-between gap-x-5 gap-y-2 py-3.5">
          <Link to="/" className="inline-flex min-h-11 min-w-0 items-center gap-3 no-underline">
            <img
              src={assetUrl("branding/sbg/sbg-chip-purple.svg")}
              width="32"
              height="32"
              className="size-8 shrink-0"
              alt=""
            />
            <span className="text-sm leading-snug font-semibold sm:text-base">AWS SBG UTP</span>
          </Link>
          <nav aria-label="Principal">
            <Link
              to="/"
              aria-current={pathname === "/" ? "page" : undefined}
              className="inline-flex min-h-11 items-center rounded-button px-3 text-sm font-medium text-muted hover:bg-panel hover:text-foreground aria-[current=page]:text-foreground"
            >
              Herramientas
            </Link>
          </nav>
        </div>
      </header>

      <main id="contenido" ref={main} tabIndex={-1} className="page-width flex-1">
        <Routes>
          <Route index element={<Home />} />
          <Route path={countdownPath} element={<CountdownInfo />} />
          <Route
            path="*"
            element={
              <section className="py-14 sm:py-20">
                <h1 className="text-4xl font-semibold tracking-tight">Página no encontrada</h1>
                <p className="mt-4 text-muted">Revisa el enlace o vuelve al catálogo.</p>
                <Link to="/" className="action-link mt-5">
                  Volver a herramientas
                </Link>
              </section>
            }
          />
        </Routes>
      </main>

      <footer className="border-t border-line">
        <div className="page-width flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-4 text-sm text-muted">
          <p>AWS Student Builder Group · UTP</p>
          <a
            href="https://awsutp.cloud/"
            className="inline-flex min-h-11 items-center underline decoration-line underline-offset-4 hover:text-foreground hover:decoration-current"
          >
            Sitio institucional
          </a>
        </div>
      </footer>
    </div>
  );
}
