import { expect } from "@playwright/test";
import { button, clock, duration, operator, project, saved, test } from "./helpers";

test("progreso, umbral, pausa, reinicio y apertura posterior al final con tiempo simulado", async ({
  page,
}) => {
  await page.clock.install();
  await operator(page);
  const readProgress = () =>
    page
      .locator(".scene-progress span")
      .evaluate((span) => Number.parseFloat((span as HTMLElement).style.width));
  await duration(page, "00", "01", "00");
  expect(await readProgress()).toBe(100);
  await button(page, "Iniciar").click();
  await page.clock.fastForward(30_000);
  await expect(page.getByRole("status").filter({ hasText: "Tiempo por terminar" })).toBeVisible();
  expect(await readProgress()).toBeGreaterThan(44);
  expect(await readProgress()).toBeLessThanOrEqual(50);
  await button(page, "Pausar").click();
  const progress = await readProgress();
  await page.clock.fastForward(15_000);
  expect(await readProgress()).toBe(progress);
  const paused = await project(page);
  await expect(clock(paused)).toHaveText((await clock(page).textContent())!);
  await button(page, "Añadir un minuto").click();
  expect(await readProgress()).toBeGreaterThan(progress);
  await button(page, "Restar un minuto").click();
  expect(await readProgress()).toBeCloseTo(progress);
  await button(page, "Reanudar").click();
  await page.clock.fastForward(31_000);
  await expect(clock(page)).toHaveText("00:00");
  expect(await readProgress()).toBe(0);
  const finished = await project(page);
  await expect(clock(finished)).toHaveText("00:00");
  await expect(finished.getByText("Finalizado", { exact: true })).toBeVisible();
  await button(page, "Reiniciar").click();
  await expect(clock(paused)).toHaveText("01:00");
  expect(await readProgress()).toBe(100);
});

test("el formato de horas se mantiene al cruzar la hora y un preset cambia el modo en reposo", async ({
  page,
}) => {
  await page.clock.install();
  await operator(page);
  await duration(page, "01", "00", "00");
  await expect(clock(page)).toHaveText("01:00:00");
  await button(page, "Iniciar").click();
  await page.clock.fastForward(1050);
  await expect(clock(page)).toHaveText("00:59:59");
  await expect(page.getByLabel("Modo temporal")).toBeDisabled();
  await button(page, "Presets").click();
  await expect(page.getByRole("button", { name: /^Cronómetro/ })).toBeDisabled();
  await button(page, "Pausar").click();
  page.once("dialog", (dialog) => dialog.dismiss());
  await button(page, "Reiniciar").click();
  await expect(clock(page)).toHaveText("00:59:59");
  page.once("dialog", (dialog) => dialog.accept());
  await button(page, "Reiniciar").click();
  await page.getByRole("button", { name: /^Cronómetro/ }).click();
  await expect(clock(page)).toHaveText("00:00:00");
  await button(page, "Iniciar").click();
  await page.clock.fastForward(3300);
  await button(page, "Pausar").click();
  await expect(clock(page)).toHaveText("00:00:03");
  await button(page, "Finalizar").click();
  await expect(page.locator(".scene-state")).toHaveText("Finalizado");
});

test("una interrupción del canal simula suspensión y permite reconectar", async ({
  page,
  context,
}) => {
  await context.addInitScript(() => {
    const Broadcast = window.BroadcastChannel;
    window.BroadcastChannel = class extends Broadcast {
      constructor(name: string) {
        super(name);
        this.addEventListener("message", (event) => {
          if (document.body.dataset.offWire) event.stopImmediatePropagation();
        });
      }
      override postMessage(message: unknown) {
        if (!document.body.dataset.offWire) super.postMessage(message);
      }
    };
  });
  await page.clock.install();
  await operator(page);
  const audience = await project(page);
  await button(page, "Iniciar").click();
  await expect(page.getByText("Presentación conectada", { exact: true })).toBeVisible();
  await audience.evaluate(() => {
    document.body.dataset.offWire = "1";
  });
  await page.clock.fastForward(100_000);
  await expect(audience.getByText("Presentación sin actualización")).toBeVisible();
  await expect(page.getByText("Sin presentación conectada")).toBeVisible();
  await expect(clock(audience)).not.toHaveText("05:00");
  await button(page, "Pausar").click();
  await audience.evaluate(() => {
    delete document.body.dataset.offWire;
  });
  await page.clock.fastForward(5100);
  await expect(audience.getByText("En pausa", { exact: true })).toBeVisible();
  await expect(clock(audience)).toHaveText((await clock(page).textContent())!);
});

