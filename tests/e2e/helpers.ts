import { expect, test as base, type Page } from "@playwright/test";
import { fileURLToPath } from "node:url";

export const test = base.extend<{ networkGuard: void }>({
  networkGuard: [
    // Playwright fixtures declare their dependencies through destructuring.
    async ({ context, baseURL }, use) => {
      const origin = new URL(baseURL!).origin;
      const external: string[] = [];
      const errors: string[] = [];
      await context.route(/^https?:/, (route) => {
        const url = route.request().url();
        if (new URL(url).origin === origin) return route.continue();
        external.push(url);
        return route.abort();
      });
      function observe(page: Page) {
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("console", (message) => {
          if (message.type() === "error") errors.push(message.text());
        });
        page.on("response", (response) => {
          if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
        });
      }
      context.on("page", observe);
      for (const page of context.pages()) observe(page);
      await use();
      expect(external, "solicitudes automáticas externas").toEqual([]);
      expect(errors, "errores de consola o HTTP durante la prueba").toEqual([]);
    },
    { auto: true },
  ],
});

export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
export const clock = (page: Page) => page.getByRole("timer");

export async function operator(page: Page) {
  await page.goto("./#/tools/countdown");
  await expect(clock(page)).toBeVisible();
}

export async function project(page: Page) {
  const [presentation] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("link", { name: "Abrir presentación en una pestaña nueva" }).click(),
  ]);
  await expect(clock(presentation)).toBeVisible();
  return presentation;
}

export async function duration(page: Page, hours: string, minutes: string, seconds: string) {
  await button(page, "Tiempo").click();
  for (const [label, value] of [
    ["Horas", hours],
    ["Minutos", minutes],
    ["Segundos", seconds],
  ]) {
    await page.getByLabel(label, { exact: true }).fill(value);
  }
}

export async function saved(page: Page) {
  await expect(page.getByText("Configuración guardada", { exact: true })).toBeVisible();
}

export const fixture = (name: string) =>
  fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));

export function wave(extensible = false) {
  const header = extensible ? 68 : 44;
  const frames = 8000;
  const buffer = Buffer.alloc(header + frames * 2);
  buffer.write("RIFF");
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(extensible ? 40 : 16, 16);
  buffer.writeUInt16LE(extensible ? 0xfffe : 1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(frames, 24);
  buffer.writeUInt32LE(frames * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  if (extensible) {
    buffer.writeUInt16LE(22, 36);
    buffer.writeUInt16LE(16, 38);
    buffer.writeUInt32LE(4, 40);
    Buffer.from("0100000000001000800000aa00389b71", "hex").copy(buffer, 44);
  }
  buffer.write("data", header - 8);
  buffer.writeUInt32LE(frames * 2, header - 4);
  return { name: extensible ? "pcm-extensible.wav" : "pcm.wav", mimeType: "audio/wav", buffer };
}
