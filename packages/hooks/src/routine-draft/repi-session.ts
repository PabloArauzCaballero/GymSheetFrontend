import {
  generateProposal,
  removeExercise,
  setExerciseSets,
  swapExercise,
  type EnginePool,
  type PoolExercise,
  type RoutineProposal,
} from "@gymsheet/routine-engine";
import {
  answersToInput,
  pendingQuestions,
  type RepiAnswers,
  type RepiQuestionId,
} from "./repi-builder";

/**
 * Estado de «Repi te la arma»: las preguntas que faltan, las respuestas y la
 * propuesta que se va editando. Lo comparten móvil y web (sin React, ver ADR-008).
 */
export type RepiSession = {
  answers: RepiAnswers;
  questions: RepiQuestionId[];
  /** Pregunta actual; igual a `questions.length` cuando ya toca mostrar la propuesta. */
  step: number;
  seed: number;
  proposal: RoutineProposal | null;
  /** Propuesta anterior a la última eliminación: alimenta «Deshacer». Cualquier otra edición la invalida. */
  undo: RoutineProposal | null;
};

export type RepiSessionAction =
  | {
      type: "answer";
      id: RepiQuestionId;
      value: RepiAnswers[keyof RepiAnswers];
    }
  | { type: "reset"; known: RepiAnswers }
  | { type: "skip" }
  | { type: "back" }
  | { type: "build"; pool: EnginePool }
  | { type: "another"; pool: EnginePool }
  | { type: "swap"; day: number; index: number; exercise: PoolExercise }
  | { type: "sets"; day: number; index: number; delta: 1 | -1 }
  | { type: "remove"; day: number; index: number }
  | { type: "undo" }
  | { type: "clearUndo" };

export function createRepiSession(known: RepiAnswers): RepiSession {
  return {
    answers: known,
    questions: pendingQuestions(known),
    step: 0,
    seed: 0,
    proposal: null,
    undo: null,
  };
}

/** ¿Ya se respondieron o saltaron todas las preguntas? */
export function isRepiReady(session: RepiSession): boolean {
  return session.step >= session.questions.length;
}

/** ¿El pool llegó sin ejercicios? (catálogo aún sin rasgos): no hay con qué armar nada. */
export function isPoolEmpty(
  pool: { exercises: readonly unknown[] } | undefined,
): boolean {
  return !!pool && pool.exercises.length === 0;
}

export function repiInput(session: RepiSession, pool: EnginePool) {
  return answersToInput(session.answers, pool, session.seed);
}

export function repiSessionReducer(
  session: RepiSession,
  action: RepiSessionAction,
): RepiSession {
  switch (action.type) {
    case "reset":
      return createRepiSession(action.known);
    case "answer":
      return {
        ...session,
        answers: { ...session.answers, [action.id]: action.value },
        step: Math.min(session.step + 1, session.questions.length),
        proposal: null,
      };
    case "skip":
      return {
        ...session,
        step: Math.min(session.step + 1, session.questions.length),
        proposal: null,
      };
    case "back":
      return {
        ...session,
        step: Math.max(session.step - 1, 0),
        proposal: null,
        undo: null,
      };
    case "build":
      return {
        ...session,
        proposal: generateProposal(
          answersToInput(session.answers, action.pool, session.seed),
        ),
        undo: null,
      };
    case "another": {
      const seed = session.seed + 1;
      return {
        ...session,
        seed,
        proposal: generateProposal(
          answersToInput(session.answers, action.pool, seed),
        ),
        undo: null,
      };
    }
    case "swap":
      return session.proposal
        ? {
            ...session,
            proposal: swapExercise(
              session.proposal,
              action.day,
              action.index,
              action.exercise,
            ),
            undo: null,
          }
        : session;
    case "sets": {
      const current =
        session.proposal?.days[action.day]?.exercises[action.index];
      return session.proposal && current
        ? {
            ...session,
            proposal: setExerciseSets(
              session.proposal,
              action.day,
              action.index,
              current.sets + action.delta,
            ),
            undo: null,
          }
        : session;
    }
    case "remove":
      return session.proposal
        ? {
            ...session,
            undo: session.proposal,
            proposal: removeExercise(
              session.proposal,
              action.day,
              action.index,
            ),
          }
        : session;
    case "undo":
      return session.undo
        ? { ...session, proposal: session.undo, undo: null }
        : session;
    case "clearUndo":
      return session.undo ? { ...session, undo: null } : session;
    default:
      return session;
  }
}
