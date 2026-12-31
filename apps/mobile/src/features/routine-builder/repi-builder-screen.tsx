import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useMemo, useReducer, useState } from "react";
import { Alert, Modal, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import {
  REPI_DAYS_OPTIONS,
  REPI_GOAL_OPTIONS,
  REPI_LEVEL_OPTIONS,
  REPI_LIMIT_OPTIONS,
  REPI_MINUTES_OPTIONS,
  REPI_PLACE_OPTIONS,
  REPI_QUESTION_TITLES,
  WEEKDAY_NAMES,
  answersFromProfile,
  createRepiSession,
  isPoolEmpty,
  isRepiReady,
  proposalToDraft,
  repiInput,
  repiSessionReducer,
  type RepiAnswers,
  type RepiOption,
  type RepiQuestionId,
  type RepiSession,
} from "@gymsheet/hooks";
import {
  alternativesFor,
  type EnginePool,
  type Limitation,
  type PoolExercise,
  type ProposalExercise,
} from "@gymsheet/routine-engine";
import { onboardingService } from "@/api/services";
import { ScreenHeader, ScrollScreen } from "@/components/layout";
import { PressableScale } from "@/components/motion";
import { BackLink } from "@/components/nav";
import { Button } from "@/components/ui";
import { ChoiceChip } from "@/components/wizard/choice-chip";
import { MOBILE_WIZARD_STEPS, wizardStepPath } from "@/lib/wizard-routes";
import { useRoutineDraftStore } from "@/state/routine-draft-store";
import {
  colors,
  fontSizes,
  iconSizes,
  minTouchTarget,
  radii,
  semibold,
  spacing,
} from "@/theme";
import { SaveToProfile } from "./save-to-profile";
import { useEnginePool } from "./use-engine-pool";

const REVIEW_STEP = MOBILE_WIZARD_STEPS.findIndex(
  (step) => step.id === "revision",
);
const DAYS_STEP = MOBILE_WIZARD_STEPS.findIndex((step) => step.id === "dias");

function restLabel(seconds: number): string {
  return seconds >= 120 && seconds % 60 === 0
    ? `${seconds / 60} min`
    : `${seconds} s`;
}

// ---------------------------------------------------------------- preguntas

function SingleChoice<T extends string | number>({
  options,
  onPick,
  prefix,
}: {
  options: RepiOption<T>[];
  onPick: (value: T) => void;
  prefix: string;
}) {
  return (
    <View style={{ gap: spacing.sm }}>
      {options.map((option) => (
        <PressableScale
          accessibilityLabel={
            option.hint ? `${option.label}. ${option.hint}` : option.label
          }
          haptic="selection"
          key={String(option.value)}
          onPress={() => onPick(option.value)}
          style={{
            minHeight: spacing['2xl'] + spacing.sm,
            justifyContent: "center",
            gap: 2,
            borderRadius: radii.lg,
            borderCurve: "continuous",
            backgroundColor: colors.surfaceLow,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.smd,
          }}
          testID={`${prefix}-${option.value}`}
        >
          <Text
            style={{
              color: colors.text,
              fontSize: fontSizes.md,
              fontWeight: semibold,
            }}
          >
            {option.label}
          </Text>
          {option.hint ? (
            <Text
              style={{ color: colors.textMuted, fontSize: fontSizes.footnote }}
            >
              {option.hint}
            </Text>
          ) : null}
        </PressableScale>
      ))}
    </View>
  );
}

function CompactChoice<T extends string | number>({
  options,
  onPick,
  prefix,
}: {
  options: RepiOption<T>[];
  onPick: (value: T) => void;
  prefix: string;
}) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
      {options.map((option) => (
        <ChoiceChip
          key={String(option.value)}
          label={option.label}
          minWidth={88}
          onSelect={() => onPick(option.value)}
          selected={false}
          testID={`${prefix}-${option.value}`}
        />
      ))}
    </View>
  );
}

