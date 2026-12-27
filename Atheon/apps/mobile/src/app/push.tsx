import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import {
  JourneyButton,
  ScreenCard,
  ScreenChip,
  ScreenSub,
  ScreenTitle,
  ScreenTopRow,
} from '@/components/journey-ui';
import { JourneyColors, JourneyFonts, JourneyRadii } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { MuscleGroup } from '@/data/mock-data';

function fmtTimer(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function PushDayScreen() {
  const router = useRouter();
  const {
    exercises,
    addExercise,
    addSet,
    toggleSetDone,
    removeSet,
    todayVolumeKg,
    workoutDone,
    finishWorkout,
  } = useJourney();

  const [elapsedSec, setElapsedSec] = useState(2480);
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
      <ScreenTopRow left={`LIVE · ${fmtTimer(elapsedSec)}`} right={`${todayVolumeKg.toLocaleString('en-IN')} KG`} />
      <ScreenTitle>Push Day</ScreenTitle>
      <ScreenSub>Tap any set to mark done. Long-press to remove. Everything feeds Weekly Analytics live.</ScreenSub>

      {exercises.map((ex) => {
        const doneCount = ex.sets.filter((s) => s.done).length;
        return (
          <ScreenCard key={ex.id} style={styles.exCard}>
            <View style={styles.exHead}>
              <View>
                <Text style={styles.exTitle}>{ex.name}</Text>
                <Text style={styles.exMuscle}>{ex.muscle.toUpperCase()}</Text>
              </View>
              <Text style={styles.exDone}>
                {doneCount} / {ex.sets.length}
              </Text>
            </View>
            <View style={styles.sets}>
              {ex.sets.map((s) => (
                <Pressable
                  key={s.id}
                  onPress={() => toggleSetDone(ex.id, s.id)}
                  onLongPress={() => removeSet(ex.id, s.id)}
                  style={[styles.setPill, s.done && styles.setDone]}>
                  <Text style={[styles.setText, s.done && styles.setDoneText]}>
                    {s.weightKg} kg × {s.reps}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                onPress={() => {
                  const last = ex.sets[ex.sets.length - 1];
                  addSet(ex.id, last ? last.weightKg : 20, last ? last.reps : 10);
                }}
                style={styles.setAdd}>
                <Text style={styles.setAddText}>+ set</Text>
              </Pressable>
            </View>
          </ScreenCard>
        );
      })}

      {addingEx ? (
        <ScreenCard style={styles.addCard}>
          <TextInput
            style={styles.input}
            value={newExName}
            onChangeText={setNewExName}
            placeholder="Exercise name (e.g. Cable Fly)"
            placeholderTextColor={JourneyColors.textSubtle}
          />
          <View style={styles.chips}>
            {(['Chest', 'Shoulders', 'Arms', 'Back', 'Legs'] as MuscleGroup[]).map((m) => (
              <ScreenChip
                key={m}
                label={m}
                active={newExMuscle === m}
                color={JourneyColors.coral}
                onPress={() => setNewExMuscle(m)}
              />
            ))}
          </View>
          <View style={styles.addActions}>
            <Pressable onPress={() => setAddingEx(false)} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable onPress={handleCreateExercise} style={styles.saveBtn}>
              <Text style={styles.saveText}>Add Exercise</Text>
            </Pressable>
          </View>
        </ScreenCard>
      ) : (
        <Pressable onPress={() => setAddingEx(true)} style={styles.addExBtn}>
          <Text style={styles.addExText}>+ Add exercise</Text>
        </Pressable>
      )}

      {/* Live Rest Timer */}
      <View style={styles.restBar}>
        <Text style={styles.restLabel}>REST TIMER</Text>
        <Text style={styles.restTime}>{fmtTimer(restSec)}</Text>
        <View style={styles.restBtns}>
          <Pressable
            onPress={() => {
              if (restSec === 0) setRestSec(90);
              setRestRunning((r) => !r);
            }}>
            <Text style={styles.restAction}>{restRunning ? 'Pause' : 'Start'}</Text>
          </Pressable>
          <Pressable onPress={() => setRestSec((s) => s + 30)}>
            <Text style={styles.restAction}>+30s</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setRestRunning(false);
              setRestSec(90);
            }}>
            <Text style={styles.restSkip}>Reset</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.spacer} />
      <JourneyButton
        label={workoutDone ? 'Workout Logged · View Overload' : 'Finish Workout'}
        variant={workoutDone ? 'accent' : 'coral'}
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
    color: JourneyColors.text,
    fontFamily: JourneyFonts.sans,
  },
  exMuscle: {
    fontSize: 9.5,
    fontWeight: '600',
    letterSpacing: 0.8,
    color: JourneyColors.textSubtle,
    fontFamily: JourneyFonts.mono,
    marginTop: 2,
  },
  exDone: {
    fontSize: 12,
    fontWeight: '700',
    color: JourneyColors.emerald,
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
    backgroundColor: JourneyColors.cardSoft,
    borderWidth: 1,
    borderColor: JourneyColors.border,
  },
  setDone: {
    backgroundColor: JourneyColors.emeraldSoft,
    borderColor: JourneyColors.emeraldBorder,
  },
  setText: {
    fontSize: 12,
    fontWeight: '600',
    color: JourneyColors.textMuted,
    fontFamily: JourneyFonts.mono,
  },
  setDoneText: {
    color: JourneyColors.emerald,
  },
  setAdd: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: JourneyRadii.s,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: JourneyColors.borderStrong,
  },
  setAddText: {
    fontSize: 12,
    fontWeight: '600',
    color: JourneyColors.textMuted,
    fontFamily: JourneyFonts.mono,
  },
  addCard: {
    gap: 10,
  },
  input: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: JourneyRadii.s,
    backgroundColor: JourneyColors.cardSoft,
    borderWidth: 1,
    borderColor: JourneyColors.border,
    color: JourneyColors.text,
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
    borderColor: JourneyColors.border,
  },
  cancelText: {
    fontSize: 12.5,
    color: JourneyColors.textMuted,
    fontWeight: '600',
  },
  saveBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: JourneyRadii.pill,
    backgroundColor: JourneyColors.coral,
  },
  saveText: {
    fontSize: 12.5,
    color: '#0E1230',
    fontWeight: '700',
  },
  addExBtn: {
    paddingVertical: 11,
    borderRadius: JourneyRadii.m,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: JourneyColors.borderStrong,
    alignItems: 'center',
  },
  addExText: {
    fontSize: 13,
    fontWeight: '600',
    color: JourneyColors.textMuted,
    fontFamily: JourneyFonts.sans,
  },
  restBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: JourneyRadii.m,
    backgroundColor: JourneyColors.cardSoft,
    borderWidth: 1,
    borderColor: JourneyColors.borderStrong,
  },
  restLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: JourneyColors.textSubtle,
    fontFamily: JourneyFonts.mono,
  },
  restTime: {
    fontSize: 18,
    fontWeight: '700',
    color: JourneyColors.amber,
    fontFamily: JourneyFonts.mono,
  },
  restBtns: {
    flexDirection: 'row',
    gap: 12,
  },
  restAction: {
    fontSize: 12.5,
    fontWeight: '700',
    color: JourneyColors.emerald,
    fontFamily: JourneyFonts.sans,
  },
  restSkip: {
    fontSize: 12.5,
    fontWeight: '600',
    color: JourneyColors.textMuted,
    fontFamily: JourneyFonts.sans,
  },
  spacer: {
    flex: 1,
    minHeight: 12,
  },
});
