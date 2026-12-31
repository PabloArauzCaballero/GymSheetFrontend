import { describe, expect, it } from "vitest";
import {
  PROGRAM_CLOSE_COPY,
  isAwaitingDecision,
  programCloseButtonLabel,
  programCloseLede,
  programClosePendingNote,
  programClosePrimaryOption,
  programCloseWeeksValue,
  summarizeProgramClose,
} from "./program-close";

const week = (cumplida: boolean | null) => ({ cumplida });
const goal = (alcanzadaEn: string | null, marcaMetaKg: number | null = 100) => ({ alcanzadaEn, marcaMetaKg });

describe("summarizeProgramClose", () => {
  it("una semana sin cerrar no cuenta como fallida", () => {
    const s = summarizeProgramClose([week(null), week(null), week(null), week(null), week(null)], []);
    expect(s).toMatchObject({ closedWeeks: 0, doneWeeks: 0, pendingWeeks: 5, progressed: false });
    expect(programCloseWeeksValue(s)).toBe("—");
    expect(programCloseLede(s)).not.toMatch(/0/);
  });
  it("cuenta cumplidas sobre cerradas", () => {
    const s = summarizeProgramClose([week(true), week(true), week(false), week(null)], []);
    expect(programCloseWeeksValue(s)).toBe("2 de 3");
    expect(programCloseLede(s)).toBe("Cumpliste 2 de 3 semanas.");
    expect(programClosePendingNote(s)).toBe("1 semana pendiente de cerrar; no se tiene en cuenta.");
  });
  it("solo cuenta las metas con marca", () => {
    const s = summarizeProgramClose([], [goal("2026-12-01"), goal(null), goal(null, null)]);
    expect(s).toMatchObject({ goalsTotal: 2, goalsReached: 1, progressed: true });
  });
  it("sin semanas pendientes no hay nota", () => {
    expect(programClosePendingNote(summarizeProgramClose([week(true)], []))).toBeNull();
  });
  it("0 cumplidas de cerradas dice algo neutro y plural correcto", () => {
    const s = summarizeProgramClose([week(false)], []);
    expect(programCloseLede(s)).toBe("Cerramos 1 semana. Puedes empezar de nuevo cuando quieras.");
  });
});

describe("opciones", () => {
  it("repetir solo si hubo progreso", () => {
    expect(programClosePrimaryOption(summarizeProgramClose([week(true)], [])).label).toBe("Repetir con las cargas nuevas");
    expect(programClosePrimaryOption(summarizeProgramClose([week(false)], [])).label).toBe("Empezar de nuevo");
    expect(programClosePrimaryOption(summarizeProgramClose([week(null)], [])).action).toBe("REPEAT");
  });
  it("el botón en curso conserva su texto con gerundio", () => {
    expect(programCloseButtonLabel("REPEAT", "Empezar de nuevo", "REPEAT")).toBe(PROGRAM_CLOSE_COPY.busy.REPEAT);
    expect(programCloseButtonLabel("STOP", "Terminar programa", "REPEAT")).toBe("Terminar programa");
    expect(programCloseButtonLabel("STOP", "Terminar programa", null)).toBe("Terminar programa");
  });
  it("no deja «v1» ni «Apagar» en el texto", () => {
    expect(JSON.stringify(PROGRAM_CLOSE_COPY)).not.toMatch(/v1|Apagar/);
  });
});

describe("isAwaitingDecision", () => {
  it("solo el programa terminado solo espera decisión", () => {
    expect(isAwaitingDecision({ estado: "FINISHED", motivoCierre: "COMPLETED" })).toBe(true);
    expect(isAwaitingDecision({ estado: "FINISHED", motivoCierre: "REPLACED" })).toBe(false);
    expect(isAwaitingDecision({ estado: "ACTIVE", motivoCierre: null })).toBe(false);
  });
});
