import {
  BASE_WEEKLY_SETS,
  DEFAULT_SESSION_MINUTES,
  DEFAULT_WEEKDAYS,
  GENTLE_REST_SECONDS,
  GENTLE_SCHEME,
  ENGINE_VERSION,
  FOCUS_BONUS_SETS,
  GOAL_NAMES,
  GOAL_VOLUME_FACTOR,
  JITTER_RANGE,
  LIMITATION_JOINT,
  LIMITATION_STRESS1_PENALTY,
  MAX_DIFFICULTY,
  MAX_SETS,
  MAX_WEEKLY_SETS,
  MIN_SESSION_MINUTES,
  MIN_SETS,
  MIN_WEEKLY_SETS,
  MUSCLE_FACTOR,
  MUSCLE_NAMES_ES,
  PATTERN_WHY,
  PROGRESSION_GOALS,
  PULL_PATTERNS,
  PUSH_PATTERNS,
  SAFETY_LIMITATIONS,
  SET_WORK_SECONDS,
  SLOTS,
  STRESS_PENALTY,
  TIER_SCORE,
  USED_PENALTY,
  WARMUP_MINUTES,
  deloadEvery,
  maxDays,
  planWeeks,
  repScheme,
  restSeconds,
  templatesFor,
  type SlotId,
} from "./rules";
import type {
  EngineInput,
  Joint,
  Limitation,
  Muscle,
  Pattern,
  PoolExercise,
  ProposalDay,
  ProposalExercise,
  Rationale,
  RoutineProposal,
  Weekday,
} from "./types";
import { MUSCLES } from "./types";

// ------------------------------------------------------------------ utilidades

