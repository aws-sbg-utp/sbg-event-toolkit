import { expect } from "@playwright/test";
import { button, clock, duration, fixture, operator, project, test } from "./helpers";

test("conserva la escena aprobada en ventanas grandes, móviles y 720p", async ({ page }) => {
  await operator(page);
  await duration(page, "01", "00", "00");
  await button(page, "Contenido").click();
  await page
    .getByLabel("Título", { exact: true })
    .fill("Construyendo el futuro de la tecnología desde nuestras comunidades");
  await page
    .getByLabel("Mensaje secundario")
    .fill(
      "Comparte tu experiencia, prepara tus preguntas y conoce a las personas que están construyendo tecnología desde Pereira.",
    );
  await page
    .getByLabel("Texto del ticker")
    .fill(
      "Consulta la agenda y comparte tus preguntas con el equipo organizador en el chat antes de nuestra próxima sesión.",
    );
  await button(page, "Apariencia").click();
  await page.getByRole("checkbox", { name: "Mostrar ticker" }).check();
  await button(page, "Medios").click();
  await page.getByLabel("Logo 1", { exact: true }).setInputFiles(fixture("logo.png"));
  await page.getByLabel("Logo 2", { exact: true }).setInputFiles(fixture("logo.webp"));
  await expect(page.getByAltText("Logo adicional 2")).toBeVisible();
  const audience = await project(page);
  await expect(audience.getByAltText("Logo adicional 2")).toBeVisible();
  for (const [width, height] of [
    [1920, 1080],
    [1280, 720],
    [1600, 1000],
    [844, 390],
  ]) {
    await audience.setViewportSize({ width, height });
    await audience.evaluate(() => document.fonts.ready);
    const geometry = await audience.evaluate(() => {
      const bounds = (selector: string) =>
        document.querySelector(selector)!.getBoundingClientRect();
      const scene = bounds(".stage-scene");
      const body = bounds(".scene-timing");
      const footer = bounds(".scene-bottom");
      const ticker = document.querySelector(".scene-ticker")!;
      return {
        ratio: scene.width / scene.height,
        fit: scene.bottom <= innerHeight + 1 && body.bottom <= footer.top + 1,
        overflow:
          document.documentElement.scrollWidth > innerWidth ||
          document.documentElement.scrollHeight > innerHeight,
        ticker: parseFloat(getComputedStyle(ticker).fontSize),
        fonts: [...document.fonts]
          .filter((font) => font.status === "loaded")
          .map((font) => font.family),
      };
    });
    expect(geometry.ratio).toBeCloseTo(16 / 9, 2);
    expect(geometry.fit).toBe(true);
    expect(geometry.overflow).toBe(false);
    expect(geometry.fonts).toEqual(expect.arrayContaining(["IBM Plex Mono", "IBM Plex Sans"]));
    if (width === 1280) expect(geometry.ticker).toBeGreaterThanOrEqual(16);
  }
  for (const [width, height] of [
    [1920, 1080],
    [1366, 768],
    [390, 844],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    if (width >= 1366) {
      const control = (await button(page, "Iniciar").boundingBox())!;
      expect(control.y + control.height).toBeLessThanOrEqual(height);
    }
  }
  await button(page, "Apariencia").click();
  await page.getByRole("radio", { name: "Esencial" }).check();
  await expect(audience.locator(".stage-scene")).toHaveAttribute("data-layout", "essential");
  await expect(audience.getByAltText("Logo adicional 1")).toHaveCount(0);
  await expect(clock(audience)).toHaveText("01:00:00");
});

test("mantiene controles táctiles y evita desbordamiento horizontal con ampliación", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await operator(page);
  const primary = (await button(page, "Iniciar").boundingBox())!;
  expect(primary.width).toBeGreaterThanOrEqual(44);
  expect(primary.height).toBeGreaterThanOrEqual(44);
  await expect(clock(page)).not.toHaveAttribute("aria-live", /polite|assertive/);
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.evaluate(() => {
    document.documentElement.style.zoom = "2";
  });
  const layout = await page.evaluate(() => ({
    width: innerWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(layout.content).toBeLessThanOrEqual(layout.width);
  await button(page, "Tiempo").focus();
  await expect(button(page, "Tiempo")).toBeFocused();
  await expect(button(page, "Tiempo")).toHaveCSS("outline-style", "solid");
});