function LimitsQuestion({ onDone }: { onDone: (value: Limitation[]) => void }) {
  const [picked, setPicked] = useState<Limitation[]>([]);
  return (
    <View style={{ gap: spacing.md }}>
      <Text style={{ color: colors.textMuted, fontSize: fontSizes.footnote }}>
        Solo se usa para esta propuesta. No se guarda en tu perfil.
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        {REPI_LIMIT_OPTIONS.map((option) => (
          <ChoiceChip
            key={option.value}
            label={option.label}
            onSelect={() =>
              setPicked((current) =>
                current.includes(option.value)
                  ? current.filter((v) => v !== option.value)
                  : [...current, option.value],
              )
            }
            selected={picked.includes(option.value)}
            testID={`limits-${option.value}`}
          />
        ))}
      </View>
      <Button
        label={picked.length === 0 ? "No tengo ninguna" : "Continuar"}
        onPress={() => onDone(picked)}
        testID="limits-done"
      />
    </View>
  );
}

function Question({
  id,
  session,
  dispatch,
}: {
  id: RepiQuestionId;
  session: RepiSession;
  dispatch: (a: Parameters<typeof repiSessionReducer>[1]) => void;
}) {
  const answer = (value: never) => dispatch({ type: "answer", id, value });
  const position = session.step + 1;
  return (
    <ScrollScreen>
      {session.step > 0 ? (
        <Button
          label="Anterior"
          onPress={() => dispatch({ type: "back" })}
          testID="repi-back"
          variant="ghost"
        />
      ) : (
        <BackLink fallbackHref="/routines/new" />
      )}
      <ScreenHeader
        detail
        subtitle={`Pregunta ${position} de ${session.questions.length}`}
        title={REPI_QUESTION_TITLES[id]}
      />
      {id === "goal" ? (
        <SingleChoice
          onPick={(v) => answer(v as never)}
          options={REPI_GOAL_OPTIONS}
          prefix="goal"
        />
      ) : null}
      {id === "level" ? (
        <SingleChoice
          onPick={(v) => answer(v as never)}
          options={REPI_LEVEL_OPTIONS}
          prefix="level"
        />
      ) : null}
      {id === "place" ? (
        <SingleChoice
          onPick={(v) => answer(v as never)}
          options={REPI_PLACE_OPTIONS}
          prefix="place"
        />
      ) : null}
      {id === "days" ? (
        <CompactChoice
          onPick={(v) => answer(v as never)}
          options={REPI_DAYS_OPTIONS}
          prefix="days"
        />
      ) : null}
      {id === "minutes" ? (
        <CompactChoice
          onPick={(v) => answer(v as never)}
          options={REPI_MINUTES_OPTIONS}
          prefix="minutes"
        />
      ) : null}
      {id === "limits" ? (
        <LimitsQuestion onDone={(v) => answer(v as never)} />
      ) : null}
      <Button
        label="Saltar"
        onPress={() => dispatch({ type: "skip" })}
        testID="repi-skip"
        variant="ghost"
      />
    </ScrollScreen>
  );
}

// ---------------------------------------------------------------- propuesta

function IconButton({
  icon,
  label,
  onPress,
  disabled,
  testID,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <PressableScale
      accessibilityLabel={label}
      disabled={disabled}
      haptic="selection"
      hitSlop={4}
      onPress={onPress}
      style={{
        width: minTouchTarget,
        height: minTouchTarget,
        alignItems: "center",
        justifyContent: "center",
        opacity: disabled ? 0.35 : 1,
      }}
      testID={testID}
    >
      <Ionicons color={colors.textSecondary} name={icon} size={iconSizes.sm} />
    </PressableScale>
  );
}

