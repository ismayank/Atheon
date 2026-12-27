import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import { PixelIcon } from '@/components/pixel-icon';
import {
  JourneyButton,
  ScreenCard,
  ScreenChip,
  ScreenSub,
  ScreenTitle,
  ScreenTopRow,
} from '@/components/journey-ui';
import { JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import { MuscleGroup } from '@/data/mock-data';
import { useLiveAudio } from '@/hooks/use-live-audio';
import { sarvamAi } from '@/services/sarvam-ai';

function fmtTimer(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function PushDayScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const {
    exercises,
    addExercise,
    addSet,
    toggleSetDone,
    removeSet,
    todayVolumeKg,
    workoutDone,
    finishWorkout,
    appLanguage,
  } = useJourney();
  const { isRecording, durationSec, error: micError, peakLevel, startRecording, stopRecording } = useLiveAudio(12);

  const [dictateStatus, setDictateStatus] = useState<string | null>(null);
  const [dictatedSets, setDictatedSets] = useState<
    { exercise: string; reps: string; weightKg: string }[]
  >([]);

  const handleDictateSet = async () => {
    if (isRecording) {
      setDictateStatus('Parsing via Sarvam Dictate...');
      const uri = await stopRecording();
      if (!uri) {
        setDictateStatus('No audio captured. Check microphone access and try again.');
        return;
      }
      const res = await sarvamAi.dictateWorkout(uri, appLanguage);
      if (res.error) {
        setDictateStatus(res.error);
        return;
      }
      if (res.sets.length === 0) {
        setDictateStatus(
          res.text ? `Heard: "${res.text}" (no sets detected)` : 'No speech detected.',
        );
        return;
      }
      setDictatedSets(
        res.sets.map((s) => ({
          exercise: s.exercise,
          reps: String(s.reps),
          weightKg: s.weightKg === null ? '0' : String(s.weightKg),
        })),
      );
      setDictateStatus(`Parsed ${res.sets.length} set(s) · edit then save`);
    } else {
      const ok = await startRecording();
      if (ok) setDictateStatus('Listening... e.g. "Bench press 60 kg 8 reps"');
      else setDictateStatus('Could not start microphone.');
    }
  };

  const handleSaveDictatedSets = () => {
    for (const s of dictatedSets) {
      const weight = Number(s.weightKg) || 0;
      const reps = Math.max(1, Math.round(Number(s.reps) || 1));
      const match = exercises.find(
        (ex) => ex.name.toLowerCase().includes(s.exercise.toLowerCase()) ||
          s.exercise.toLowerCase().includes(ex.name.toLowerCase()),
      );
      if (match) {
        addSet(match.id, weight, reps);
      } else {
        addExercise(s.exercise, 'Chest', { weightKg: weight, reps });
      }
    }
    setDictatedSets([]);
    setDictateStatus('Saved to workout!');
  };

  const [elapsedSec, setElapsedSec] = useState(0);
  const [restSec, setRestSec] = useState(90);
  const [restRunning, setRestRunning] = useState(false);

  const [addingEx, setAddingEx] = useState(false);
  const [newExName, setNewExName] = useState('');
  const [newExMuscle, setNewExMuscle] = useState<MuscleGroup>('Chest');

  useEffect(() => {
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!restRunning || restSec <= 0) return;
    const id = setInterval(() => {
      setRestSec((s) => {
        if (s <= 1) {
          setRestRunning(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [restRunning, restSec]);

  const handleCreateExercise = () => {
    if (!newExName.trim()) return;
    addExercise(newExName, newExMuscle);
    setNewExName('');
    setAddingEx(false);
  };

  return (
    <JourneyShell stepNumber="05">
      <ScreenTopRow
        left={`LIVE · ${fmtTimer(elapsedSec)}`}
        right={`${todayVolumeKg.toLocaleString('en-IN')} KG`}
        icon={<PixelIcon name="workout" size={13} color={palette.metrics.workout} />}
      />
      <ScreenTitle>Push Day</ScreenTitle>
      <ScreenSub>Tap any set to mark done. Long-press to remove. Everything feeds Weekly Analytics live.</ScreenSub>

      {/* Item 4: Sarvam Dictate — Speak Workout Sets */}
      <ScreenCard style={styles.exCard}>
        <View style={styles.exHead}>
          <Text style={[styles.exTitle, { color: palette.textPrimary }]}>Dictate Workout Set</Text>
          <ScreenChip
            label={isRecording ? `Stop (${durationSec}s)` : 'Speak Set'}
            active={isRecording}
            onPress={handleDictateSet}
          />
        </View>
        {micError ? <Text style={[styles.exMuscle, { color: palette.textPrimary }]}>{micError}</Text> : null}
        {dictateStatus ? (
          <Text style={[styles.exMuscle, { color: palette.textSecondary }]}>
            {dictateStatus}
            {isRecording ? ` · Peak: ${peakLevel}%` : ''}
          </Text>
        ) : null}
        {dictatedSets.map((s, idx) => (
          <View key={idx} style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
            <TextInput
              style={[styles.input, { flex: 2, backgroundColor: palette.cardSoft, borderColor: palette.border, color: palette.textPrimary }]}
              value={s.exercise}
              onChangeText={(v) =>
                setDictatedSets((prev) =>
                  prev.map((row, i) => (i === idx ? { ...row, exercise: v } : row)),
                )
              }
              placeholder="Exercise"
              placeholderTextColor={palette.textSecondary}
            />
            <TextInput
              style={[styles.input, { flex: 1, backgroundColor: palette.cardSoft, borderColor: palette.border, color: palette.textPrimary }]}
              value={s.weightKg}
              keyboardType="numeric"
              onChangeText={(v) =>
                setDictatedSets((prev) =>
                  prev.map((row, i) => (i === idx ? { ...row, weightKg: v } : row)),
                )
              }
              placeholder="kg"
              placeholderTextColor={palette.textSecondary}
            />
            <TextInput
              style={[styles.input, { flex: 1, backgroundColor: palette.cardSoft, borderColor: palette.border, color: palette.textPrimary }]}
              value={s.reps}
              keyboardType="numeric"
              onChangeText={(v) =>
                setDictatedSets((prev) =>
                  prev.map((row, i) => (i === idx ? { ...row, reps: v } : row)),
                )
              }
              placeholder="reps"
              placeholderTextColor={palette.textSecondary}
            />
          </View>
        ))}
        {dictatedSets.length > 0 ? (
          <JourneyButton label="Save Dictated Sets" onPress={handleSaveDictatedSets} />
        ) : null}
      </ScreenCard>

      {exercises.map((ex) => {
        const doneCount = ex.sets.filter((s) => s.done).length;
        return (
          <ScreenCard key={ex.id} style={styles.exCard}>
            <View style={styles.exHead}>
              <View>
                <Text style={[styles.exTitle, { color: palette.textPrimary }]}>{ex.name}</Text>
                <Text style={[styles.exMuscle, { color: palette.textSecondary }]}>{ex.muscle.toUpperCase()}</Text>
              </View>
              <Text style={[styles.exDone, { color: palette.textPrimary }]}>
                {doneCount} / {ex.sets.length}
              </Text>
            </View>
            <View style={styles.sets}>
              {ex.sets.map((s) => (
                <Pressable
                  key={s.id}
                  onPress={() => toggleSetDone(ex.id, s.id)}
                  onLongPress={() => removeSet(ex.id, s.id)}
                  style={[
                    styles.setPill,
                    { backgroundColor: palette.cardSoft, borderColor: palette.border },
                    s.done && { borderColor: palette.metrics.completed, backgroundColor: palette.grassSoft },
                  ]}>
                  <Text
                    style={[
                      styles.setText,
                      { color: s.done ? palette.textPrimary : palette.textSecondary },
                    ]}>
                    {s.weightKg} kg × {s.reps}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                onPress={() => {
                  const last = ex.sets[ex.sets.length - 1];
                  addSet(ex.id, last ? last.weightKg : 20, last ? last.reps : 10);
                }}
                style={[styles.setAdd, { borderColor: palette.borderStrong }]}>
                <Text style={[styles.setAddText, { color: palette.textSecondary }]}>+ set</Text>
              </Pressable>
            </View>
          </ScreenCard>
        );
      })}

      {addingEx ? (
        <ScreenCard style={styles.addCard}>
          <TextInput
            style={[styles.input, { backgroundColor: palette.cardSoft, borderColor: palette.border, color: palette.textPrimary }]}
            value={newExName}
            onChangeText={setNewExName}
            placeholder="Exercise name (e.g. Cable Fly)"
            placeholderTextColor={palette.textSecondary}
          />
          <View style={styles.chips}>
            {(['Chest', 'Shoulders', 'Arms', 'Back', 'Legs'] as MuscleGroup[]).map((m) => (
              <ScreenChip
                key={m}
                label={m}
                active={newExMuscle === m}
                onPress={() => setNewExMuscle(m)}
              />
            ))}
          </View>
          <View style={styles.addActions}>
            <Pressable
              onPress={() => setAddingEx(false)}
              style={[styles.cancelBtn, { borderColor: palette.border }]}>
              <Text style={[styles.cancelText, { color: palette.textSecondary }]}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleCreateExercise}
              style={[styles.saveBtn, { backgroundColor: palette.accent }]}>
              <Text style={[styles.saveText, { color: palette.onAccent }]}>Add Exercise</Text>
            </Pressable>
          </View>
        </ScreenCard>
      ) : (
        <Pressable
          onPress={() => setAddingEx(true)}
          style={[styles.addExBtn, { borderColor: palette.borderStrong }]}>
          <Text style={[styles.addExText, { color: palette.textSecondary }]}>+ Add exercise</Text>
        </Pressable>
      )}

      {/* Live Rest Timer */}
      <View
        style={[
          styles.restBar,
          { backgroundColor: palette.cardSoft, borderColor: palette.borderStrong },
        ]}>
        <Text style={[styles.restLabel, { color: palette.textSecondary }]}>REST TIMER</Text>
        <Text style={[styles.restTime, { color: palette.textPrimary }]}>{fmtTimer(restSec)}</Text>
        <View style={styles.restBtns}>
          <Pressable
            onPress={() => {
              if (restSec === 0) setRestSec(90);
              setRestRunning((r) => !r);
            }}>
            <Text style={[styles.restAction, { color: palette.textPrimary }]}>{restRunning ? 'Pause' : 'Start'}</Text>
          </Pressable>
          <Pressable onPress={() => setRestSec((s) => s + 30)}>
            <Text style={[styles.restAction, { color: palette.textPrimary }]}>+30s</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setRestRunning(false);
              setRestSec(90);
            }}>
            <Text style={[styles.restSkip, { color: palette.textSecondary }]}>Reset</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.spacer} />
      <JourneyButton
        label={workoutDone ? 'Workout Logged · View Overload' : 'Finish Workout'}
        variant="accent"
        done={workoutDone}
        onPress={() => {
          finishWorkout();
          router.push('/overload');
        }}
      />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  exCard: {
    gap: 10,
  },
  exHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  exTitle: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: JourneyFonts.sans,
  },
  exMuscle: {
    fontSize: 9.5,
    fontWeight: '600',
    letterSpacing: 0.8,
    fontFamily: JourneyFonts.mono,
    marginTop: 2,
  },
  exDone: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: JourneyFonts.mono,
  },
  sets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  setPill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: JourneyRadii.s,
    borderWidth: 1,
  },
  setText: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: JourneyFonts.mono,
  },
  setAdd: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: JourneyRadii.s,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  setAddText: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: JourneyFonts.mono,
  },
  addCard: {
    gap: 10,
  },
  input: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: JourneyRadii.s,
    borderWidth: 1,
    fontSize: 13.5,
    fontFamily: JourneyFonts.sans,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  addActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: JourneyRadii.pill,
    borderWidth: 1,
  },
  cancelText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  saveBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: JourneyRadii.pill,
  },
  saveText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  addExBtn: {
    paddingVertical: 11,
    borderRadius: JourneyRadii.m,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
  },
  addExText: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: JourneyFonts.sans,
  },
  restBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: JourneyRadii.m,
    borderWidth: 1,
  },
  restLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    fontFamily: JourneyFonts.mono,
  },
  restTime: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: JourneyFonts.mono,
  },
  restBtns: {
    flexDirection: 'row',
    gap: 12,
  },
  restAction: {
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: JourneyFonts.sans,
  },
  restSkip: {
    fontSize: 12.5,
    fontWeight: '600',
    fontFamily: JourneyFonts.sans,
  },
  spacer: {
    flex: 1,
    minHeight: 12,
  },
});
