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
import { DeleteAccount } from '@/components/delete-account';
import { ProfileReminders } from '@/components/profile-reminders';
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
import { saveAccountExport } from '@/services/save-account-export';
import { formatMeasure, measurementField } from '@/services/display-units';
import { currentApiSession } from '@/services/api-hooks';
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
  const { authUser, onboarding } = useJourney();
  const system = onboarding.draft.settings.unitSystem;
  return <AccountProfile key={`${authUser?.id}:${system}`} system={system} />;
}

function AccountProfile({ system }: { system: 'METRIC' | 'IMPERIAL' }) {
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
    authTokens,
    goal,
    targets,
    logout,
    logoutAll,
    healthConnect,
    micEnabled,
    profilePhotoUri,
    saveProfilePhoto,
    profileDetails,
    saveProfileDetails,
    appLanguage,
    setAppLanguage,
  } = useJourney();
  const { showToast } = useRewards();
  const { t, font } = useT();

  const [draft, setDraft] = useState<Partial<ProfileDetails>>({});
  const displayName =
    draft.displayName ?? (authUser?.displayName || profileDetails.displayName);
  const age = draft.age ?? profileDetails.age;
  const height = measurementField(profileDetails.heightCm, draft.heightCm, 'length', system);
  const weight = measurementField(profileDetails.weightKg, draft.weightKg, 'weight', system);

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
  const [revoking, setRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState('');

  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');

  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState('');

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
    const heightNum = height.canonical;
    const weightNum = weight.canonical;

    if (!cleanName) errors.displayName = 'Enter your name';
    else if (cleanName.length > 40) errors.displayName = 'Max 40 characters';

    if (!age.trim() || !Number.isInteger(ageNum) || ageNum < 13 || ageNum > 120) {
      errors.age = '13–120 yrs';
    }
    if (
      !Number.isFinite(heightNum) ||
      heightNum < 100 ||
      heightNum > 250
    ) {
      errors.heightCm = `${formatMeasure(100, 'length', system)} – ${formatMeasure(250, 'length', system)}`;
    }
    if (
      !Number.isFinite(weightNum) ||
      weightNum < 25 ||
      weightNum > 300
    ) {
      errors.weightKg = `${formatMeasure(25, 'weight', system)} – ${formatMeasure(300, 'weight', system)}`;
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
        heightCm: String(heightNum),
        weightKg: String(weightNum),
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

  const handleExport = async () => {
    if (!authUser || !authTokens || exporting) return;
    setExporting(true);
    setExportStatus('');
    try {
      setExportStatus(await saveAccountExport(authUser.id, authTokens.accessToken));
    } catch (e) {
      setExportStatus(e instanceof Error ? e.message : 'Could not export your records.');
    } finally {
      setExporting(false);
    }
  };

  const handleSignOutAll = () => {
    const message = 'Sign out everywhere and clear the offline cache on this device? Device-only data may be lost, but your account records remain. Other devices must sign in again when their current access token expires.';
    const run = async () => {
      setRevoking(true);
      setRevokeError('');
      try {
        if (currentApiSession()?.user.id !== authUser?.id) throw new Error('Account changed.');
        await logoutAll();
        router.replace('/');
      }
      catch (e) { setRevokeError(e instanceof Error ? e.message : 'Could not sign out all devices. Try again.'); }
      finally { setRevoking(false); }
    };
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void run();
    } else {
      Alert.alert('Sign out of all devices?', message, [
        { text: 'Cancel', style: 'cancel' }, { text: 'Sign out all devices', style: 'destructive', onPress: run },
      ]);
    }
  };

  const handleSignOut = (clearDevice: boolean) => {
    const title = clearDevice ? 'Clear device data and sign out?' : 'Sign out?';
    const message = clearDevice
      ? 'Clear the Atheon offline cache for all users on this device and sign out? Local drafts and device-only rewards may be lost. Your account, server records, and any exported files will remain.'
      : 'Sign out of this device? Atheon will also try to clear its local cache. Your server account will remain.';
    const run = async () => {
      setRevoking(true);
      setRevokeError('');
      try {
        if (currentApiSession()?.user.id !== authUser?.id) throw new Error('Account changed.');
        if (clearDevice) await offlineStorage.clearAllStrict();
        if (currentApiSession()?.user.id !== authUser?.id) throw new Error('Account changed.');
        await logout();
        router.replace('/');
      } catch {
        setRevokeError(clearDevice
          ? 'Could not finish clearing this device. Please try again.'
          : 'Could not finish signing out. Please try again.');
      } finally {
        setRevoking(false);
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm(message)) void run();
      return;
    }
    Alert.alert(
      title,
      message,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: clearDevice ? 'Clear and sign out' : 'Sign out', style: 'destructive', onPress: run },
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
            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>Height ({height.unit})</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: palette.background,
                  borderColor: fieldErrors.heightCm ? palette.accent : palette.border,
                  color: palette.textPrimary,
                },
              ]}
              value={height.text}
              onChangeText={(v) => updateDraft({ heightCm: v.replace(/[^0-9.]/g, '') })}
              placeholder={system === 'IMPERIAL' ? '69.3' : '176'}
              placeholderTextColor={
                mode === 'day'
                  ? 'rgba(17, 24, 39, 0.18)'
                  : 'rgba(255, 255, 255, 0.18)'
              }
              keyboardType="decimal-pad"
              maxLength={7}
              accessibilityLabel={system === 'IMPERIAL' ? 'Height in inches' : 'Height in centimetres'}
            />
            {fieldErrors.heightCm ? (
              <Text style={[styles.fieldErr, { color: palette.accent }]}>
                {fieldErrors.heightCm}
              </Text>
            ) : null}
          </View>

          <View style={styles.fieldCol}>
            <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>Weight ({weight.unit})</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: palette.background,
                  borderColor: fieldErrors.weightKg ? palette.accent : palette.border,
                  color: palette.textPrimary,
                },
              ]}
              value={weight.text}
              onChangeText={(v) => updateDraft({ weightKg: v.replace(/[^0-9.]/g, '') })}
              placeholder={system === 'IMPERIAL' ? '159' : '72'}
              placeholderTextColor={
                mode === 'day'
                  ? 'rgba(17, 24, 39, 0.18)'
                  : 'rgba(255, 255, 255, 0.18)'
              }
              keyboardType="decimal-pad"
              maxLength={7}
              accessibilityLabel={system === 'IMPERIAL' ? 'Weight in pounds' : 'Weight in kilograms'}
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

      <ProfileReminders key={authUser?.id} owner={authUser?.id} disabled={revoking} />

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
      <ScreenSub>Export your stored profile, fitness records, and coach history as JSON. This file contains private health information. It excludes device-only data and provider voice assets.</ScreenSub>
      <GameButton label={exporting ? 'Exporting…' : 'Export account records'} tone="neutral" disabled={!authTokens || exporting || revoking} onPress={handleExport} />
      {exportStatus ? <Text accessibilityLiveRegion="polite" style={{ color: palette.text }}>{exportStatus}</Text> : null}
      <ScreenSub>Clearing this device does not delete your account or server records.</ScreenSub>
      <GameButton label="Clear device cache & sign out" tone="neutral" disabled={exporting || revoking} onPress={() => handleSignOut(true)} />
      <GameButton label="Sign out" tone="neutral" disabled={exporting || revoking} onPress={() => handleSignOut(false)} />
      <GameButton label="Sign out of all devices" tone="neutral" disabled={exporting || revoking} onPress={handleSignOutAll} />
      {revokeError ? <Text accessibilityRole="alert" style={{ color: palette.text }}>{revokeError}</Text> : null}
      <DeleteAccount key={`delete-${authUser?.id}`} disabled={exporting || revoking} setBusy={setRevoking} />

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
