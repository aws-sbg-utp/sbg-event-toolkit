import { expect } from "@playwright/test";
import { button, clock, duration, fixture, operator, project, saved, test, wave } from "./helpers";

test("logos PNG, JPEG y WebP, límites, soporte y sincronización", async ({ page }) => {
  await operator(page);
  await button(page, "Medios").click();
  const first = page.getByLabel("Logo 1", { exact: true });
  const second = page.getByLabel("Logo 2", { exact: true });
  await first.setInputFiles(fixture("logo.png"));
  await expect(page.getByAltText("Logo adicional 1")).toBeVisible();
  const audience = await project(page);
  await expect(audience.getByAltText("Logo adicional 1")).toBeVisible();
  await second.setInputFiles(fixture("logo.jpg"));
  await expect(audience.getByAltText("Logo adicional 2")).toBeVisible();
  const previous = await audience.getByAltText("Logo adicional 1").getAttribute("src");
  await first.setInputFiles(fixture("logo.webp"));
  await expect(audience.getByAltText("Logo adicional 1")).not.toHaveAttribute("src", previous!);
  await expect
    .poll(() =>
      audience
        .getByAltText("Logo adicional 1")
        .evaluate((image: HTMLImageElement) => image.naturalWidth / image.naturalHeight),
    )
    .toBe(2);
  await page.getByLabel("Soporte del logo 1").selectOption("light");
  await expect(audience.getByAltText("Logo adicional 1").locator("..")).toHaveAttribute(
    "data-backing",
    "light",
  );
  const current = await audience.getByAltText("Logo adicional 1").getAttribute("src");
  await first.setInputFiles({
    name: "invalid.png",
    mimeType: "image/png",
    buffer: Buffer.from("not an image"),
  });
  await expect(page.getByRole("alert")).toContainText("Elige un PNG, JPEG o WebP válido.");
  await first.setInputFiles({
    name: "big.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(2 * 1024 * 1024 + 1),
  });
  await expect(page.getByRole("alert")).toContainText("supera 2 MiB");
  const oversized = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 2049;
    canvas.height = 1;
    return canvas.toDataURL().split(",")[1];
  });
  await first.setInputFiles({
    name: "wide.png",
    mimeType: "image/png",
    buffer: Buffer.from(oversized, "base64"),
  });
  await expect(page.getByRole("alert")).toContainText("2048 × 2048");
  await expect(audience.getByAltText("Logo adicional 1")).toHaveAttribute("src", current!);
  await button(page, "Quitar Logo 1").click();
  await expect(audience.getByAltText("Logo adicional 1")).toHaveCount(0);
  await saved(page);
  await audience.reload();
  await expect(audience.getByAltText("Logo adicional 2")).toBeVisible();
});

test("libera las URLs de logos al sustituir, quitar y desmontar", async ({ page }) => {
  await page.addInitScript(() => {
    const urls = new Set<string>();
    Object.defineProperty(window, "testObjectUrls", { value: urls });
    const create = URL.createObjectURL.bind(URL);
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (value) => {
      const url = create(value);
      urls.add(url);
      return url;
    };
    URL.revokeObjectURL = (url) => {
      urls.delete(url);
      revoke(url);
    };
  });
  await operator(page);
  await button(page, "Medios").click();
  const count = () =>
    page.evaluate(() => (Reflect.get(window, "testObjectUrls") as Set<string>).size);
  for (const file of ["logo.png", "logo.webp", "logo.jpg"]) {
    await page.getByLabel("Logo 1", { exact: true }).setInputFiles(fixture(file));
    await expect(page.getByText(file, { exact: true })).toBeVisible();
    await expect.poll(count).toBe(1);
  }
  await button(page, "Quitar Logo 1").click();
  await expect.poll(count).toBe(0);
  await page.getByLabel("Logo 1", { exact: true }).setInputFiles(fixture("logo.png"));
  await expect.poll(count).toBe(1);
  await page.getByRole("link", { name: "Herramientas", exact: true }).click();
  await expect.poll(count).toBe(0);
});

test("audio MP3 y WAV PCM se controla en el operador y se restaura en silencio", async ({
  page,
}) => {
  await operator(page);
  await duration(page, "00", "00", "03");
  await button(page, "Medios").click();
  const file = page.getByLabel("Archivo de audio", { exact: true });
  const audio = page.locator("audio");
  await file.setInputFiles(fixture("silence.mp3"));
  await expect(page.getByText("silence.mp3", { exact: true })).toBeVisible();
  await page.getByLabel(/Volumen/).fill("30");
  await page.getByRole("checkbox", { name: "Repetir en bucle" }).check();
  await button(page, "Reproducir audio").click();
  await expect(audio).toHaveJSProperty("paused", false);
  await expect(audio).toHaveJSProperty("loop", true);
  await expect(audio).toHaveJSProperty("volume", 0.3);
  await button(page, "Pausar audio").click();
  await expect(audio).toHaveJSProperty("paused", true);
  await button(page, "Reproducir audio").click();
  await expect(audio).toHaveJSProperty("paused", false);
  await button(page, "Detener audio").click();
  await expect(audio).toHaveJSProperty("currentTime", 0);

  await file.setInputFiles(wave());
  await expect(page.getByText("pcm.wav", { exact: true })).toBeVisible();
  await page.getByRole("checkbox", { name: "Vincular al reloj" }).check();
  const audience = await project(page);
  await expect(audience.locator("audio")).toHaveCount(0);
  await button(page, "Iniciar").click();
  await expect(audio).toHaveJSProperty("paused", false);
  await button(page, "Pausar").click();
  await expect(audio).toHaveJSProperty("paused", true);
  await button(page, "Reanudar").click();
  await expect(audio).toHaveJSProperty("paused", false);
  await expect(clock(audience)).toHaveText("00:00", { timeout: 7000 });
  await expect(audio).toHaveJSProperty("paused", true);
  await expect(audio).toHaveJSProperty("currentTime", 0);

  await saved(page);
  await page.reload();
  await button(page, "Recuperar sesión").click();
  await button(page, "Medios").click();
  await expect(page.getByText("pcm.wav", { exact: true })).toBeVisible();
  await expect(audio).toHaveJSProperty("paused", true);
  await button(page, "Quitar Archivo de audio").click();
  await expect(audio).not.toHaveAttribute("src", /blob:/);
});

test("acepta WAV extensible PCM y conserva el archivo anterior si un MP3 no decodifica", async ({
  page,
}) => {
  await operator(page);
  await button(page, "Medios").click();
  const file = page.getByLabel("Archivo de audio", { exact: true });
  await file.setInputFiles(wave(true));
  await expect(page.getByText("pcm-extensible.wav", { exact: true })).toBeVisible();
  await file.setInputFiles({
    name: "damaged.mp3",
    mimeType: "audio/mpeg",
    buffer: Buffer.from("ID3bad-data"),
  });
  await expect(page.getByRole("alert")).toContainText("no pudo decodificar");
  await expect(page.getByText("pcm-extensible.wav", { exact: true })).toBeVisible();
});

test("el bloqueo de reproducción ofrece un error visible", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () =>
      Promise.reject(new DOMException("Bloqueado", "NotAllowedError"));
  });
  await operator(page);
  await button(page, "Medios").click();
  await page.getByLabel("Archivo de audio", { exact: true }).setInputFiles(wave());
  await expect(page.getByText("pcm.wav", { exact: true })).toBeVisible();
  await button(page, "Reproducir audio").click();
  await expect(page.getByRole("alert")).toContainText("El audio no se pudo reproducir.");
  await expect(clock(page)).toHaveText("05:00");
});