function ExerciseRow({
  item,
  day,
  index,
  dispatch,
  onSwap,
}: {
  item: ProposalExercise;
  day: number;
  index: number;
  dispatch: (a: Parameters<typeof repiSessionReducer>[1]) => void;
  onSwap: () => void;
}) {
  return (
    <View
      style={{ gap: spacing.xs, paddingVertical: spacing.smd }}
      testID={`exercise-${day}-${index}`}
    >
      <Text
        numberOfLines={2}
        style={{
          color: colors.text,
          fontSize: fontSizes.callout,
          fontWeight: semibold,
        }}
      >
        {item.nameEs}
      </Text>
      <Text style={{ color: colors.textMuted, fontSize: fontSizes.footnote }}>
        {`${item.repsMin}-${item.repsMax} repeticiones · RIR ${item.rir} · descanso ${restLabel(item.restSec)}`}
      </Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <IconButton
            disabled={item.sets <= 1}
            icon="remove"
            label={`Una serie menos de ${item.nameEs}`}
            onPress={() => dispatch({ type: "sets", day, index, delta: -1 })}
          />
          <Text
            accessibilityLiveRegion="polite"
            style={{
              minWidth: 72,
              textAlign: "center",
              color: colors.text,
              fontSize: fontSizes.sm,
              fontWeight: semibold,
            }}
          >
            {`${item.sets} ${item.sets === 1 ? "serie" : "series"}`}
          </Text>
          <IconButton
            disabled={item.sets >= 8}
            icon="add"
            label={`Una serie más de ${item.nameEs}`}
            onPress={() => dispatch({ type: "sets", day, index, delta: 1 })}
          />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <PressableScale
            accessibilityLabel={`Cambiar ${item.nameEs}`}
            haptic="selection"
            onPress={onSwap}
            style={{
              minHeight: minTouchTarget,
              justifyContent: "center",
              paddingHorizontal: spacing.smd,
            }}
            testID={`swap-${day}-${index}`}
          >
            <Text
              style={{
                color: colors.textSecondary,
                fontSize: fontSizes.sm,
                fontWeight: semibold,
              }}
            >
              Cambiar
            </Text>
          </PressableScale>
          <IconButton
            icon="trash-outline"
            label={`Quitar ${item.nameEs}`}
            onPress={() => dispatch({ type: "remove", day, index })}
            testID={`remove-${day}-${index}`}
          />
        </View>
      </View>
    </View>
  );
}

function SwapSheet({
  options,
  onPick,
  onClose,
}: {
  options: PoolExercise[];
  onPick: (exercise: PoolExercise) => void;
  onClose: () => void;
}) {
  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle="pageSheet"
      visible
    >
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          padding: spacing.lg,
          gap: spacing.md,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text
            accessibilityRole="header"
            style={{
              color: colors.text,
              fontSize: fontSizes.lg,
              fontWeight: semibold,
            }}
          >
            Cambiar por
          </Text>
          <Button label="Cerrar" onPress={onClose} variant="ghost" />
        </View>
        {options.length === 0 ? (
          <Text style={{ color: colors.textMuted, fontSize: fontSizes.sm }}>
            No hay otra opción con tu material y tus molestias.
          </Text>
        ) : (
          options.map((option) => (
            <PressableScale
              accessibilityLabel={`Usar ${option.nameEs}`}
              haptic="selection"
              key={option.id}
              onPress={() => onPick(option)}
              style={{
                minHeight: spacing['2xl'] + spacing.sm,
                justifyContent: "center",
                borderRadius: radii.lg,
                borderCurve: "continuous",
                backgroundColor: colors.surfaceLow,
                paddingHorizontal: spacing.md,
              }}
            >
              <Text
                style={{
                  color: colors.text,
                  fontSize: fontSizes.md,
                  fontWeight: semibold,
                }}
              >
                {option.nameEs}
              </Text>
            </PressableScale>
          ))
        )}
      </View>
    </Modal>
  );
}

