import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Redirect, useRouter } from 'expo-router';

import { BrandMark } from '@/components/brand-mark';
import { LoadingScreen } from '@/components/loading-screen';
import { PixelIcon } from '@/components/pixel-icon';
import { PixelFonts, Space } from '@/constants/journey-theme';
import { useJourney } from '@/context/journey-context';
import { useTheme } from '@/context/theme-context';

export default function SetupProfileScreen() {
  const router = useRouter();
  const { mode } = useTheme();
  const { authUser, profileDetails, saveProfileDetails } = useJourney();

  const isDay = mode === 'day';
  const skyBg = isDay ? '#EAF6FF' : '#0B1030';
  const cardBg = isDay ? '#FFFFFF' : '#141B44';
  const border = isDay ? '#111827' : '#050814';
  const shadow = isDay ? '#111827' : '#04060F';
  const textPrimary = isDay ? '#111827' : '#FFFFFF';
  const textSecondary = isDay ? '#475569' : '#B8C2D8';
  const placeholderColor = isDay
    ? 'rgba(17, 24, 39, 0.18)'
    : 'rgba(255, 255, 255, 0.18)';
  const inputBg = isDay ? '#F8FAFC' : '#0D1333';

  const [displayName, setDisplayName] = useState(
    profileDetails.displayName || authUser?.displayName || '',
  );
  const [age, setAge] = useState(profileDetails.age || '');
  const [weightKg, setWeightKg] = useState(profileDetails.weightKg || '');
  const [heightCm, setHeightCm] = useState(profileDetails.heightCm || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [pressed, setPressed] = useState(false);

  if (!authUser) return <Redirect href="/" />;

  const handleSave = async () => {
    const cleanName = displayName.trim();
    const ageNum = Number(age.trim());
    const weightNum = Number(weightKg.trim());
    const heightStr = heightCm.trim();
    const heightNum = heightStr ? Number(heightStr) : NaN;

    if (!cleanName) {
      setError('Please enter your name.');
      return;
    }
    if (!age.trim() || !Number.isFinite(ageNum) || ageNum < 13 || ageNum > 120) {
      setError('Please enter a valid age between 13 and 120.');
      return;
    }
    if (!weightKg.trim() || !Number.isFinite(weightNum) || weightNum < 20 || weightNum > 300) {
      setError('Please enter a valid weight in kg (20–300).');
      return;
    }
    if (heightStr && (!Number.isFinite(heightNum) || heightNum < 80 || heightNum > 260)) {
      setError('Height should be between 80 and 260 cm.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      await saveProfileDetails({
        displayName: cleanName,
        age: String(Math.round(ageNum)),
        weightKg: String(Math.round(weightNum * 10) / 10),
        heightCm: heightStr ? String(Math.round(heightNum * 10) / 10) : '',
      });
      router.replace('/home' as never);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  };

  if (saving) return <LoadingScreen label="Saving your profile..." />;

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: skyBg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <BrandMark variant="wordmark" width={180} />
          <View style={[styles.kickerChip, { backgroundColor: '#FFD12E', borderColor: border }]}>
            <PixelIcon name="streak" size={12} color="#111827" />
            <Text style={styles.kicker}>PLAYER SETUP</Text>
          </View>
        </View>

        <View style={styles.cardOuter}>
          <View pointerEvents="none" style={[styles.cardShadow, { backgroundColor: shadow }]} />
          <View style={[styles.cardFace, { backgroundColor: cardBg, borderColor: border }]}>
            <Text style={[styles.title, { color: textPrimary }]}>Tell us about you</Text>
            <Text style={[styles.sub, { color: textSecondary }]}>
              We use your name, age, and weight to personalize targets and coach advice.
            </Text>

            <View style={styles.field}>
              <Text style={[styles.label, { color: textSecondary }]}>NAME</Text>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Your name"
                placeholderTextColor={placeholderColor}
                autoCapitalize="words"
                style={[styles.input, { backgroundColor: inputBg, borderColor: border, color: textPrimary }]}
              />
            </View>

            <View style={styles.row}>
              <View style={[styles.field, styles.half]}>
                <Text style={[styles.label, { color: textSecondary }]}>AGE (YRS)</Text>
                <TextInput
                  value={age}
                  onChangeText={(t) => setAge(t.replace(/[^\d]/g, '').slice(0, 3))}
                  placeholder="24"
                  placeholderTextColor={placeholderColor}
                  keyboardType="number-pad"
                  style={[styles.input, { backgroundColor: inputBg, borderColor: border, color: textPrimary }]}
                />
              </View>
              <View style={[styles.field, styles.half]}>
                <Text style={[styles.label, { color: textSecondary }]}>WEIGHT (KG)</Text>
                <TextInput
                  value={weightKg}
                  onChangeText={(t) => setWeightKg(t.replace(/[^\d.]/g, '').slice(0, 5))}
                  placeholder="70"
                  placeholderTextColor={placeholderColor}
                  keyboardType="decimal-pad"
                  style={[styles.input, { backgroundColor: inputBg, borderColor: border, color: textPrimary }]}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: textSecondary }]}>HEIGHT (CM · OPTIONAL)</Text>
              <TextInput
                value={heightCm}
                onChangeText={(t) => setHeightCm(t.replace(/[^\d.]/g, '').slice(0, 5))}
                placeholder="175"
                placeholderTextColor={placeholderColor}
                keyboardType="decimal-pad"
                style={[styles.input, { backgroundColor: inputBg, borderColor: border, color: textPrimary }]}
              />
            </View>

            {error ? (
              <View
                accessibilityRole="alert"
                style={[styles.errBox, { backgroundColor: '#E52521', borderColor: border }]}>
                <Text style={styles.errText}>{error}</Text>
              </View>
            ) : null}

            <Pressable
              onPress={() => void handleSave()}
              onPressIn={() => setPressed(true)}
              onPressOut={() => setPressed(false)}
              accessibilityRole="button"
              accessibilityLabel="Save profile and continue"
              style={styles.btnOuter}>
              <View pointerEvents="none" style={[styles.btnShadow, { backgroundColor: shadow }]} />
              <View
                style={[
                  styles.btnFace,
                  {
                    backgroundColor: '#35C759',
                    borderColor: border,
                    transform: [{ translateX: pressed ? 3 : 0 }, { translateY: pressed ? 3 : 0 }],
                  },
                ]}>
                <Text style={styles.btnText}>SAVE & CONTINUE</Text>
              </View>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: Space.md,
    paddingTop: 32,
    paddingBottom: 32,
    gap: 14,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  hero: { alignItems: 'center', gap: 8 },
  kickerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 2,
    borderRadius: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  kicker: {
    color: '#111827',
    fontSize: 8.5,
    fontFamily: PixelFonts.pixel,
    letterSpacing: 0.6,
  },
  cardOuter: { position: 'relative', paddingRight: 4, paddingBottom: 4 },
  cardShadow: {
    position: 'absolute',
    top: 4,
    left: 4,
    right: 0,
    bottom: 0,
    borderRadius: 8,
  },
  cardFace: { borderWidth: 3, borderRadius: 8, padding: Space.md, gap: 12 },
  title: { fontSize: 22, fontFamily: PixelFonts.displayBold, textAlign: 'center' },
  sub: { fontSize: 13.5, lineHeight: 19, fontFamily: PixelFonts.body, textAlign: 'center' },
  field: { gap: 6 },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  label: { fontSize: 9, fontFamily: PixelFonts.pixel, letterSpacing: 0.4 },
  input: {
    minHeight: 46,
    borderWidth: 2,
    borderRadius: 6,
    paddingHorizontal: 12,
    fontSize: 15,
    fontFamily: PixelFonts.bodyBold,
  },
  errBox: {
    borderWidth: 2,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  errText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: PixelFonts.bodyBold,
    textAlign: 'center',
  },
  btnOuter: { position: 'relative', paddingRight: 4, paddingBottom: 4, marginTop: 4 },
  btnShadow: {
    position: 'absolute',
    top: 4,
    left: 4,
    right: 0,
    bottom: 0,
    borderRadius: 6,
  },
  btnFace: {
    minHeight: 46,
    borderWidth: 3,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Space.md,
  },
  btnText: {
    color: '#111827',
    fontSize: 9.5,
    fontFamily: PixelFonts.pixel,
    letterSpacing: 0.6,
  },
});
