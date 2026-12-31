import { describe, expect, it } from "vitest";
import { BUNDLED_POOL } from "./test-pool";
import {
  EQUIPMENT_PRESETS,
  GOALS,
  LEVELS,
  alternativesFor,
  generateProposal,
  parseEnginePool,
  removeExercise,
  setExerciseSets,
  swapExercise,
  type EngineInput,
  type Limitation,
  type PoolExercise,
} from "./index";
import {
  LIMITATION_JOINT,
  MIN_SETS,
  PULL_PATTERNS,
  PUSH_PATTERNS,
} from "./rules";

const POOL = BUNDLED_POOL;
const byId = new Map<string, PoolExercise>(
  POOL.exercises.map((exercise) => [exercise.id, exercise]),
);

function base(overrides: Partial<EngineInput> = {}): EngineInput {
  return {
    goal: "HIPERTROFIA",
    level: "INTERMEDIATE",
    daysPerWeek: 4,
    pool: POOL,
    ...overrides,
  };
}

function sets(
  proposal: ReturnType<typeof generateProposal>,
  patterns: readonly string[],
): number {
  return proposal.days
    .flatMap((d) => d.exercises)
    .filter((e) => patterns.includes(e.pattern))
    .reduce((s, e) => s + e.sets, 0);
}

describe("pool curado", () => {
  it("trae ~150+ ejercicios con rasgos válidos y ids únicos", () => {
    expect(POOL.exercises.length).toBeGreaterThanOrEqual(150);
    expect(new Set(POOL.exercises.map((e) => e.id)).size).toBe(
      POOL.exercises.length,
    );
    expect(parseEnginePool(POOL).exercises.length).toBe(POOL.exercises.length);
  });
  it("parseEnginePool descarta filas desconocidas sin romper", () => {
    const parsed = parseEnginePool({
      version: "x",
      exercises: [{ id: "a", pattern: "teleport", primary: "chest" }, null],
    });
    expect(parsed.exercises).toHaveLength(0);
  });
});

describe("R1 · partición por días y nivel (por tabla)", () => {
  const rows: [
    number,
    EngineInput["level"],
    EngineInput["goal"],
    number,
    string[],
  ][] = [
    [
      2,
      "INTERMEDIATE",
      "HIPERTROFIA",
      2,
      ["Cuerpo completo A", "Cuerpo completo B"],
    ],
    [
      3,
      "BEGINNER",
      "HIPERTROFIA",
      3,
      ["Cuerpo completo A", "Cuerpo completo B", "Cuerpo completo C"],
    ],
    [3, "INTERMEDIATE", "HIPERTROFIA", 3, ["Empuje", "Tirón", "Pierna"]],
    [
      4,
      "INTERMEDIATE",
      "FUERZA",
      4,
      ["Torso A", "Pierna A", "Torso B", "Pierna B"],
    ],
    [
      6,
      "ADVANCED",
      "HIPERTROFIA",
      6,
      ["Empuje", "Tirón", "Pierna", "Empuje B", "Tirón B", "Pierna B"],
    ],
    [
      6,
      "BEGINNER",
      "HIPERTROFIA",
      4,
      ["Torso A", "Pierna A", "Torso B", "Pierna B"],
    ],
    [
      5,
      "INTERMEDIATE",
      "SALUD_GENERAL",
      4,
      ["Torso A", "Pierna A", "Torso B", "Pierna B"],
    ],
  ];
  it.each(rows)(
    "%i días · %s · %s → %i días",
    (days, level, goal, expected, labels) => {
      const proposal = generateProposal(
        base({ daysPerWeek: days, level, goal }),
      );
      expect(proposal.days).toHaveLength(expected);
      expect(proposal.days.map((d) => d.label)).toEqual(labels);
      if (expected < days)
        expect(proposal.warnings.join(" ")).toMatch(/Bajamos de/);
    },
  );
  it("respeta los días elegidos si coinciden en número", () => {
    const proposal = generateProposal(
      base({ daysPerWeek: 3, weekdays: [6, 2, 4] }),
    );
    expect(proposal.days.map((d) => d.weekday)).toEqual([2, 4, 6]);
  });
});