function Proposal({
  session,
  dispatch,
  pool,
}: {
  session: RepiSession;
  dispatch: (a: Parameters<typeof repiSessionReducer>[1]) => void;
  pool: EnginePool;
}) {
  const proposal = session.proposal;
  const [why, setWhy] = useState<string | null>(null);
  const [swap, setSwap] = useState<{ day: number; index: number } | null>(null);
  const hasUndo = session.undo !== null;
  useEffect(() => {
    if (!hasUndo) return;
    const timer = setTimeout(() => dispatch({ type: "clearUndo" }), 6000);
    return () => clearTimeout(timer);
  }, [hasUndo, session.undo, dispatch]);
  const alternatives = useMemo(
    () =>
      proposal && swap
        ? alternativesFor(
            repiInput(session, pool),
            proposal,
            swap.day,
            swap.index,
            5,
          )
        : [],
    [proposal, swap, session, pool],
  );
  if (!proposal) return null;
  const accept = () => {
    useRoutineDraftStore
      .getState()
      .dispatch({
        type: "hidratar",
        draft: proposalToDraft(proposal),
        paso: REVIEW_STEP,
      });
    router.push(wizardStepPath(REVIEW_STEP));
  };
  const discard = () =>
    Alert.alert("Descartar la propuesta", "¿Cómo quieres seguir?", [
      {
        text: "Usar esta como base",
        onPress: () => {
          useRoutineDraftStore
            .getState()
            .dispatch({
              type: "hidratar",
              draft: proposalToDraft(proposal),
              paso: DAYS_STEP,
            });
          router.push(wizardStepPath(DAYS_STEP));
        },
      },
      {
        text: "Empezar en blanco",
        onPress: () => {
          useRoutineDraftStore.getState().dispatch({ type: "reiniciar" });
          router.replace("/routines/new/manual");
        },
      },
      { text: "Cancelar", style: "cancel" },
    ]);
  const minutes = Math.max(...proposal.days.map((day) => day.estimatedMinutes));
  const removedName = session.undo ? findRemoved(session.undo, proposal) : null;
  const selected = proposal.rationale.find((entry) => entry.code === why);
  return (
    <ScrollScreen
      overlay={
        <View style={{ gap: spacing.sm }}>
          {removedName ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                borderRadius: radii.lg,
                backgroundColor: colors.surfaceHighest,
                paddingLeft: spacing.md,
              }}
            >
              <Text
                numberOfLines={1}
                style={{ flex: 1, color: colors.text, fontSize: fontSizes.sm }}
              >
                {`Quitaste ${removedName}`}
              </Text>
              <Button
                label="Deshacer"
                onPress={() => dispatch({ type: "undo" })}
                testID="undo-remove"
                variant="ghost"
              />
            </View>
          ) : null}
          <View
            style={{
              gap: spacing.sm,
              borderRadius: radii.lg,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surface,
              padding: spacing.sm,
            }}
          >
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <Button
                label="Otra opción"
                onPress={() => dispatch({ type: "another", pool })}
                style={{ paddingHorizontal: spacing.lg }}
                testID="repi-another"
                variant="secondary"
              />
              <Button
                label="Aceptar rutina"
                onPress={accept}
                style={{ flex: 1 }}
                testID="repi-accept"
              />
            </View>
          </View>
        </View>
      }
    >
      <BackLink />
      <ScreenHeader
        detail
        subtitle={`${proposal.days.length} días · ${proposal.weeks} semanas · unos ${minutes} min por sesión`}
        title={proposal.name}
      />
      {proposal.warnings.map((warning) => (
        <View
          accessibilityRole="alert"
          key={warning}
          style={{
            borderRadius: radii.lg,
            backgroundColor: colors.surfaceLow,
            padding: spacing.md,
          }}
        >
          <Text style={{ color: colors.textSecondary, fontSize: fontSizes.sm }}>
            {warning}
          </Text>
        </View>
      ))}
      <View style={{ gap: spacing.sm }}>
        <Text
          style={{
            color: colors.textMuted,
            fontSize: fontSizes.footnote,
            fontWeight: semibold,
          }}
        >
          Por qué la armé así
        </Text>
        <View
          style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}
        >
          {proposal.rationale.map((entry) => (
            <ChoiceChip
              key={entry.code}
              label={entry.title}
              onSelect={() =>
                setWhy((current) =>
                  current === entry.code ? null : entry.code,
                )
              }
              selected={why === entry.code}
              testID={`why-${entry.code}`}
            />
          ))}
        </View>
        {selected ? (
          <View
            style={{
              borderRadius: radii.lg,
              backgroundColor: colors.surfaceLow,
              padding: spacing.md,
            }}
          >
            <Text
              style={{
                color: colors.textSecondary,
                fontSize: fontSizes.sm,
                lineHeight: 21,
              }}
            >
              {selected.text}
            </Text>
          </View>
        ) : null}
      </View>
      {proposal.days.map((day, dayIndex) => (
        <View key={`${day.weekday}-${day.label}`} style={{ gap: spacing.xs }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "baseline",
              justifyContent: "space-between",
            }}
          >
            <Text
              accessibilityRole="header"
              style={{
                color: colors.text,
                fontSize: fontSizes.subhead,
                fontWeight: semibold,
              }}
            >
              {`${WEEKDAY_NAMES[day.weekday]} · ${day.label}`}
            </Text>
            <Text
              style={{ color: colors.textMuted, fontSize: fontSizes.footnote }}
            >{`${day.estimatedMinutes} min`}</Text>
          </View>
          <View
            style={{
              borderRadius: radii.xl,
              backgroundColor: colors.surfaceLow,
              paddingHorizontal: spacing.md,
            }}
          >
            {day.exercises.map((item, index) => (
              <View
                key={`${item.exerciseId}-${index}`}
                style={
                  index > 0
                    ? { borderTopWidth: 1, borderTopColor: colors.border }
                    : undefined
                }
              >
                <ExerciseRow
                  day={dayIndex}
                  dispatch={dispatch}
                  index={index}
                  item={item}
                  onSwap={() => setSwap({ day: dayIndex, index })}
                />
              </View>
            ))}
            {day.exercises.length === 0 ? (
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: fontSizes.sm,
                  paddingVertical: spacing.md,
                }}
              >
                Este día quedó sin ejercicios. Usa «Otra opción» o quítalo al
                revisar.
              </Text>
            ) : null}
          </View>
        </View>
      ))}
      <SaveToProfile answers={session.answers} />
      <Button
        label="Descartar y armarla yo"
        onPress={discard}
        testID="repi-discard"
        variant="ghost"
      />
      <View style={{ height: spacing['2xl'] * 2 }} />
      {swap ? (
        <SwapSheet
          onClose={() => setSwap(null)}
          onPick={(exercise) => {
            dispatch({
              type: "swap",
              day: swap.day,
              index: swap.index,
              exercise,
            });
            setSwap(null);
          }}
          options={alternatives}
        />
      ) : null}
    </ScrollScreen>
  );
}

