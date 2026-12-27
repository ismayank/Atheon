import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { JourneyShell } from '@/components/journey-shell';
import { SwipeableMealRow, UndoBanner } from '@/components/motion-ui';
import { PixelIcon } from '@/components/pixel-icon';
import {
  JourneyButton,
  MacroRow,
  ProgressBar,
  ScreenCard,
  ScreenChip,
  ScreenLabel,
  ScreenTopRow,
  StatHero,
} from '@/components/journey-ui';
import { JourneyFonts } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';
import { LoggedMealItem } from '@/data/mock-data';
import { sarvamAi } from '@/services/sarvam-ai';

export default function DailyNutritionScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const {
    targets,
    loggedMeals,
    removeMealItem,
    addMealItem, mealsReady, mealsError, reloadMeals,
    nutritionTotals,
    appLanguage,
  } = useJourney();
  const left = Math.max(0, targets.kcal - nutritionTotals.kcal);
  const [mealError, setMealError] = useState('');
  const [savingMeal, setSavingMeal] = useState(false);
  const [pdfStatus, setPdfStatus] = useState<string | null>(null);
  const [pdfPreview, setPdfPreview] = useState<string>('');
  const [deletedMeal, setDeletedMeal] = useState<{
    item: LoggedMealItem;
    index: number;
  } | null>(null);

  useEffect(() => {
    if (!deletedMeal) return;
    const t = setTimeout(() => setDeletedMeal(null), 5000);
    return () => clearTimeout(t);
  }, [deletedMeal]);

  const handleDeleteMeal = async (item: LoggedMealItem, index: number) => {
    if (savingMeal) return;
    setSavingMeal(true);
    setMealError('');
    try { await removeMealItem(item.id); setDeletedMeal({ item, index }); }
    catch (err) { setMealError(err instanceof Error ? err.message : 'Could not delete meal.'); }
    finally { setSavingMeal(false); }
  };

  const handleUndoDelete = async () => {
    if (!deletedMeal || savingMeal) return;
    setSavingMeal(true);
    setMealError('');
    try { await addMealItem(deletedMeal.item); setDeletedMeal(null); }
    catch (err) { setMealError(err instanceof Error ? err.message : 'Could not restore meal.'); }
    finally { setSavingMeal(false); }
  };

  const handleUploadPlanPdf = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      setPdfStatus('PDF upload is ready on web; native document picker not installed.');
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/pdf';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onloadend = async () => {
        setPdfStatus('Parsing PDF with Sarvam Document AI...');
        const res = await sarvamAi.parsePlanPdf(String(reader.result ?? ''), appLanguage);
        if (res.error) {
          setPdfStatus(res.error);
          return;
        }
        setPdfPreview(res.markdown || `Job ${res.jobId ?? ''} status: ${res.status}`);
        setPdfStatus(`Extracted (${res.status}) · confirm before saving`);
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  return (
    <JourneyShell stepNumber="11">
      <ScreenTopRow
        left="Today"
        right="Live macros"
        icon={<PixelIcon name="calories" size={13} color={palette.metrics.calories} />}
      />
      <StatHero
        value={nutritionTotals.kcal.toLocaleString('en-IN')}
        unit={`of ${targets.kcal.toLocaleString('en-IN')} kcal`}
        color={palette.textPrimary}
      />
      <ProgressBar
        pct={(nutritionTotals.kcal / Math.max(1, targets.kcal)) * 100}
        large
        color={palette.metrics.calories}
      />

      <ScreenCard style={{ gap: 10 }}>
        <MacroRow
          label="Protein"
          value={`${nutritionTotals.p} / ${targets.p} g`}
          pct={(nutritionTotals.p / Math.max(1, targets.p)) * 100}
          color={palette.metrics.protein}
        />
        <MacroRow
          label="Carbs"
          value={`${nutritionTotals.c} / ${targets.c} g`}
          pct={(nutritionTotals.c / Math.max(1, targets.c)) * 100}
          color={palette.metrics.calories}
        />
        <MacroRow
          label="Fat"
          value={`${nutritionTotals.f} / ${targets.f} g`}
          pct={(nutritionTotals.f / Math.max(1, targets.f)) * 100}
          color={palette.metrics.streak}
        />
      </ScreenCard>

      {deletedMeal ? (
        <UndoBanner
          label={`Removed ${deletedMeal.item.name}`}
          onUndo={handleUndoDelete}
          onDismiss={() => setDeletedMeal(null)}
        />
      ) : null}

      <ScreenCard style={{ gap: 2 }}>
        <ScreenLabel>Logged meals (swipe left or tap × to remove)</ScreenLabel>
        {mealError ? <Text accessibilityRole="alert" style={{color: palette.textPrimary}}>{mealError}</Text> : null}
        {mealsError ? <ScreenChip label={`${mealsError} · Retry`} onPress={reloadMeals} /> : !mealsReady ? (
          <Text style={{color: palette.textSecondary}}>Loading meal log...</Text>
        ) : loggedMeals.length === 0 ? (
          <Text style={[styles.empty, { color: palette.textSecondary }]}>No meals logged yet today.</Text>
        ) : (
          loggedMeals.map((m, idx) => (
            <SwipeableMealRow
              key={m.id}
              borderTop={idx > 0}
              onDelete={() => handleDeleteMeal(m, idx)}>
              <View style={styles.mealRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.mealName, { color: palette.textPrimary }]}>{m.name}</Text>
                  <Text style={[styles.mealMeta, { color: palette.textSecondary }]}>
                    {m.category} · P {m.p}g · C {m.c}g · F {m.f}g
                  </Text>
                </View>
                <Text style={[styles.mealKcal, { color: palette.textPrimary }]}>{m.kcal}</Text>
                <Pressable
                  onPress={() => handleDeleteMeal(m, idx)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${m.name}`}
                  style={[styles.delBtn, { backgroundColor: palette.cardSoft }]}>
                  <Text style={[styles.delText, { color: palette.textPrimary }]}>×</Text>
                </Pressable>
              </View>
            </SwipeableMealRow>
          ))
        )}
        <View style={[styles.totalRow, { borderTopColor: palette.borderStrong }]}>
          <Text style={[styles.totalLabel, { color: palette.textSecondary }]}>Budget left</Text>
          <Text style={[styles.totalVal, { color: palette.textPrimary }]}>{left.toLocaleString('en-IN')} kcal</Text>
        </View>
      </ScreenCard>

      <ScreenChip label="Ask Coach for a meal suggestion" onPress={() => router.push('/coach')} />

      {/* Item 6: Sarvam Document AI — Upload Gym or Diet Plan PDF */}
      <ScreenCard style={{ gap: 8 }}>
        <ScreenLabel>Upload Diet / Gym Plan PDF (Document AI)</ScreenLabel>
        <ScreenChip label="Upload PDF · sarvam-vision-v1" active onPress={handleUploadPlanPdf} />
        {pdfStatus ? <Text style={[styles.mealMeta, { color: palette.textSecondary }]}>{pdfStatus}</Text> : null}
        {pdfPreview ? (
          <View style={{ gap: 6 }}>
            <Text style={[styles.mealMeta, { color: palette.textSecondary }]} numberOfLines={8}>
              {pdfPreview}
            </Text>
            <ScreenChip
              label="Confirm Plan"
              active
              onPress={() => {
                setPdfStatus('Plan confirmed!');
                setPdfPreview('');
              }}
            />
          </View>
        ) : null}
      </ScreenCard>

      <View style={styles.spacer} />
      <JourneyButton label="Check Sleep & Recovery" onPress={() => router.push('/sleep')} />
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  empty: {
    fontSize: 13,
    paddingVertical: 10,
  },
  mealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 9,
  },
  mealName: {
    fontSize: 13.5,
    fontWeight: '600',
    fontFamily: JourneyFonts.sans,
  },
  mealMeta: {
    fontSize: 11,
    marginTop: 2,
    fontFamily: JourneyFonts.mono,
  },
  mealKcal: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: JourneyFonts.mono,
  },
  delBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  delText: {
    fontSize: 15,
    fontWeight: '700',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 10,
    marginTop: 4,
    borderTopWidth: 1,
  },
  totalLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  totalVal: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: JourneyFonts.mono,
  },
  suggestTitle: {
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '600',
    fontFamily: JourneyFonts.sans,
  },
  spacer: {
    flex: 1,
    minHeight: 12,
  },
});