describe("R3 y R4 · repeticiones, RIR y descansos por objetivo (por tabla)", () => {
  const rows: [EngineInput["goal"], number, number, number][] = [
    ["HIPERTROFIA", 6, 10, 2],
    ["FUERZA", 3, 6, 2],
    ["RESISTENCIA", 12, 15, 3],
    ["SALUD_GENERAL", 8, 12, 3],
    ["REHABILITACION", 12, 15, 4],
  ];
  it.each(rows)(
    "%s: primer básico %i-%i reps, RIR %i",
    (goal, min, max, rir) => {
      const proposal = generateProposal(
        base({ goal, level: "ADVANCED", daysPerWeek: 3 }),
      );
      const first = proposal.days[0]?.exercises.find(
        (e) => e.mechanics === "compound",
      );
      expect(first).toBeDefined();
      expect(first?.repsMin).toBeGreaterThanOrEqual(min);
      expect(first?.repsMax).toBeLessThanOrEqual(Math.max(max, 10));
      if (goal !== "REHABILITACION")
        expect(first?.rir).toBeGreaterThanOrEqual(rir - 1);
    },
  );
  it("fuerza descansa más que resistencia", () => {
    const strength =
      generateProposal(base({ goal: "FUERZA" })).days[0]?.exercises[0]
        ?.restSec ?? 0;
    const endurance =
      generateProposal(base({ goal: "RESISTENCIA" })).days[0]?.exercises[0]
        ?.restSec ?? 0;
    expect(strength).toBeGreaterThan(endurance);
  });
});

describe("invariantes sobre una malla de entradas", () => {
  const equipmentSets = Object.entries(EQUIPMENT_PRESETS);
  const cases: EngineInput[] = [];
  for (const goal of GOALS) {
    for (const level of LEVELS) {
      for (const days of [2, 3, 4, 5, 6]) {
        for (const [, equipment] of equipmentSets) {
          for (const minutes of [30, 60, 90]) {
            cases.push(
              base({
                goal,
                level,
                daysPerWeek: days,
                equipment,
                sessionMinutes: minutes,
              }),
            );
          }
        }
      }
    }
  }

  it(`cubre ${cases.length} casos sin romper las invariantes`, () => {
    for (const input of cases) {
      const proposal = generateProposal(input);
      const label = `${input.goal}/${input.level}/${input.daysPerWeek}/${(input.equipment ?? []).length}/${input.sessionMinutes}`;
      const available = new Set(["peso_corporal", ...(input.equipment ?? [])]);
      for (const day of proposal.days) {
        const ids = day.exercises.map((e) => e.exerciseId);
        expect(new Set(ids).size, `${label} repite ejercicio`).toBe(ids.length);
        for (const item of day.exercises) {
          const pool = byId.get(item.exerciseId);
          expect(pool, label).toBeDefined();
          expect(
            pool?.equipment.every((t) => available.has(t)),
            `${label} material de ${item.name}`,
          ).toBe(true);
          expect(item.sets, label).toBeGreaterThanOrEqual(MIN_SETS);
          expect(item.sets, label).toBeLessThanOrEqual(5);
          expect(item.repsMin, label).toBeLessThanOrEqual(item.repsMax);
        }
        // R6: cabe en el tiempo salvo que ya estemos en el mínimo de series y ejercicios.
        const floor =
          day.exercises.length <= 4 &&
          day.exercises.every((e) => e.sets <= MIN_SETS);
        if (!floor)
          expect(
            day.estimatedMinutes,
            `${label} ${day.label}`,
          ).toBeLessThanOrEqual((input.sessionMinutes ?? 60) + 1);
      }
      // R5: tirón ≥ empuje, o un aviso si el material no permite equilibrar.
      if (sets(proposal, PULL_PATTERNS) < sets(proposal, PUSH_PATTERNS)) {
        expect(proposal.warnings.join(" "), label).toMatch(/poco tirón/);
      }
      expect(proposal.rationale.map((r) => r.code)).toEqual([
        "R1",
        "R2",
        "R3",
        "R4",
        "R5",
        "R6",
        "R7",
        "R8",
      ]);
      expect(
        proposal.rationale.every(
          (r) =>
            r.text.length > 20 && r.evidence.every((e) => e.verificar === true),
        ),
      ).toBe(true);
    }
  });

  it("es determinista: misma entrada, misma salida", () => {
    for (const input of cases.filter((_, i) => i % 97 === 0)) {
      expect(generateProposal(input)).toEqual(generateProposal(input));
    }
  });

  it("el rango de semanas y la progresión son coherentes", () => {
    const p = generateProposal(base({ level: "BEGINNER" }));
    expect(p.weeks).toBe(8);
    expect(p.progression).toEqual({
      active: true,
      deloadEvery: 6,
      method: "double",
    });
    expect(
      generateProposal(base({ goal: "SALUD_GENERAL" })).progression.active,
    ).toBe(false);
  });
});

