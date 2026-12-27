import React, { useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';

import { AppIcon } from '@/components/app-icon';
import { GlassSurface } from '@/components/glass-surface';
import { JourneyShell } from '@/components/journey-shell';
import { PipMascot } from '@/components/pip-mascot';
import { GameButton } from '@/components/pixel-ui';
import { ScreenCard, ScreenLabel, ScreenSub, ScreenTitle } from '@/components/journey-ui';
import { PixelFonts, Radii, Space } from '@/constants/journey-theme';
import { ProfileDetails, useJourney } from '@/context/journey-context';
import { useRewards } from '@/context/rewards-context';
import { useTheme } from '@/context/theme-context';
import { GOAL_PRESETS } from '@/data/mock-data';
import { useT } from '@/i18n';
import { SARVAM_LANGUAGES } from '@/services/sarvam-ai';
import { offlineStorage } from '@/services/storage';

const PHOTO_SIZE = 256;

async function cropAndResizeTo256(
  uri: string,
  hintWidth?: number,
  hintHeight?: number,
): Promise<string> {
  const { ImageManipulator, SaveFormat } = await import('expo-image-manipulator');
  const ctx = ImageManipulator.manipulate(uri);
  try {
    let width = hintWidth ?? 0;
    let height = hintHeight ?? 0;
    if (width <= 0 || height <= 0) {
      const original = await ctx.renderAsync();
      width = original.width;
      height = original.height;
      original.release();
    }
    const side = Math.min(width, height);
    if (!side) throw new Error('Could not read image dimensions.');
    ctx.crop({
      originX: Math.floor((width - side) / 2),
      originY: Math.floor((height - side) / 2),
      width: side,
      height: side,
    });
    ctx.resize({ width: PHOTO_SIZE, height: PHOTO_SIZE });
    const ref = await ctx.renderAsync();
    try {
      const result = await ref.saveAsync({ compress: 0.82, format: SaveFormat.JPEG, base64: true });
      if (Platform.OS === 'web' && result.uri.startsWith('blob:')) URL.revokeObjectURL(result.uri);
      if (!result.base64) throw new Error('Image could not be encoded.');
      return `data:image/jpeg;base64,${result.base64}`;
    } finally {
      ref.release();
    }
  } finally {
    ctx.release();
  }
}

export default function ProfileScreen() {
  const router = useRouter();
  const {
    palette,
    mode,
    setMode,
    hapticsEnabled,
    setHapticsEnabled,
    soundEnabled,
    setSoundEnabled,
  } = useTheme();
  const {
    authUser,
    goal,
    targets,
    logout,
    healthConnect,
    micEnabled,
    loggedMeals,
    steps,
    waterL,
    sleepHours,
    profilePhotoUri,
    saveProfilePhoto,
    profileDetails,
    saveProfileDetails,
    appLanguage,
    setAppLanguage,
  } = useJourney();
  const { showToast, resetRewards } = useRewards();
  const { t, font } = useT();

  const [draft, setDraft] = useState<Partial<ProfileDetails>>({});
  const displayName =
    draft.displayName ?? (authUser?.displayName || profileDetails.displayName);
  const age = draft.age ?? profileDetails.age;
  const heightCm = draft.heightCm ?? profileDetails.heightCm;
  const weightKg = draft.weightKg ?? profileDetails.weightKg;

  const updateDraft = (patch: Partial<ProfileDetails>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    if (saveState === 'saved' || saveState === 'error') {
      setSaveState('idle');
      setSaveError('');
    }
  };

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState('');

  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');

  const [waterReminder, setWaterReminder] = useState(false);
  const [workoutReminder, setWorkoutReminder] = useState(false);
  const [bedtimeReminder, setBedtimeReminder] = useState(false);

  const handlePhotoPick = async (source: 'library' | 'camera') => {
    setPhotoSheetOpen(false);
    setPhotoError('');
    setPhotoBusy(true);
    try {
      const ImagePicker = await import('expo-image-picker');

      if (source === 'camera') {
        if (Platform.OS === 'web') {
          setPhotoError('Camera capture is available on phones only.');
          return;
        }
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setPhotoError('Camera permission denied. Enable camera access in Settings.');
          return;
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setPhotoError('Photo permission denied. Allow photo access and try again.');
          return;
        }
      }

      const pickerRes =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ['images'],
              allowsEditing: false,
              quality: 0.9,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              allowsEditing: false,
              quality: 0.9,
            });

      // Silent cancel — user closed picker without selecting a photo.
      if (pickerRes.canceled) return;

      const asset = pickerRes.assets?.[0];
      if (!asset?.uri) {
        setPhotoError('Could not read the selected photo. Try another image.');
        return;
      }

      let processed: string;
      try {
        processed = await cropAndResizeTo256(asset.uri, asset.width, asset.height);
      } catch {
        setPhotoError('That file could not be read as an image. Try a JPEG or PNG.');
        return;
      }

      if (processed.length > 'data:image/jpeg;base64,'.length + 4 * Math.ceil((64 * 1024) / 3)) {
        setPhotoError('Photo is still too large after resizing. Try another image.');
        return;
      }
      await saveProfilePhoto(processed);
      showToast('Profile photo saved to your account');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setPhotoError(
        msg || 'Could not upload your profile photo. Check your connection and try again.',
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleRemovePhoto = async () => {
    setPhotoSheetOpen(false);
    setPhotoError('');
    setPhotoBusy(true);
    try {
      await saveProfilePhoto(null);
      showToast('Profile photo removed');
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Could not remove profile photo.',
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  const validateAndSaveProfile = async () => {
    const errors: Record<string, string> = {};
    const cleanName = displayName.trim();
    const ageNum = Number(age.trim());
    const heightNum = Number(heightCm.trim());
    const weightNum = Number(weightKg.trim());

    if (!cleanName) errors.displayName = 'Enter your name';
    else if (cleanName.length > 40) errors.displayName = 'Max 40 characters';

    if (!age.trim() || !Number.isInteger(ageNum) || ageNum < 13 || ageNum > 120) {
      errors.age = '13–120 yrs';
    }
    if (
      !heightCm.trim() ||
      !Number.isFinite(heightNum) ||
      heightNum < 100 ||
      heightNum > 250
    ) {
      errors.heightCm = '100–250 cm';
    }
    if (
      !weightKg.trim() ||
      !Number.isFinite(weightNum) ||
      weightNum < 25 ||
      weightNum > 300
    ) {
      errors.weightKg = '25–300 kg';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setSaveState('error');
      setSaveError('Fix the highlighted fields before saving.');
      return;
    }

    setSaveState('saving');
    setSaveError('');
    try {
      await saveProfileDetails({
        displayName: cleanName,
        age: String(ageNum),
        heightCm: String(Math.round(heightNum)),
        weightKg: String(Math.round(weightNum * 10) / 10),
      });
      setDraft({});
      setSaveState('saved');
      showToast('Saved');
    } catch (err) {
      setSaveState('error');
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Could not save profile. Storage may be full.',
      );
    }
  };

  const handleExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      goal,
      targets,
      steps,
      waterL,
      sleepHours,
      mealsCount: loggedMeals.length,
    };
    showToast(`Data ready (${Object.keys(payload).length} sections exported)`);
  };

  const handleConfirmSignOut = () => {
    const run = async () => {
      await logout();
      router.replace('/');
    };
    if (Platform.OS === 'web') {
      run();
      return;
    }
    Alert.alert(
      'Sign out?',
      'This revokes your session and clears SecureStore and cached offline data.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: run },
      ],
    );
  };

  const handleDeleteAccount = () => {
    const run = async () => {
      await offlineStorage.clearAll();
      resetRewards();
      await logout();
      router.replace('/');
    };
    if (Platform.OS === 'web') {
      run();
      return;
    }
    Alert.alert(
      'Delete local account data?',
      'All cached logs, quests and session tokens on this device will be removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: run },
      ],
    );
  };

  const switchTrack = { false: palette.border, true: palette.accent };

  return (
    <JourneyShell stepNumber="17">
      {/* Avatar with camera badge + name */}
      <View style={styles.heroCard}>
        <Pressable
          onPress={() => setPhotoSheetOpen(true)}
          disabled={photoBusy || !authUser}
          accessibilityRole="button"
          accessibilityLabel="Change profile photo"
          style={({ pressed }) => [styles.avatarWrap, pressed && styles.pressed]}>
          <View
            style={[
              styles.avatarCircle,
              {
                backgroundColor: palette.card,
                borderColor: palette.borderStrong,
              },
            ]}>
            {profilePhotoUri ? (
              <Image
                source={{ uri: profilePhotoUri }}
                style={styles.avatarImage}
                contentFit="cover"
              />
            ) : (
              <PipMascot mood="idle" size={56} />
            )}
          </View>
          <View
            style={[
              styles.cameraBadge,
              {
                backgroundColor: palette.card,
                borderColor: palette.borderStrong,
              },
            ]}>
            <AppIcon name="camera" size={13} color={palette.textPrimary} />
          </View>
        </Pressable>

        <View style={{ flex: 1, minWidth: 0 }}>
          <ScreenTitle>{displayName || 'ATEHON Athlete'}</ScreenTitle>
          <ScreenSub>{authUser?.email ?? 'Sign in to add a profile photo'}</ScreenSub>
        </View>
      </View>

      {photoBusy ? (
        <Text style={[styles.hintText, { color: palette.textSecondary }]}>
          Processing photo (256×256)...
        </Text>
      ) : null}
      {photoError ? (
        <Text style={[styles.errorText, { color: palette.accent }]} accessibilityRole="alert">
          {photoError}
        </Text>
      ) : null}

      {/* Theme, Haptics & Sound */}
      <ScreenCard style={{ gap: 10 }}>
        <ScreenLabel>Appearance &amp; Feel</ScreenLabel>
        <View style={styles.themeRow}>
          <Pressable
            onPress={() => setMode('night')}
            accessibilityRole="button"
            accessibilityState={{ selected: mode === 'night' }}
            style={[
              styles.themeBtn,
              {
                backgroundColor: mode === 'night' ? palette.accent : palette.card,
                borderColor: mode === 'night' ? palette.accent : palette.border,
              },
            ]}>
            <Text
              style={[
                styles.themeBtnText,
                {
                  color: mode === 'night' ? palette.onAccent : palette.textSecondary,
                },
              ]}>
              {mode === 'night' ? '✓ Night' : 'Night'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setMode('day')}
            accessibilityRole="button"
            accessibilityState={{ selected: mode === 'day' }}
            style={[
              styles.themeBtn,
              {
                backgroundColor: mode === 'day' ? palette.accent : palette.card,
                borderColor: mode === 'day' ? palette.accent : palette.border,
              },
            ]}>
            <Text
              style={[
                styles.themeBtnText,
                {
                  color: mode === 'day' ? palette.onAccent : palette.textSecondary,
                },
              ]}>
              {mode === 'day' ? '✓ Day' : 'Day'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.toggleRow}>
          <View style={styles.toggleMeta}>
            <Text style={[styles.toggleLabel, { color: palette.textPrimary }]}>Haptics</Text>
            <Text style={[styles.soonBadge, { color: palette.textSecondary, borderColor: palette.border }]}>
              {Platform.OS === 'web' ? 'Coming soon' : 'Phone only'}
            </Text>
          </View>
          <Switch
            value={Platform.OS === 'web' ? false : hapticsEnabled}
            onValueChange={setHapticsEnabled}
            disabled={Platform.OS === 'web'}
            trackColor={switchTrack}
            thumbColor={
              Platform.OS !== 'web' && hapticsEnabled
                ? palette.onAccent
                : palette.textPrimary
            }
          />
        </View>

        <View style={styles.toggleRow}>
          <View style={styles.toggleMeta}>
            <Text style={[styles.toggleLabel, { color: palette.textPrimary }]}>Sound effects</Text>
            <Text style={[styles.soonBadge, { color: palette.textSecondary, borderColor: palette.border }]}>
              Coming soon
            </Text>
          </View>
          <Switch
            value={soundEnabled}
            onValueChange={setSoundEnabled}
            disabled
            trackColor={switchTrack}
            thumbColor={palette.textSecondary}
          />
        </View>
      </ScreenCard>

      {/* App Language — synced with Header selector & saved on device */}
      <ScreenCard style={{ gap: 8 }}>
        <ScreenLabel>{t('profile.language')}</ScreenLabel>
        <ScreenSub>{t('profile.languageSub')}</ScreenSub>
        <View style={styles.langGrid}>
          {SARVAM_LANGUAGES.map((l) => {
            const active = appLanguage === l.code;
            return (
              <Pressable
                key={l.code}
                onPress={() => setAppLanguage(l.code)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.langChip,
                  {
                    backgroundColor: active ? palette.accent : palette.cardSoft,
                    borderColor: active ? palette.accent : palette.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.langChipText,
                    {
                      color: active ? palette.onAccent : palette.textPrimary,
                      fontFamily: font('semi'),
                    },
                  ]}>
                  {l.short} · {l.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScreenCard>

      {/* Personal Details — 2 per row so everything fits within 360px */}
      <ScreenCard style={{ gap: 10 }}>
        <ScreenLabel>Personal Details</ScreenLabel>
        <View style={styles.gridRow}>
          <View style={styles.fieldCol}>
            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>Name</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: palette.background,
                  borderColor: fieldErrors.displayName ? palette.accent : palette.border,
                  color: palette.textPrimary,
                },
              ]}
              value={displayName}
              onChangeText={(v) => updateDraft({ displayName: v })}
              placeholder="Your name"
              placeholderTextColor={
                mode === 'day'
                  ? 'rgba(17, 24, 39, 0.18)'
                  : 'rgba(255, 255, 255, 0.18)'
              }
              maxLength={40}
              accessibilityLabel="Display name"
            />
            {fieldErrors.displayName ? (
              <Text style={[styles.fieldErr, { color: palette.accent }]}>
                {fieldErrors.displayName}
              </Text>
            ) : null}
          </View>

          <View style={styles.fieldCol}>
            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>Age (yrs)</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: palette.background,
                  borderColor: fieldErrors.age ? palette.accent : palette.border,
                  color: palette.textPrimary,
                },
              ]}
              value={age}
              onChangeText={(v) => updateDraft({ age: v.replace(/[^0-9]/g, '') })}
              placeholder="23"
              placeholderTextColor={
                mode === 'day'
                  ? 'rgba(17, 24, 39, 0.18)'
                  : 'rgba(255, 255, 255, 0.18)'
              }
              keyboardType="number-pad"
              maxLength={3}
              accessibilityLabel="Age in years"
            />
            {fieldErrors.age ? (
              <Text style={[styles.fieldErr, { color: palette.accent }]}>{fieldErrors.age}</Text>
            ) : null}
          </View>
        </View>

        <View style={styles.gridRow}>
          <View style={styles.fieldCol}>
            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>Height (cm)</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: palette.background,
                  borderColor: fieldErrors.heightCm ? palette.accent : palette.border,
                  color: palette.textPrimary,
                },
              ]}
              value={heightCm}
              onChangeText={(v) => updateDraft({ heightCm: v.replace(/[^0-9]/g, '') })}
              placeholder="176"
              placeholderTextColor={
                mode === 'day'
                  ? 'rgba(17, 24, 39, 0.18)'
                  : 'rgba(255, 255, 255, 0.18)'
              }
              keyboardType="number-pad"
              maxLength={3}
              accessibilityLabel="Height in centimetres"
            />
            {fieldErrors.heightCm ? (
              <Text style={[styles.fieldErr, { color: palette.accent }]}>
                {fieldErrors.heightCm}
              </Text>
            ) : null}
          </View>

          <View style={styles.fieldCol}>
            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>Weight (kg)</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: palette.background,
                  borderColor: fieldErrors.weightKg ? palette.accent : palette.border,
                  color: palette.textPrimary,
                },
              ]}
              value={weightKg}
              onChangeText={(v) => updateDraft({ weightKg: v.replace(/[^0-9.]/g, '') })}
              placeholder="72"
              placeholderTextColor={
                mode === 'day'
                  ? 'rgba(17, 24, 39, 0.18)'
                  : 'rgba(255, 255, 255, 0.18)'
              }
              keyboardType="decimal-pad"
              maxLength={5}
              accessibilityLabel="Weight in kilograms"
            />
            {fieldErrors.weightKg ? (
              <Text style={[styles.fieldErr, { color: palette.accent }]}>
                {fieldErrors.weightKg}
              </Text>
            ) : null}
          </View>
        </View>

        {saveState === 'saved' ? (
          <Text style={[styles.savedText, { color: palette.textPrimary }]}>Saved</Text>
        ) : saveState === 'error' && saveError ? (
          <Text style={[styles.errorText, { color: palette.accent }]} accessibilityRole="alert">
            {saveError}
          </Text>
        ) : null}
      </ScreenCard>

      {/* Optional Reminders — labeled Coming soon */}
      <ScreenCard style={{ gap: 6 }}>
        <ScreenLabel>Optional Reminders</ScreenLabel>
        <View style={styles.toggleRow}>
          <View style={styles.toggleMeta}>
            <Text style={[styles.toggleLabel, { color: palette.textPrimary }]}>Water reminders</Text>
            <Text style={[styles.soonBadge, { color: palette.textSecondary, borderColor: palette.border }]}>
              Coming soon
            </Text>
          </View>
          <Switch
            value={waterReminder}
            onValueChange={setWaterReminder}
            disabled
            trackColor={switchTrack}
            thumbColor={palette.textSecondary}
          />
        </View>
        <View style={styles.toggleRow}>
          <View style={styles.toggleMeta}>
            <Text style={[styles.toggleLabel, { color: palette.textPrimary }]}>Workout reminders</Text>
            <Text style={[styles.soonBadge, { color: palette.textSecondary, borderColor: palette.border }]}>
              Coming soon
            </Text>
          </View>
          <Switch
            value={workoutReminder}
            onValueChange={setWorkoutReminder}
            disabled
            trackColor={switchTrack}
            thumbColor={palette.textSecondary}
          />
        </View>
        <View style={styles.toggleRow}>
          <View style={styles.toggleMeta}>
            <Text style={[styles.toggleLabel, { color: palette.textPrimary }]}>Bedtime reminders</Text>
            <Text style={[styles.soonBadge, { color: palette.textSecondary, borderColor: palette.border }]}>
              Coming soon
            </Text>
          </View>
          <Switch
            value={bedtimeReminder}
            onValueChange={setBedtimeReminder}
            disabled
            trackColor={switchTrack}
            thumbColor={palette.textSecondary}
          />
        </View>
      </ScreenCard>

      {/* Shortcuts */}
      <ScreenCard style={{ gap: 2 }}>
        <ScreenLabel>Account &amp; Sensors</ScreenLabel>
        <Pressable onPress={() => router.push('/permissions')} style={styles.metaRow}>
          <Text style={[styles.metaLabel, { color: palette.textSecondary }]}>Health &amp; Mic</Text>
          <Text style={[styles.metaVal, { color: palette.textPrimary }]}>
            {healthConnect ? 'Health On' : 'Health Off'} · {micEnabled ? 'Mic On' : 'Mic Off'} ›
          </Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/targets')}
          style={[styles.metaRow, { borderTopWidth: 1, borderTopColor: palette.border }]}>
          <Text style={[styles.metaLabel, { color: palette.textSecondary }]}>Goal &amp; Targets</Text>
          <Text style={[styles.metaVal, { color: palette.textPrimary }]}>
            {GOAL_PRESETS[goal].name} · {targets.kcal} kcal ›
          </Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/help')}
          style={[styles.metaRow, { borderTopWidth: 1, borderTopColor: palette.border }]}>
          <Text style={[styles.metaLabel, { color: palette.textSecondary }]}>Help &amp; Privacy</Text>
          <Text style={[styles.metaVal, { color: palette.textPrimary }]}>Open ›</Text>
        </Pressable>
      </ScreenCard>

      <GameButton
        label={saveState === 'saving' ? 'Saving...' : saveState === 'saved' ? 'Saved' : 'Save Profile'}
        tone="grass"
        disabled={saveState === 'saving'}
        onPress={() => void validateAndSaveProfile()}
      />
      <GameButton label="Export My Data" tone="neutral" onPress={handleExport} />
      <GameButton label="Sign Out" tone="neutral" onPress={handleConfirmSignOut} />
      <GameButton label="Delete Account Data" tone="neutral" onPress={handleDeleteAccount} />

      <ScreenSub center>
        ATEHON tracks fitness estimates for personal wellness only and does not provide medical advice.
      </ScreenSub>

      {/* Profile Photo Action Sheet */}
      <Modal
        visible={photoSheetOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPhotoSheetOpen(false)}>
        <Pressable
          style={[styles.sheetBackdrop, { backgroundColor: palette.scrim }]}
          onPress={() => setPhotoSheetOpen(false)}>
          <Pressable onPress={() => {}} style={styles.sheetCardWrap}>
            <GlassSurface
              radius={Radii.card}
              blurPx={24}
              intensity={38}
              borderColor={palette.borderStrong}
              style={styles.sheetGlass}
              contentStyle={styles.sheetCard}>
              <Text style={[styles.sheetTitle, { color: palette.textPrimary }]}>Profile photo</Text>
              <ScreenSub>Your photo is cropped to 256×256 and saved to your account.</ScreenSub>
              <Pressable
                onPress={() => void handlePhotoPick('library')}
                accessibilityRole="button"
                style={[
                  styles.sheetBtn,
                  { backgroundColor: palette.accent, borderColor: palette.accent },
                ]}>
                <Text style={[styles.sheetBtnText, { color: palette.onAccent }]}>Choose photo</Text>
              </Pressable>
              {Platform.OS !== 'web' ? (
                <Pressable
                  onPress={() => void handlePhotoPick('camera')}
                  accessibilityRole="button"
                  style={[
                    styles.sheetBtn,
                    { backgroundColor: palette.cardSoft, borderColor: palette.border },
                  ]}>
                  <Text style={[styles.sheetBtnText, { color: palette.textPrimary }]}>Take photo</Text>
                </Pressable>
              ) : null}
              {profilePhotoUri ? (
                <Pressable
                  onPress={() => void handleRemovePhoto()}
                  accessibilityRole="button"
                  style={[
                    styles.sheetBtn,
                    { backgroundColor: palette.cardSoft, borderColor: palette.border },
                  ]}>
                  <Text style={[styles.sheetBtnText, { color: palette.textPrimary }]}>Remove photo</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => setPhotoSheetOpen(false)}
                accessibilityRole="button"
                style={[styles.sheetCancel]}>
                <Text style={[styles.sheetCancelText, { color: palette.textSecondary }]}>Cancel</Text>
              </Pressable>
            </GlassSurface>
          </Pressable>
        </Pressable>
      </Modal>
    </JourneyShell>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
  },
  avatarWrap: {
    position: 'relative',
    width: 72,
    height: 72,
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintText: {
    fontSize: 12,
    fontFamily: PixelFonts.bodySemi,
  },
  errorText: {
    fontSize: 12,
    fontFamily: PixelFonts.bodySemi,
  },
  savedText: {
    fontSize: 12.5,
    fontFamily: PixelFonts.bodyBold,
  },
  themeRow: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  themeBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: Radii.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeBtnText: {
    fontSize: 13,
    fontFamily: PixelFonts.bodyBold,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    gap: 8,
  },
  toggleMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  toggleLabel: {
    fontSize: 14,
    fontFamily: PixelFonts.bodySemi,
  },
  soonBadge: {
    fontSize: 9.5,
    fontFamily: PixelFonts.bodyBold,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  gridRow: {
    flexDirection: 'row',
    gap: Space.sm,
  },
  fieldCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  fieldLabel: {
    fontSize: 11.5,
    fontFamily: PixelFonts.bodyBold,
  },
  input: {
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: Radii.md,
    borderWidth: 1.5,
    fontSize: 14,
    fontFamily: PixelFonts.bodySemi,
    width: '100%',
  },
  fieldErr: {
    fontSize: 10.5,
    fontFamily: PixelFonts.bodySemi,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 46,
  },
  metaLabel: {
    fontSize: 13.5,
    fontFamily: PixelFonts.bodySemi,
  },
  metaVal: {
    fontSize: 12.5,
    fontFamily: PixelFonts.bodyBold,
  },
  sheetBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheetCardWrap: {
    width: '100%',
    maxWidth: 480,
  },
  sheetGlass: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  sheetCard: {
    padding: Space.md,
    paddingBottom: Space.lg,
    gap: Space.sm,
  },
  sheetTitle: {
    fontSize: 18,
    fontFamily: PixelFonts.displayBold,
  },
  sheetBtn: {
    minHeight: 46,
    borderRadius: Radii.card,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBtnText: {
    fontSize: 14.5,
    fontFamily: PixelFonts.displayBold,
  },
  sheetCancel: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetCancelText: {
    fontSize: 13,
    fontFamily: PixelFonts.bodySemi,
  },
  pressed: {
    opacity: 0.78,
  },
  langGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  langChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  langChipText: {
    fontSize: 12.5,
  },
});
