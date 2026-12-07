import { describe, expect, it } from "vitest";
import { command, countdownLimit, readTimer, ready, recoverTimer, stopwatchLimit } from "./timer";
import { durationMs, initial, presets, validSettings } from "./model";
import { validCheckpoint, validPreset, validSnapshot } from "./snapshot";

describe("motor temporal", () => {
  it("inicia, ignora el inicio repetido, pausa y conserva la fracción al reanudar", () => {
    const started = command(ready("countdown", 5000), "start", 1000, 5000);
    expect(command(started, "start", 1100, 5000)).toBe(started);
    const paused = command(started, "pause", 2451, 5000);
    expect(paused.remaining).toBe(3549);
    const resumed = command(paused, "start", 10000, 5000);
    expect(readTimer(resumed, 10550, 0).text).toBe("00:03");
    expect(command(resumed, "reset", 11000, 5000)).toEqual(ready("countdown", 5000));
  });

  it("se ajusta sin deriva y finaliza una vez aunque se salten ticks", () => {
    const started = command(ready("countdown", 120000), "start", 100, 120000);
    const plus = command(started, "add", 3301, 120000);
    expect(plus.remaining).toBe(176799);
    const paused = command(plus, "pause", 3788, 120000);
    expect(command(paused, "subtract", 9500, 120000).remaining).toBe(116312);
    const finished = command(plus, "tick", 250000, 120000);
    expect(finished.phase).toBe("finished");
    expect(command(finished, "tick", 260000, 120000)).toBe(finished);
    expect(readTimer(finished, 260000, 30)).toMatchObject({
      text: "00:00",
      warning: false,
      progress: 0,
    });
  });

  it("limita los ajustes, permite llegar a cero desde pausa y deriva el aviso", () => {
    const started = command(ready("countdown", 90000), "start", 100, 90000);
    expect(readTimer(started, 60100, 30).warning).toBe(true);
    expect(command(command(started, "pause", 60101, 90000), "subtract", 65000, 90000).phase).toBe(
      "finished",
    );
    expect(
      command(
        command(ready("countdown", countdownLimit), "start", 100, countdownLimit),
        "add",
        220,
        countdownLimit,
      ).remaining,
    ).toBe(countdownLimit);
  });

  it("mide tiempo ascendente, termina explícitamente en pausa y respeta el límite", () => {
    const started = command(ready("stopwatch", 5000), "start", 1000, 5000);
    expect(readTimer(started, 3299, 30).text).toBe("00:00:02");
    expect(command(started, "finish", 3299, 5000)).toBe(started);
    expect(command(command(started, "pause", 3299, 5000), "finish", 5000, 5000).elapsed).toBe(2299);
    expect(readTimer(started, stopwatchLimit + 4000, 30)).toMatchObject({
      text: "99:59:59",
      phase: "finished",
      warning: false,
    });
  });

  it("recupera el vencimiento y las pausas y congela el reloj ante referencias incoherentes", () => {
    const started = command(ready("countdown", 5000), "start", 10000, 5000);
    const saved = { wall: 30000, mono: 11250 };
    expect(recoverTimer(started, saved, { wall: 34000, mono: 15250 }).timer.phase).toBe("finished");
    expect(recoverTimer(started, saved, { wall: 2000, mono: 15250 })).toMatchObject({
      timer: { phase: "paused", remaining: 3750 },
      uncertain: true,
    });
    expect(recoverTimer(started, saved, { wall: 30000, mono: 30000 }).uncertain).toBe(true);
    const paused = command(started, "pause", 10850, 5000);
    expect(recoverTimer(paused, saved, { wall: 45000, mono: 22000 }).timer).toBe(paused);
    expect(readTimer(started, 12000, 0).text).toBe("00:03");
  });
});

describe("datos de configuración e instantáneas", () => {
  const id = "abcdef1234567890";
  const snapshot = {
    version: 1,
    id,
    revision: 0,
    settings: initial,
    timer: ready("countdown", 300000),
  };
  it("valida límites y los cinco presets incorporados", () => {
    expect(durationMs("23:59:59")).toBe(countdownLimit);
    for (const duration of ["24:00:00", "00:00:00", "00:99:00", "1:00"])
      expect(durationMs(duration)).toBeNull();
    expect(Object.values(presets).every((preset) => validSettings(preset.settings))).toBe(true);
    expect(validSettings({ ...initial, volume: 101 })).toBe(false);
    expect(validSettings({ ...initial, title: "x".repeat(73) })).toBe(false);
    expect(validPreset({ id, name: "Trabajo", settings: initial })).toBe(true);
    expect(validPreset({ id, name: " ", settings: initial })).toBe(false);
  });
  it("rechaza versiones, modos y referencias temporales inválidas", () => {
    expect(validSnapshot(snapshot)).toBe(true);
    expect(validSnapshot({ ...snapshot, revision: NaN })).toBe(false);
    expect(validSnapshot({ ...snapshot, version: 2 })).toBe(false);
    expect(validSnapshot({ ...snapshot, timer: { ...snapshot.timer, mode: "stopwatch" } })).toBe(
      false,
    );
    expect(validCheckpoint({ ...snapshot, wall: 500, mono: 100 })).toBe(true);
    expect(
      validCheckpoint({
        ...snapshot,
        timer: { ...snapshot.timer, anchor: 101 },
        wall: 500,
        mono: 100,
      }),
    ).toBe(false);
  });
});