describe("R8 · seguridad", () => {
  it("cada limitación articular excluye ejercicios con estrés alto en esa articulación", () => {
    for (const limitation of Object.keys(LIMITATION_JOINT) as Limitation[]) {
      const joint = LIMITATION_JOINT[limitation];
      if (!joint) continue;
      for (const days of [3, 4, 6]) {
        const proposal = generateProposal(
          base({ limitations: [limitation], daysPerWeek: days }),
        );
        for (const item of proposal.days.flatMap((d) => d.exercises)) {
          expect(
            byId.get(item.exerciseId)?.stress[joint] ?? 0,
            `${limitation} ${item.name}`,
          ).toBeLessThan(2);
        }
      }
    }
  });
  it("el aviso nombra las zonas en español con tilde y en un solo mensaje", () => {
    const proposal = generateProposal(
      base({ limitations: ["MUNECA", "ESPALDA_BAJA"] }),
    );
    const avisos = proposal.warnings.filter((w) => w.startsWith("Evitamos"));
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toContain("muñeca y espalda baja");
    expect(avisos[0]).not.toMatch(/muneca|_/);
  });
  it.each(["CARDIOVASCULAR", "EMBARAZO", "POSTOPERATORIO"] as Limitation[])(
    "%s → plantilla suave y aviso profesional",
    (limitation) => {
      const proposal = generateProposal(
        base({
          limitations: [limitation],
          daysPerWeek: 5,
          goal: "FUERZA",
          level: "ADVANCED",
        }),
      );
      expect(proposal.professionalAdvice).toBe(true);
      expect(proposal.days.length).toBeLessThanOrEqual(3);
      expect(proposal.warnings.join(" ")).toMatch(/profesional de la salud/);
      for (const item of proposal.days.flatMap((d) => d.exercises)) {
        expect(item.sets).toBe(2);
        expect(item.rir).toBeGreaterThanOrEqual(3);
        const pool = byId.get(item.exerciseId);
        expect(
          Object.values(pool?.stress ?? {}).every((v) => (v ?? 0) < 2),
        ).toBe(true);
      }
    },
  );
  it("rehabilitación usa la plantilla suave", () => {
    const proposal = generateProposal(
      base({ goal: "REHABILITACION", level: "ADVANCED" }),
    );
    expect(proposal.professionalAdvice).toBe(true);
    expect(proposal.weeks).toBe(6);
  });
  it("un principiante nunca recibe ejercicios técnicos de dificultad 3", () => {
    const proposal = generateProposal(
      base({ level: "BEGINNER", daysPerWeek: 3 }),
    );
    for (const item of proposal.days.flatMap((d) => d.exercises)) {
      expect(byId.get(item.exerciseId)?.difficulty).toBeLessThanOrEqual(2);
    }
  });
});