test("recargar una cuenta activa conserva la sesión y evita un operador duplicado", async ({
  page,
  context,
}) => {
  await operator(page);
  const audience = await project(page);
  await button(page, "Iniciar").click();
  await saved(page);
  const url = page.url();
  const duplicate = await context.newPage();
  await duplicate.goto(url);
  await button(duplicate, "Recuperar sesión").click();
  await expect(duplicate.getByText(/no se pudo reclamar/)).toBeVisible();
  await expect(duplicate).not.toHaveURL(url);
  await expect(clock(duplicate)).toHaveText("05:00");
  await page.reload();
  await button(page, "Recuperar sesión").click();
  await expect(page).toHaveURL(url);
  await expect(button(page, "Pausar")).toBeVisible();
  await button(page, "Pausar").click();
  await expect(audience.getByText("En pausa", { exact: true })).toBeVisible();
});

test("sin Web Locks, la recuperación queda en una sesión nueva y lista", async ({
  page,
  context,
}) => {
  await context.addInitScript(() =>
    Object.defineProperty(navigator, "locks", { value: undefined }),
  );
  await operator(page);
  await button(page, "Iniciar").click();
  await button(page, "Pausar").click();
  await saved(page);
  const initial = page.url();
  await page.reload();
  await button(page, "Recuperar sesión").click();
  await expect(page.getByText(/no se pudo reclamar/)).toBeVisible();
  await expect(page).not.toHaveURL(initial);
  await expect(button(page, "Iniciar")).toBeEnabled();
});

test("la cuenta continúa en tiempo real al perder la red después de cargar", async ({
  page,
  context,
}) => {
  await operator(page);
  const audience = await project(page);
  await duration(page, "00", "00", "03");
  await context.setOffline(true);
  await button(page, "Iniciar").click();
  await expect(clock(audience)).toHaveText("00:00");
  await expect(audience.getByText("Finalizado", { exact: true })).toBeVisible();
  await context.setOffline(false);
});

test("una ventana visible cerrada sin despedida deja de contar como conectada", async ({
  page,
  context,
}) => {
  await context.addInitScript(() => {
    const Broadcast = window.BroadcastChannel;
    window.BroadcastChannel = class extends Broadcast {
      override postMessage(message: { type?: string } | undefined) {
        super.postMessage(message?.type === "hello" ? { ...message, hidden: false } : message);
      }
    };
  });
  await page.clock.install();
  await operator(page);
  const audience = await project(page);
  await expect(page.getByText("Presentación conectada")).toBeVisible();
  await audience.close();
  await page.clock.fastForward(26_000);
  await expect(page.getByText("Sin presentación conectada")).toBeVisible();
});

test("salir varias veces de Countdown libera canales, intervalos y locks del operador", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const channels = new Set<BroadcastChannel>();
    const intervals = new Set<number>();
    const Broadcast = window.BroadcastChannel;
    window.BroadcastChannel = class extends Broadcast {
      constructor(name: string) {
        super(name);
        channels.add(this);
      }
      override close() {
        channels.delete(this);
        super.close();
      }
    };
    const surface: Window = window;
    const set = surface.setInterval.bind(window);
    const clear = surface.clearInterval.bind(window);
    surface.setInterval = (...args) => {
      const id = set(...args);
      intervals.add(id);
      return id;
    };
    surface.clearInterval = (id) => {
      if (id !== undefined) intervals.delete(id);
      clear(id);
    };
    Object.defineProperty(window, "countdownResources", {
      value: () => [channels.size, intervals.size],
    });
  });
  await page.goto("./");
  for (let cycle = 0; cycle < 3; cycle++) {
    await page.getByRole("link", { name: "Abrir Stage Countdown", exact: true }).click();
    if (cycle > 0) await button(page, "Empezar de cero").click();
    await button(page, "Iniciar").click();
    await saved(page);
    const audience = await project(page);
    await audience.close();
    await page.getByRole("link", { name: "Herramientas", exact: true }).click();
    await expect(page.getByRole("heading", { name: "SBG Event Toolkit" })).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const counts = (Reflect.get(window, "countdownResources") as () => number[])();
          const state = await navigator.locks.query();
          return [
            ...counts,
            state.held?.filter((lock) =>
              lock.name?.startsWith("sbg-event-toolkit:countdown:operator:"),
            ).length,
          ];
        }),
      )
      .toEqual([0, 0, 0]);
  }
});