describe("representación del progreso", () => {
  it.each([3000, 90_000, countdownLimit])(
    "va de 100 a 0 para una duración de %i ms",
    (duration) => {
      const initial = ready("countdown", duration);
      expect(readTimer(initial, 1000, 30).progress).toBe(100);
      const running = command(initial, "start", 1000, duration);
      expect(readTimer(running, 1000 + duration / 2, 30).progress).toBeCloseTo(50);
      const finished = command(running, "tick", 1001 + duration, duration);
      expect(readTimer(finished, 1001 + duration, 30).progress).toBe(0);
      expect(
        readTimer(command(finished, "reset", 1001 + duration, duration), 1001 + duration, 30)
          .progress,
      ).toBe(100);
    },
  );

  it("recalcula el total efectivo al ajustar y congela la barra al pausar", () => {
    const started = command(ready("countdown", 120_000), "start", 1000, 120_000);
    const paused = command(started, "pause", 61_000, 120_000);
    const adjusted = command(paused, "add", 700_000, 120_000);
    expect(readTimer(adjusted, 7_000_000, 30).progress).toBeCloseTo(200 / 3);
    expect(readTimer(command(adjusted, "subtract", 700_001, 120_000), 7_000_000, 30).progress).toBe(
      50,
    );
    expect(readTimer(ready("stopwatch", 120_000), 1, 30).progress).toBe(0);
  });

  it("mantiene ocho caracteres al cruzar la hora y tras ampliar la cuenta", () => {
    const duration = 3_600_000;
    const started = command(ready("countdown", duration), "start", 100, duration);
    expect(readTimer(started, 100, 0).text).toBe("01:00:00");
    expect(readTimer(started, 1100, 0).text).toBe("00:59:59");
    const short = command(ready("countdown", duration - 1000), "start", 100, duration - 1000);
    const extended = command(short, "add", 100, duration - 1000);
    expect(readTimer(extended, 100, 0).text).toBe("01:00:59");
    expect(readTimer(command(extended, "subtract", 100, duration - 1000), 100, 0).text).toBe(
      "00:59:59",
    );
  });

  it("resume tras una suspensión simulada sin acumular ticks y detecta un reloj de pared divergente", () => {
    const started = command(ready("countdown", 120_000), "start", 1000, 120_000);
    const saved = { wall: 1_000_000, mono: 2000 };
    const resumed = recoverTimer(started, saved, { wall: 1_060_000, mono: 62_000 });
    expect(resumed.uncertain).toBe(false);
    expect(readTimer(resumed.timer, 62_000, 30).text).toBe("00:59");
    expect(readTimer(resumed.timer, 62_000, 30).progress).toBeCloseTo((100 * 59) / 120);
    const shifted = recoverTimer(started, saved, { wall: 4_600_000, mono: 62_000 });
    expect(shifted.uncertain).toBe(true);
    expect(readTimer(shifted.timer, 62_000, 30)).toMatchObject({ phase: "paused", text: "01:59" });
    expect(command(started, "tick", 200_000, 120_000).phase).toBe("finished");
  });

  it("el aviso se activa sólo durante la cuenta y se despeja al ampliar el tiempo", () => {
    const started = command(ready("countdown", 31_000), "start", 1000, 31_000);
    expect(readTimer(started, 1999, 30).warning).toBe(false);
    expect(readTimer(started, 2000, 30).warning).toBe(true);
    expect(readTimer(started, 2000, 0).warning).toBe(false);
    expect(readTimer(command(started, "add", 2000, 31_000), 2000, 30).warning).toBe(false);
  });
});

describe("coherencia de instantáneas guardadas o recibidas", () => {
  const settings = initial;
  const valid = {
    version: 1,
    id: "abcdef1234567890",
    revision: 1,
    settings,
    timer: ready("countdown", 300000),
  };

  it("rechaza un reloj listo con un valor distinto de la duración y un final con tiempo restante", () => {
    expect(validSnapshot(valid)).toBe(true);
    expect(validSnapshot({ ...valid, timer: { ...valid.timer, remaining: 0 } })).toBe(false);
    expect(validSnapshot({ ...valid, timer: { ...valid.timer, phase: "finished" } })).toBe(false);
  });

  it("rechaza horas ocultas en un cronómetro y usa una lectura terminada válida", () => {
    expect(
      validSnapshot({
        ...valid,
        settings: { ...settings, clock: "stopwatch" },
        timer: { ...ready("stopwatch", 300000), hours: false },
      }),
    ).toBe(false);
    expect(
      validSnapshot({
        ...valid,
        timer: { ...valid.timer, phase: "finished", remaining: 0, elapsed: 300000 },
      }),
    ).toBe(true);
  });
});

it("muestra una hora cuando un ajuste deja 59:59.5 y mantiene el formato al bajar de ahí", () => {
  const duration = 59 * 60 * 1000;
  const started = command(ready("countdown", duration), "start", 1000, duration);
  const adjusted = command(started, "add", 1500, duration);
  expect(readTimer(adjusted, 1500, 0).text).toBe("01:00:00");
  expect(readTimer(adjusted, 2100, 0).text).toBe("00:59:59");
});