function findRemoved(
  before: NonNullable<RepiSession["proposal"]>,
  after: NonNullable<RepiSession["proposal"]>,
): string | null {
  for (let d = 0; d < before.days.length; d += 1) {
    const prev = before.days[d]?.exercises ?? [];
    const next = after.days[d]?.exercises ?? [];
    if (prev.length !== next.length) {
      const gone = prev.find(
        (item, i) => next[i]?.exerciseId !== item.exerciseId,
      );
      return gone?.nameEs ?? null;
    }
  }
  return null;
}

// ---------------------------------------------------------------- pantalla

function Thinking() {
  return (
    <ScrollScreen center>
      <Text
        accessibilityLiveRegion="polite"
        style={{
          color: colors.textMuted,
          fontSize: fontSizes.sm,
          textAlign: "center",
        }}
      >
        Repi está pensando tu rutina…
      </Text>
    </ScrollScreen>
  );
}

function Flow({
  known,
  pool,
  poolFailed,
  retry,
}: {
  known: RepiAnswers;
  pool: EnginePool | undefined;
  poolFailed: boolean;
  retry: () => void;
}) {
  const [session, dispatch] = useReducer(
    repiSessionReducer,
    known,
    createRepiSession,
  );
  const ready = isRepiReady(session);
  useEffect(() => {
    if (ready && pool && !isPoolEmpty(pool) && !session.proposal)
      dispatch({ type: "build", pool });
  }, [ready, pool, session.proposal]);

  const empty = isPoolEmpty(pool);
  if (ready && (poolFailed || empty)) {
    return (
      <ScrollScreen center>
        <BackLink />
        <ScreenHeader
          detail
          subtitle={
            empty
              ? "Todavía no tenemos ejercicios listos para armar tu rutina. Inténtalo de nuevo en un rato o ármala tú."
              : "No pudimos cargar los ejercicios. Revisa tu conexión."
          }
          title={empty ? "Aún no podemos armarla" : "Algo falló"}
        />
        <Button label="Reintentar" onPress={retry} />
        <Button
          label="La armo yo"
          onPress={() => router.replace("/routines/new/manual")}
          variant="ghost"
        />
      </ScrollScreen>
    );
  }
  const current = session.questions[session.step];
  if (!ready && current)
    return <Question dispatch={dispatch} id={current} session={session} />;
  if (session.proposal && pool && !empty)
    return <Proposal dispatch={dispatch} pool={pool} session={session} />;
  return <Thinking />;
}

/** «Repi te la arma»: preguntas de un toque (solo lo que el perfil no sabe) y propuesta editable. */
export function RepiBuilderScreen() {
  const pool = useEnginePool();
  const profile = useQuery({
    queryKey: ["onboarding"],
    queryFn: onboardingService.get,
    staleTime: 5 * 60 * 1000,
  });
  // El perfil responde parte de las preguntas: se espera a que llegue (o falle) y entonces arranca el flujo.
  if (profile.isPending) return <Thinking />;
  return (
    <Flow
      known={profile.data ? answersFromProfile(profile.data) : {}}
      pool={pool.data}
      poolFailed={pool.isError}
      retry={() => void pool.refetch()}
    />
  );
}