describe("músculos con foco y variantes", () => {
  it("priorizar un músculo sube sus series semanales", () => {
    const plain = generateProposal(base({ sessionMinutes: 90 }));
    const focus = generateProposal(
      base({ sessionMinutes: 90, focusMuscles: ["glutes"] }),
    );
    expect(focus.weeklySets.glutes ?? 0).toBeGreaterThan(
      plain.weeklySets.glutes ?? 0,
    );
  });
  it("«Otra opción» (otra semilla) cambia ejercicios y conserva las reglas", () => {
    const a = generateProposal(base({ variantSeed: 0 }));
    const b = generateProposal(base({ variantSeed: 1 }));
    const ids = (p: typeof a) =>
      p.days.flatMap((d) => d.exercises.map((e) => e.exerciseId)).join(",");
    expect(ids(a)).not.toBe(ids(b));
    expect(b.days.map((d) => d.label)).toEqual(a.days.map((d) => d.label));
    expect(b.variantSeed).toBe(1);
  });
});

describe("edición de la propuesta", () => {
  const input = base();
  const proposal = generateProposal(input);

  it("Cambiar: 3-5 alternativas del mismo patrón, sin repetir el día", () => {
    const alts = alternativesFor(input, proposal, 0, 0, 5);
    expect(alts.length).toBeGreaterThanOrEqual(3);
    const current = proposal.days[0]?.exercises[0];
    const inDay = new Set(proposal.days[0]?.exercises.map((e) => e.exerciseId));
    for (const alt of alts) {
      expect(inDay.has(alt.id)).toBe(false);
      expect(
        alt.primary === current?.primary || alt.pattern === current?.pattern,
      ).toBe(true);
    }
  });
  it("swap conserva las series y recalcula esquema y músculos", () => {
    const alt = alternativesFor(input, proposal, 0, 0, 1)[0];
    expect(alt).toBeDefined();
    if (!alt) return;
    const next = swapExercise(proposal, 0, 0, alt);
    expect(next.days[0]?.exercises[0]?.exerciseId).toBe(alt.id);
    expect(next.days[0]?.exercises[0]?.sets).toBe(
      proposal.days[0]?.exercises[0]?.sets,
    );
    expect(proposal.days[0]?.exercises[0]?.exerciseId).not.toBe(alt.id); // inmutable
  });
  it("Series ± y Quitar recalculan tiempo y series semanales", () => {
    const more = setExerciseSets(
      proposal,
      0,
      0,
      (proposal.days[0]?.exercises[0]?.sets ?? 3) + 1,
    );
    expect(more.days[0]?.estimatedMinutes).toBeGreaterThanOrEqual(
      proposal.days[0]?.estimatedMinutes ?? 0,
    );
    const removed = removeExercise(proposal, 0, 0);
    expect(removed.days[0]?.exercises.length).toBe(
      (proposal.days[0]?.exercises.length ?? 1) - 1,
    );
    expect(removed.days[0]?.estimatedMinutes).toBeLessThan(
      proposal.days[0]?.estimatedMinutes ?? 0,
    );
  });
});

describe("golden", () => {
  const cases: [string, EngineInput][] = [
    [
      "principiante en casa 3 días",
      base({
        level: "BEGINNER",
        goal: "SALUD_GENERAL",
        daysPerWeek: 3,
        equipment: EQUIPMENT_PRESETS.home,
        sessionMinutes: 45,
      }),
    ],
    ["intermedio gimnasio 4 días hipertrofia", base()],
    [
      "avanzado fuerza 5 días con rodilla",
      base({
        level: "ADVANCED",
        goal: "FUERZA",
        daysPerWeek: 5,
        limitations: ["RODILLA"],
        sessionMinutes: 75,
      }),
    ],
  ];
  it.each(cases)("%s", (_name, input) => {
    const proposal = generateProposal(input);
    const summary = {
      name: proposal.name,
      weeks: proposal.weeks,
      progression: proposal.progression,
      weeklySets: proposal.weeklySets,
      warnings: proposal.warnings,
      assumptions: proposal.assumptions,
      days: proposal.days.map((d) => ({
        weekday: d.weekday,
        label: d.label,
        minutes: d.estimatedMinutes,
        exercises: d.exercises.map(
          (e) =>
            `${e.exerciseId} ${e.sets}x${e.repsMin}-${e.repsMax} RIR${e.rir} ${e.restSec}s`,
        ),
      })),
    };
    expect(summary).toMatchSnapshot();
  });
});
