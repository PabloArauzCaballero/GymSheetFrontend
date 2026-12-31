import { BUNDLED_POOL } from "@gymsheet/routine-engine/test-pool";
import { describe, expect, it } from "vitest";
import {
  createRepiSession,
  isRepiReady,
  repiSessionReducer,
  type RepiSession,
} from "./repi-session";

const known = {
  goal: "HIPERTROFIA",
  level: "INTERMEDIATE",
  days: 4,
  place: "gym",
} as const;
const built = (): RepiSession =>
  repiSessionReducer(createRepiSession(known), {
    type: "build",
    pool: BUNDLED_POOL,
  });

describe("repiSessionReducer", () => {
  it("answer y skip avanzan sin pasar del final; skip en la última pregunta deja lista la sesión", () => {
    let s = createRepiSession(known);
    expect(s.step).toBe(0);
    s = repiSessionReducer(s, {
      type: "answer",
      id: "limits",
      value: ["RODILLA"],
    });
    expect(s.step).toBe(1);
    expect(s.answers.limits).toEqual(["RODILLA"]);
    s = repiSessionReducer(s, { type: "skip" });
    expect(isRepiReady(s)).toBe(true);
    s = repiSessionReducer(s, { type: "skip" });
    expect(s.step).toBe(s.questions.length);
  });

  it("back retrocede, conserva las respuestas y no baja de 0", () => {
    let s = createRepiSession(known);
    s = repiSessionReducer(s, {
      type: "answer",
      id: "limits",
      value: ["RODILLA"],
    });
    s = repiSessionReducer(s, { type: "back" });
    expect(s.step).toBe(0);
    expect(s.answers.limits).toEqual(["RODILLA"]);
    expect(repiSessionReducer(s, { type: "back" }).step).toBe(0);
  });

  it("build es determinista y another cambia la semilla", () => {
    expect(built().proposal).toEqual(built().proposal);
    const other = repiSessionReducer(built(), {
      type: "another",
      pool: BUNDLED_POOL,
    });
    expect(other.seed).toBe(1);
    expect(other.proposal?.variantSeed).toBe(1);
  });

  it("remove guarda undo y undo lo restaura", () => {
    const s0 = built();
    const s1 = repiSessionReducer(s0, { type: "remove", day: 0, index: 0 });
    expect(s1.undo).toBe(s0.proposal);
    const s2 = repiSessionReducer(s1, { type: "undo" });
    expect(s2.proposal).toBe(s0.proposal);
    expect(s2.undo).toBeNull();
  });

  it("editar series o cambiar ejercicio invalida el deshacer (no pierde la edición)", () => {
    const removed = repiSessionReducer(built(), {
      type: "remove",
      day: 0,
      index: 0,
    });
    const edited = repiSessionReducer(removed, {
      type: "sets",
      day: 0,
      index: 0,
      delta: 1,
    });
    expect(edited.undo).toBeNull();
    expect(repiSessionReducer(edited, { type: "undo" })).toBe(edited);
    const candidate = BUNDLED_POOL.exercises[0]!;
    const swapped = repiSessionReducer(removed, {
      type: "swap",
      day: 0,
      index: 0,
      exercise: candidate,
    });
    expect(swapped.undo).toBeNull();
  });

  it("reset reinicia con lo conocido", () => {
    expect(
      repiSessionReducer(built(), { type: "reset", known: { goal: "FUERZA" } }),
    ).toEqual(createRepiSession({ goal: "FUERZA" }));
  });
});
