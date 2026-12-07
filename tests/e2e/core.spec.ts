import { expect } from "@playwright/test";
import { button, clock, duration, operator, project, saved, test } from "./helpers";

test("el Hub abre Countdown y comparte una cuenta real entre pestañas", async ({ page }) => {
  await page.clock.install();
  await page.goto("./");
  await page.getByRole("link", { name: "Abrir Stage Countdown", exact: true }).click();
  await expect(clock(page)).toHaveText("05:00");
  for (const name of ["Swag Roulette", "Stage Display"]) {
    await page.getByRole("link", { name: "Herramientas", exact: true }).click();
    const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name }) });
    await expect(card.getByText("Planificada")).toBeVisible();
    await expect(card.getByRole("link")).toHaveCount(0);
    await page.getByRole("link", { name: "Abrir Stage Countdown", exact: true }).click();
    await expect(clock(page)).toBeVisible();
  }
  const audience = await project(page);
  await expect(clock(audience)).toHaveText("05:00");
  await expect(audience.locator("nav, audio, form")).toHaveCount(0);
  await button(page, "Iniciar").click();
  await page.clock.fastForward(1200);
  await expect(clock(audience)).not.toHaveText("05:00");
  await button(page, "Pausar").click();
  await expect(audience.getByText("En pausa", { exact: true })).toBeVisible();
  const paused = await clock(page).textContent();
  await expect(clock(audience)).toHaveText(paused!);
  await audience.reload();
  await expect(clock(audience)).toHaveText(paused!);
  await audience.close();
  await page.clock.fastForward(96_000);
  await expect(page.getByText("Sin presentación conectada")).toBeVisible();
});

test("contenido y apariencia se recuperan en el mismo origen", async ({ page }) => {
  await operator(page);
  const audience = await project(page);
  await button(page, "Contenido").click();
  await page.getByLabel("Título", { exact: true }).fill("Descanso de integración");
  await expect(audience.getByText("Descanso de integración", { exact: true })).toBeVisible();
  await button(page, "Apariencia").click();
  await page.getByRole("radio", { name: "Esencial" }).check();
  await expect(audience.locator(".stage-scene")).toHaveAttribute("data-layout", "essential");
  await saved(page);
  await page.reload();
  await expect(page.getByText("Descanso de integración", { exact: true })).toBeVisible();
  const current = await project(page);
  await expect(current.locator(".stage-scene")).toHaveAttribute("data-layout", "essential");
});

test("Espacio respeta inputs, botones y paneles del inspector", async ({ page }) => {
  await operator(page);
  const main = page.getByRole("main");
  await main.focus();
  await page.keyboard.press("Tab");
  await expect(button(page, "Iniciar")).toBeFocused();
  await expect(button(page, "Iniciar")).toHaveCSS("outline-style", "solid");
  await button(page, "Contenido").focus();
  await page.keyboard.press("Space");
  const title = page.getByLabel("Título", { exact: true });
  await title.fill("Título");
  await title.press("End");
  await title.press("Space");
  await page.keyboard.type("editable");
  await expect(title).toHaveValue("Título editable");
  await expect(clock(page)).toHaveText("05:00");
  await expect(button(page, "Iniciar")).toBeVisible();
  await main.focus();
  await page.keyboard.press("Space");
  await expect(button(page, "Pausar")).toBeVisible();
});

test("los campos inválidos bloquean el inicio sin reemplazar la última duración válida", async ({
  page,
}) => {
  await operator(page);
  await duration(page, "00", "00", "00");
  await expect(button(page, "Iniciar")).toBeDisabled();
  await expect(page.getByLabel("Segundos", { exact: true })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await duration(page, "00", "00", "10");
  await expect(button(page, "Iniciar")).toBeEnabled();
  await expect(clock(page)).toHaveText("00:10");
});