/** FNV-1a de 32 bits: barato, estable entre plataformas y suficiente para desempatar. */
function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function jitter(seed: number, key: string): number {
  if (seed === 0) return 0; // la propuesta base es la más explicable: sin variación
  return ((hash32(`${seed}|${key}`) % 1000) / 1000) * JITTER_RANGE;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function keyOf(exercise: PoolExercise): string {
  return exercise.key ?? exercise.id;
}

// ------------------------------------------------------------------ contexto

type Context = {
  available: Set<string>;
  maxDifficulty: number;
  banned: Set<Joint>;
  soft: Set<Joint>;
  gentle: boolean;
  excludedPatterns: Set<Pattern>;
  focus: Set<Muscle>;
  seed: number;
  level: EngineInput["level"];
};

function buildContext(input: EngineInput, gentle: boolean): Context {
  const banned = new Set<Joint>();
  for (const limitation of input.limitations ?? []) {
    const joint = LIMITATION_JOINT[limitation];
    if (joint) banned.add(joint);
  }
  const limitations = new Set(input.limitations ?? []);
  const excludedPatterns = new Set<Pattern>();
  if (limitations.has("EMBARAZO") || limitations.has("POSTOPERATORIO")) {
    excludedPatterns.add("core_flexion");
    excludedPatterns.add("core_rotation");
  }
  const equipment =
    input.equipment ??
    input.pool.exercises.flatMap((exercise) => exercise.equipment);
  return {
    available: new Set(["peso_corporal", ...equipment]),
    maxDifficulty: gentle ? 2 : MAX_DIFFICULTY[input.level],
    banned,
    soft: banned,
    gentle,
    excludedPatterns,
    focus: new Set(input.focusMuscles ?? []),
    seed: input.variantSeed ?? 0,
    level: input.level,
  };
}

function isEligible(exercise: PoolExercise, ctx: Context): boolean {
  if (ctx.excludedPatterns.has(exercise.pattern)) return false;
  if (!exercise.equipment.every((tag) => ctx.available.has(tag))) return false;
  if (exercise.difficulty > ctx.maxDifficulty) return false;
  for (const joint of ctx.banned) {
    if ((exercise.stress[joint] ?? 0) >= 2) return false;
  }
  if (ctx.gentle) {
    for (const value of Object.values(exercise.stress)) {
      if ((value ?? 0) >= 2) return false;
    }
  }
  return true;
}

function score(
  exercise: PoolExercise,
  slot: { patterns: readonly Pattern[]; compound: boolean },
  ctx: Context,
  used: ReadonlySet<string>,
): number {
  let total = TIER_SCORE[exercise.tier] ?? 10;
  total -= slot.patterns.indexOf(exercise.pattern) * 8;
  if (slot.compound) total += exercise.mechanics === "compound" ? 10 : -10;
  else total += exercise.mechanics === "isolation" ? 5 : 0;
  if (ctx.level === "BEGINNER") {
    total += exercise.difficulty === 1 ? 8 : exercise.difficulty === 2 ? 3 : 0;
    if (exercise.unilateral) total -= 3;
  } else if (ctx.level === "ADVANCED" && exercise.difficulty === 3) {
    total += 5;
  }
  if (ctx.gentle) {
    total += exercise.difficulty === 1 ? 10 : 0;
    if (exercise.equipment.includes("maquina")) total += 5;
  }
  if (used.has(exercise.id)) total -= USED_PENALTY;
  for (const value of Object.values(exercise.stress))
    total -= (value ?? 0) * STRESS_PENALTY;
  for (const joint of ctx.soft) {
    if ((exercise.stress[joint] ?? 0) === 1)
      total -= LIMITATION_STRESS1_PENALTY;
  }
  if (ctx.focus.has(exercise.primary)) total += 6;
  total += jitter(ctx.seed, keyOf(exercise));
  return total;
}

function pickBest(
  pool: readonly PoolExercise[],
  slot: { patterns: readonly Pattern[]; compound: boolean },
  ctx: Context,
  used: ReadonlySet<string>,
  sameDay: ReadonlySet<string>,
): PoolExercise | null {
  let best: PoolExercise | null = null;
  let bestScore = -Infinity;
  for (const exercise of pool) {
    if (!slot.patterns.includes(exercise.pattern)) continue;
    if (sameDay.has(exercise.id)) continue;
    if (!isEligible(exercise, ctx)) continue;
    const value = score(exercise, slot, ctx, used);
    if (
      value > bestScore ||
      (value === bestScore && best && keyOf(exercise) < keyOf(best))
    ) {
      best = exercise;
      bestScore = value;
    }
  }
  return best;
}

// ------------------------------------------------------------------ R2 · volumen

function weeklyTarget(
  muscle: Muscle,
  input: EngineInput,
  gentle: boolean,
): number {
  const goalFactor = gentle
    ? Math.min(GOAL_VOLUME_FACTOR[input.goal], 0.5)
    : GOAL_VOLUME_FACTOR[input.goal];
  let target = Math.round(
    BASE_WEEKLY_SETS[input.level] * MUSCLE_FACTOR[muscle] * goalFactor,
  );
  if ((input.focusMuscles ?? []).includes(muscle)) target += FOCUS_BONUS_SETS;
  return clamp(target, MIN_WEEKLY_SETS, MAX_WEEKLY_SETS);
}

function setCap(input: EngineInput, exercise: PoolExercise): number {
  if (input.level === "BEGINNER") return 3;
  if (
    input.goal === "FUERZA" &&
    exercise.mechanics === "compound" &&
    exercise.tier === 1
  )
    return MAX_SETS;
  return 4;
}

// ------------------------------------------------------------------ tiempo (R6)

export function exerciseMinutes(sets: number, restSec: number): number {
  return (sets * (SET_WORK_SECONDS + restSec)) / 60;
}

export function estimateDayMinutes(
  exercises: readonly Pick<ProposalExercise, "sets" | "restSec">[],
): number {
  const total = exercises.reduce(
    (sum, item) => sum + exerciseMinutes(item.sets, item.restSec),
    WARMUP_MINUTES,
  );
  return Math.round(total);
}

// ------------------------------------------------------------------ helpers de salida

function toProposalExercise(
  exercise: PoolExercise,
  sets: number,
  goal: EngineInput["goal"],
  level: EngineInput["level"],
  gentle: boolean,
): ProposalExercise {
  // R8: la plantilla suave manda sobre el objetivo (más margen, descansos largos).
  const scheme = gentle
    ? GENTLE_SCHEME
    : repScheme(goal, exercise.mechanics, exercise.tier, level);
  return {
    exerciseId: exercise.id,
    nameEs: exercise.nameEs,
    name: exercise.name,
    pattern: exercise.pattern,
    primary: exercise.primary,
    mechanics: exercise.mechanics,
    sets,
    repsMin: scheme.repsMin,
    repsMax: scheme.repsMax,
    rir: scheme.rir,
    restSec: gentle
      ? GENTLE_REST_SECONDS
      : restSeconds(goal, exercise.mechanics, exercise.tier),
    why: PATTERN_WHY[exercise.pattern],
  };
}

/** Series semanales directas por músculo principal. */
export function computeWeeklySets(
  days: readonly ProposalDay[],
): Partial<Record<Muscle, number>> {
  const result: Partial<Record<Muscle, number>> = {};
  for (const day of days) {
    for (const item of day.exercises) {
      result[item.primary] = (result[item.primary] ?? 0) + item.sets;
    }
  }
  return result;
}

function sumSets(
  days: readonly ProposalDay[],
  patterns: readonly Pattern[],
): number {
  let total = 0;
  for (const day of days) {
    for (const item of day.exercises)
      if (patterns.includes(item.pattern)) total += item.sets;
  }
  return total;
}

/** Recalcula lo derivado (minutos por día y series por músculo) tras editar. */
function refresh(proposal: RoutineProposal): RoutineProposal {
  const days = proposal.days.map((day) => ({
    ...day,
    estimatedMinutes: estimateDayMinutes(day.exercises),
  }));
  return { ...proposal, days, weeklySets: computeWeeklySets(days) };
}

const FOCUS_SLOT: Record<Muscle, { slot: SlotId; near: readonly SlotId[] }> = {
  chest: { slot: "fly", near: ["hPush", "fly"] },
  back: { slot: "rear", near: ["hPull", "vPull"] },
  shoulders: { slot: "lateral", near: ["vPush", "lateral"] },
  biceps: { slot: "bi", near: ["bi", "vPull"] },
  triceps: { slot: "tri", near: ["tri", "hPush"] },
  quads: { slot: "quadExt", near: ["sq", "quadExt"] },
  hamstrings: { slot: "legCurl", near: ["hg", "legCurl"] },
  glutes: { slot: "glute", near: ["hg", "glute", "lunge"] },
  calves: { slot: "calf", near: ["calf", "sq"] },
  core: { slot: "core", near: ["core"] },
};

// ------------------------------------------------------------------ propuesta

export function generateProposal(input: EngineInput): RoutineProposal {
  const pool = input.pool.exercises;
  const limitations = new Set(input.limitations ?? []);
  const gentle =
    input.goal === "REHABILITACION" ||
    SAFETY_LIMITATIONS.some((limitation) => limitations.has(limitation));
  const ctx = buildContext(input, gentle);
  const assumptions: string[] = [];
  const warnings: string[] = [];

  const sessionMinutes = clamp(
    Math.round(input.sessionMinutes ?? DEFAULT_SESSION_MINUTES),
    MIN_SESSION_MINUTES,
    180,
  );
  if (input.sessionMinutes === undefined) {
    assumptions.push(
      `Contamos con ${DEFAULT_SESSION_MINUTES} minutos por sesión.`,
    );
  }
  if (input.equipment === undefined)
    assumptions.push("Contamos con un gimnasio completo.");
  if ((input.limitations ?? []).length === 0)
    assumptions.push("No indicaste molestias ni limitaciones.");

  // R1 · partición por días y nivel
  const requested = clamp(Math.round(input.daysPerWeek), 2, 6);
  const dayCap = maxDays(input.level, input.goal, gentle);
  const dayCount = Math.min(requested, dayCap);
  if (dayCount < requested) {
    warnings.push(
      gentle
        ? `Bajamos de ${requested} a ${dayCount} días: con tu situación conviene empezar con poca carga semanal.`
        : `Bajamos de ${requested} a ${dayCount} días: para tu nivel, más días no suman y retrasan la recuperación.`,
    );
  }
  const templates = templatesFor(dayCount, input.level, input.goal, gentle).map(
    (template) => ({
      label: template.label,
      slots: [...template.slots],
    }),
  );

  // Prioridad de músculos con foco: un hueco extra en los días que ya los trabajan.
  const focusMuscles = (input.focusMuscles ?? []).slice(0, 3);
  for (const muscle of focusMuscles) {
    const { slot, near } = FOCUS_SLOT[muscle];
    let added = 0;
    for (const template of templates) {
      if (added >= 2) break;
      if (
        template.slots.includes(slot) ||
        !template.slots.some((id) => near.includes(id))
      )
        continue;
      template.slots.splice(Math.min(3, template.slots.length), 0, slot);
      added += 1;
    }
  }

  const weekdays: readonly Weekday[] =
    input.weekdays && input.weekdays.length === dayCount
      ? [...input.weekdays].sort((a, b) => a - b)
      : (DEFAULT_WEEKDAYS[dayCount] ?? DEFAULT_WEEKDAYS[3] ?? [1, 3, 5]);
  if (!input.weekdays || input.weekdays.length !== dayCount) {
    assumptions.push(
      "Repartimos los días dejando descanso entre sesiones parecidas.",
    );
  }

  // R5 · selección por patrón; lo ya usado en la semana penaliza para dar variedad.
  const used = new Set<string>();
  type Draft = { label: string; weekday: Weekday; picks: PoolExercise[] };
  const drafts: Draft[] = [];
  const missing = new Set<string>();
  templates.forEach((template, index) => {
    const picks: PoolExercise[] = [];
    const sameDay = new Set<string>();
    for (const slotId of template.slots) {
      const slot = SLOTS[slotId];
      const choice = pickBest(pool, slot, ctx, used, sameDay);
      if (!choice) {
        missing.add(slot.patterns[0] ?? slotId);
        continue;
      }
      picks.push(choice);
      sameDay.add(choice.id);
      used.add(choice.id);
    }
    drafts.push({
      label: template.label,
      weekday: weekdays[index] ?? 1,
      picks,
    });
  });
  if (missing.size > 0) {
    warnings.push(
      "Con tu material no hay opciones para algunos movimientos; esos huecos quedaron sin ejercicio.",
    );
  }

  // R2 · series por ejercicio a partir del objetivo semanal de cada músculo.
  const exercisesPerMuscle = new Map<Muscle, number>();
  for (const draft of drafts) {
    for (const exercise of draft.picks) {
      exercisesPerMuscle.set(
        exercise.primary,
        (exercisesPerMuscle.get(exercise.primary) ?? 0) + 1,
      );
    }
  }
  const days: ProposalDay[] = drafts.map((draft) => ({
    weekday: draft.weekday,
    label: draft.label,
    estimatedMinutes: 0,
    exercises: draft.picks.map((exercise) => {
      const target = weeklyTarget(exercise.primary, input, gentle);
      const count = exercisesPerMuscle.get(exercise.primary) ?? 1;
      const sets = gentle
        ? MIN_SETS
        : clamp(Math.round(target / count), MIN_SETS, setCap(input, exercise));
      return toProposalExercise(
        exercise,
        sets,
        input.goal,
        input.level,
        gentle,
      );
    }),
  }));

  // R6 · presupuesto de tiempo: se quita lo último de la lista (lo menos prioritario) y luego series.
  let trimmed = 0;
  let overBudget = false;
  const minExercises = sessionMinutes < 40 ? 3 : 4;
  for (const day of days) {
    while (
      estimateDayMinutes(day.exercises) > sessionMinutes &&
      day.exercises.length > minExercises
    ) {
      day.exercises.pop();
      trimmed += 1;
    }
    while (estimateDayMinutes(day.exercises) > sessionMinutes) {
      const target = [...day.exercises]
        .reverse()
        .find((item) => item.sets > MIN_SETS);
      if (!target) break;
      target.sets -= 1;
    }
    if (estimateDayMinutes(day.exercises) > sessionMinutes) overBudget = true;
  }
  if (trimmed > 0) {
    assumptions.push(
      `Para que cada sesión quepa en ${sessionMinutes} min quitamos ${trimmed} ejercicio${trimmed === 1 ? "" : "s"} de menor prioridad.`,
    );
  }
  if (overBudget) {
    warnings.push(
      `Con ${sessionMinutes} min la sesión queda justa; si puedes, dale unos minutos más.`,
    );
  }

  // R5 · equilibrio: tirón ≥ empuje (cuida el hombro).
  for (let guard = 0; guard < 40; guard += 1) {
    const push = sumSets(days, PUSH_PATTERNS);
    const pull = sumSets(days, PULL_PATTERNS);
    if (pull >= push) break;
    const reducible = days
      .flatMap((day) => day.exercises)
      .filter(
        (item) => PUSH_PATTERNS.includes(item.pattern) && item.sets > MIN_SETS,
      )
      .sort(
        (a, b) =>
          Number(b.mechanics === "isolation") -
            Number(a.mechanics === "isolation") || b.sets - a.sets,
      );
    const cut = reducible[0];
    if (cut) {
      cut.sets -= 1;
      continue;
    }
    let grew = false;
    for (const day of days) {
      const candidate = day.exercises.find(
        (item) => PULL_PATTERNS.includes(item.pattern) && item.sets < MAX_SETS,
      );
      if (
        candidate &&
        estimateDayMinutes(day.exercises) +
          exerciseMinutes(1, candidate.restSec) <=
          sessionMinutes
      ) {
        candidate.sets += 1;
        grew = true;
        break;
      }
    }
    if (!grew) break;
  }

  if (sumSets(days, PULL_PATTERNS) < sumSets(days, PUSH_PATTERNS)) {
    warnings.push(
      "Con tu material hay poco tirón (remos o dominadas): una banda o una barra de dominadas equilibraría la rutina.",
    );
  }

  const base: RoutineProposal = {
    engineVersion: ENGINE_VERSION,
    poolVersion: input.pool.version,
    variantSeed: ctx.seed,
    name: `${GOAL_NAMES[input.goal]} · ${dayCount} días`,
    goal: input.goal,
    level: input.level,
    weeks: planWeeks(input.level, input.goal),
    progression: {
      active: PROGRESSION_GOALS.includes(input.goal),
      deloadEvery: PROGRESSION_GOALS.includes(input.goal)
        ? deloadEvery(input.level)
        : null,
      method: "double",
    },
    days,
    weeklySets: {},
    rationale: [],
    assumptions,
    warnings,
    professionalAdvice: gentle,
  };

  if (gentle) {
    warnings.push(
      "Esta propuesta es suave a propósito. Antes de empezar, consúltala con un profesional de la salud: Repi no sustituye una valoración médica.",
    );
  }
  const joined = [...limitations]
    .filter((limitation) => LIMITATION_JOINT[limitation])
    .map((limitation) => LIMITATION_NAMES_ES[limitation] ?? limitation);
  if (joined.length > 0) {
    warnings.push(
      `Evitamos los ejercicios que cargan mucho ${joined.length > 1 ? "las zonas" : "la zona"} que marcaste (${joinEs(joined)}).`,
    );
  }

  const refreshed = refresh(base);
  return {
    ...refreshed,
    rationale: buildRationale(refreshed, input, {
      gentle,
      dayCount,
      sessionMinutes,
    }),
  };
}

const LIMITATION_NAMES_ES: Partial<Record<Limitation, string>> = {
  RODILLA: "rodilla",
  HOMBRO: "hombro",
  ESPALDA_BAJA: "espalda baja",
  CUELLO: "cuello",
  MUNECA: "muñeca",
  CODO: "codo",
  CADERA: "cadera",
};

function joinEs(items: string[]): string {
  return items.length <= 1
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`;
}

// ------------------------------------------------------------------ rationale

function buildRationale(
  proposal: RoutineProposal,
  input: EngineInput,
  ctx: { gentle: boolean; dayCount: number; sessionMinutes: number },
): Rationale[] {
  const sample = proposal.days
    .flatMap((day) => day.exercises)
    .find((item) => item.mechanics === "compound");
  const scheme = sample
    ? `${sample.repsMin}-${sample.repsMax} repeticiones con ${sample.rir} en reserva`
    : "";
  const weekly = MUSCLES.filter((muscle) => proposal.weeklySets[muscle])
    .map(
      (muscle) => `${MUSCLE_NAMES_ES[muscle]} ${proposal.weeklySets[muscle]}`,
    )
    .join(", ");
  const levelText = {
    BEGINNER: "principiante",
    INTERMEDIATE: "intermedio",
    ADVANCED: "avanzado",
  }[input.level];
  const dayNames = proposal.days.map((day) => day.label).join(" · ");
  const push = sumSets(proposal.days, PUSH_PATTERNS);
  const pull = sumSets(proposal.days, PULL_PATTERNS);
  const rest = sample ? `${sample.restSec} s en los básicos` : "";
  const progression = proposal.progression.active
    ? `Cuando completes el tope de repeticiones en todas las series, sube un poco el peso. Cada ${proposal.progression.deloadEvery} semanas baja la carga una semana para recuperarte.`
    : "Sube el peso solo cuando el tope de repeticiones te salga con técnica limpia; sin prisa.";
  const text = (
    code: Rationale["code"],
    title: string,
    body: string,
    refs: string[],
  ): Rationale => ({
    code,
    title,
    text: body,
    evidence: refs.map((ref) => ({ ref, verificar: true as const })),
  });
  return [
    text(
      "R1",
      "Cómo repartimos los días",
      `${ctx.dayCount} días para nivel ${levelText}: ${dayNames}. Cada grupo se entrena al menos dos veces por semana cuando el reparto lo permite.`,
      ["Schoenfeld et al. 2016, frecuencia de entrenamiento (verificar)"],
    ),
    text(
      "R2",
      "Cuántas series por músculo",
      `Series semanales directas: ${weekly}. Es un volumen moderado para tu nivel; se amplía con las semanas.`,
      ["Schoenfeld et al. 2017, dosis-respuesta de volumen (verificar)"],
    ),
    text(
      "R3",
      "Repeticiones y esfuerzo",
      `${GOAL_NAMES[input.goal]}: ${scheme}. Dejar repeticiones en reserva cuida la técnica y la recuperación.`,
      ["ACSM 2009, posición sobre progresión (verificar)"],
    ),
    text(
      "R4",
      "Descansos",
      `Descansos de ${rest || "entre 45 y 180 s"} según el objetivo: más largos en fuerza, más cortos en resistencia.`,
      ["Schoenfeld et al. 2016, descansos largos (verificar)"],
    ),
    text(
      "R5",
      "Orden y equilibrio",
      `Primero los ejercicios grandes y después los de aislamiento. Series de tirón (${pull}) frente a empuje (${push}) para proteger los hombros.`,
      ["Kolber et al., desequilibrio muscular del hombro (verificar)"],
    ),
    text(
      "R6",
      "Tiempo disponible",
      `Cada sesión ronda ${Math.max(...proposal.days.map((day) => day.estimatedMinutes), 0)} min incluido el calentamiento, dentro de tus ${ctx.sessionMinutes} min.`,
      ["Estimación propia: series por tiempo de trabajo y descanso"],
    ),
    text("R7", "Progresión", `${proposal.weeks} semanas. ${progression}`, [
      "Progresión doble, práctica habitual de entrenamiento (verificar)",
    ]),
    text(
      "R8",
      "Seguridad",
      ctx.gentle
        ? "Armamos una versión suave: ejercicios sencillos, pocas series y mucho margen. Consulta con un profesional antes de empezar."
        : "Evitamos lo que carga las zonas que marcaste y los ejercicios demasiado técnicos para tu nivel.",
      [
        "Pautas de prescripción de ejercicio con condiciones médicas (verificar)",
      ],
    ),
  ];
}

// ------------------------------------------------------------------ edición

/** Alternativas del mismo patrón (o del mismo músculo y mecánica) para «Cambiar». */
export function alternativesFor(
  input: EngineInput,
  proposal: RoutineProposal,
  dayIndex: number,
  exerciseIndex: number,
  limit = 5,
): PoolExercise[] {
  const day = proposal.days[dayIndex];
  const current = day?.exercises[exerciseIndex];
  if (!day || !current) return [];
  const limitations = new Set(input.limitations ?? []);
  const gentle =
    proposal.professionalAdvice ||
    input.goal === "REHABILITACION" ||
    SAFETY_LIMITATIONS.some((l) => limitations.has(l));
  const ctx = { ...buildContext({ ...input, variantSeed: 0 }, gentle) };
  const inDay = new Set(day.exercises.map((item) => item.exerciseId));
  const inRoutine = new Set(
    proposal.days.flatMap((d) => d.exercises.map((item) => item.exerciseId)),
  );
  const slot = {
    patterns: [current.pattern] as readonly Pattern[],
    compound: current.mechanics === "compound",
  };
  const eligible = input.pool.exercises.filter(
    (exercise) => !inDay.has(exercise.id) && isEligible(exercise, ctx),
  );
  const same = eligible.filter(
    (exercise) => exercise.pattern === current.pattern,
  );
  const near = eligible.filter(
    (exercise) =>
      exercise.pattern !== current.pattern &&
      exercise.primary === current.primary &&
      exercise.mechanics === current.mechanics,
  );
  const rank = (list: PoolExercise[]) =>
    [...list].sort(
      (a, b) =>
        score(b, slot, ctx, inRoutine) - score(a, slot, ctx, inRoutine) ||
        (keyOf(a) < keyOf(b) ? -1 : 1),
    );
  return [...rank(same), ...rank(near)].slice(0, limit);
}

export function swapExercise(
  proposal: RoutineProposal,
  dayIndex: number,
  exerciseIndex: number,
  replacement: PoolExercise,
): RoutineProposal {
  const days = proposal.days.map((day, d) =>
    d !== dayIndex
      ? day
      : {
          ...day,
          exercises: day.exercises.map((item, e) =>
            e === exerciseIndex
              ? toProposalExercise(
                  replacement,
                  item.sets,
                  proposal.goal,
                  proposal.level,
                  proposal.professionalAdvice,
                )
              : item,
          ),
        },
  );
  return refresh({ ...proposal, days });
}

export function setExerciseSets(
  proposal: RoutineProposal,
  dayIndex: number,
  exerciseIndex: number,
  sets: number,
): RoutineProposal {
  const next = clamp(Math.round(sets), 1, 8);
  const days = proposal.days.map((day, d) =>
    d !== dayIndex
      ? day
      : {
          ...day,
          exercises: day.exercises.map((item, e) =>
            e === exerciseIndex ? { ...item, sets: next } : item,
          ),
        },
  );
  return refresh({ ...proposal, days });
}

export function removeExercise(
  proposal: RoutineProposal,
  dayIndex: number,
  exerciseIndex: number,
): RoutineProposal {
  const days = proposal.days.map((day, d) =>
    d !== dayIndex
      ? day
      : {
          ...day,
          exercises: day.exercises.filter((_, e) => e !== exerciseIndex),
        },
  );
  return refresh({ ...proposal, days });
}
