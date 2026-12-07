import { expect, type Page } from "@playwright/test";
import { button, clock, fixture, operator, project, saved, test } from "./helpers";

async function mediaKeys(page: Page) {
  return page.evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const open = indexedDB.open("sbg-event-toolkit");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const request = db
            .transaction("countdownMedia")
            .objectStore("countdownMedia")
            .getAllKeys();
          request.onsuccess = () => {
            db.close();
            resolve(request.result.map(String));
          };
          request.onerror = () => {
            db.close();
            reject(request.error);
          };
        };
      }),
  );
}

test("restaurar y eliminar un preset conserva otro preset que comparte el medio y datos ajenos", async ({
  page,
}) => {
  await operator(page);
  await page.evaluate(() => localStorage.setItem("app-ajena", "conservar"));
  await button(page, "Medios").click();
  await page.getByLabel("Logo 1", { exact: true }).setInputFiles(fixture("logo.png"));
  await expect(page.getByAltText("Logo adicional 1")).toBeVisible();
  await saved(page);
  const keys = await mediaKeys(page);
  expect(keys).toHaveLength(1);
  await button(page, "Presets").click();
  await page.getByLabel("Nombre del preset").fill("Evento de prueba");
  await button(page, "Guardar preset").click();
  await expect(page.getByText("Preset guardado en este navegador.")).toBeVisible();
  await button(page, "Duplicar").click();
  await expect(button(page, "Evento de prueba (copia)")).toBeVisible();
  await button(page, "Evento de prueba (copia)").click();
  page.once("dialog", (dialog) => dialog.accept());
  await button(page, "Eliminar").click();
  await expect(button(page, "Evento de prueba (copia)")).toHaveCount(0);
  page.once("dialog", (dialog) => dialog.accept());
  await button(page, "Restaurar configuración inicial").click();
  await saved(page);
  await expect(page.getByAltText("Logo adicional 1")).toHaveCount(0);
  await page.reload();
  await button(page, "Presets").click();
  await button(page, "Evento de prueba").click();
  await expect(page.getByAltText("Logo adicional 1")).toBeVisible();
  expect(await mediaKeys(page)).toEqual(keys);
  expect(await page.evaluate(() => localStorage.getItem("app-ajena"))).toBe("conservar");
});

test("la limpieza no borra medios de un checkpoint reciente en tiempo monotónico", async ({
  page,
}) => {
  await operator(page);
  await saved(page);
  const used = "1234567890abcdef";
  const orphan = "1234567890fedcba";
  await page.evaluate(
    ({ used, orphan }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("sbg-event-toolkit");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(["countdownState", "countdownMedia"], "readwrite");
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error);
          };
          const state = tx.objectStore("countdownState");
          const media = tx.objectStore("countdownMedia");
          const request = state.getAll();
          request.onsuccess = () => {
            const original = request.result[0];
            const mono = performance.timeOrigin + performance.now() - 1000;
            state.put({
              ...original,
              id: "abcdef1234567890",
              wall: Date.now() - 48 * 60 * 60 * 1000,
              mono,
              timer: { ...original.timer, phase: "paused", anchor: mono },
              settings: {
                ...original.settings,
                logos: [{ id: used, backing: "dark" }, original.settings.logos[1]],
              },
            });
            for (const id of [used, orphan])
              media.put({
                id,
                kind: "logo",
                name: "synthetic.png",
                blob: new Blob(["fixture"], { type: "image/png" }),
              });
          };
        };
      }),
    { used, orphan },
  );
  await page.reload();
  await expect.poll(() => mediaKeys(page)).not.toContain(orphan);
  expect(await mediaKeys(page)).toContain(used);
});

test("omite un registro inválido y avisa si un logo referenciado no existe", async ({ page }) => {
  await operator(page);
  await saved(page);
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("sbg-event-toolkit");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("countdownState", "readwrite");
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error);
          };
          const store = tx.objectStore("countdownState");
          const request = store.getAll();
          request.onsuccess = () => {
            const original = request.result[0];
            store.put({ id: "0000000000000001", version: 99 });
            store.put({
              ...original,
              settings: {
                ...original.settings,
                logos: [{ id: "0000000000000002", backing: "dark" }, original.settings.logos[1]],
              },
            });
          };
        };
      }),
  );
  await page.reload();
  await expect(page.getByText("Se omitieron datos locales que no se pudieron leer.")).toBeVisible();
  await expect(page.getByText("Hay archivos que no se pudieron recuperar.")).toBeVisible();
  await button(page, "Iniciar").click();
  await expect(clock(page)).not.toHaveText("05:00");
});

for (const failure of ["bloqueo", "cuota"] as const) {
  test(`opera y sincroniza un logo en memoria ante ${failure}`, async ({ page, context }) => {
    await context.addInitScript((mode) => {
      if (mode === "bloqueo") {
        for (const storage of ["indexedDB", "localStorage"]) {
          Object.defineProperty(window, storage, {
            get() {
              throw new DOMException("Denegado", "SecurityError");
            },
          });
        }
      } else {
        const put = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore["put"]>) {
          if (this.name === "countdownMedia") throw new DOMException("Cuota", "QuotaExceededError");
          return put.apply(this, args);
        };
      }
    }, failure);
    await operator(page);
    await button(page, "Medios").click();
    await page.getByLabel("Logo 1", { exact: true }).setInputFiles(fixture("logo.png"));
    await expect(page.getByAltText("Logo adicional 1")).toBeVisible();
    await expect(page.getByText("Cambios sólo en esta sesión")).toBeVisible();
    const audience = await project(page);
    await expect(audience.getByAltText("Logo adicional 1")).toBeVisible();
    await button(page, "Iniciar").click();
    await expect(clock(audience)).not.toHaveText("05:00");
    await button(page, "Pausar").click();
    await button(page, "Presets").click();
    await page.getByLabel("Nombre del preset").fill("Temporal");
    await button(page, "Guardar preset").click();
    await expect(
      page.getByText(
        "El preset sólo está disponible en esta ventana. El navegador no guardó los cambios.",
      ),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /Temporal/ })).toContainText(
      "Sólo en esta sesión",
    );
  });
}
