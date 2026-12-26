import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandMark } from '@/components/brand-mark';
import { PixelFonts, Space } from '@/constants/journey-theme';
import { useTheme } from '@/context/theme-context';

export function LoadingScreen({ label }: { label: string }) {
  const { palette } = useTheme();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: palette.canvas }]} accessibilityState={{ busy: true }}>
      <BrandMark variant="wordmark" />
      <ActivityIndicator size="small" color={palette.grass} />
      <Text accessibilityLiveRegion="polite" style={[styles.label, { color: palette.text }]}>{label}</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Space.md, padding: Space.lg },
  label: { fontFamily: PixelFonts.displayBold, fontSize: 19, textAlign: 'center' },
});
