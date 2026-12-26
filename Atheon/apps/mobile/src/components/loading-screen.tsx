import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { PixelFonts, Space } from '@/constants/journey-theme';
import { useTheme } from '@/context/theme-context';

export function LoadingScreen({ label }: { label: string }) {
  const { palette } = useTheme();
  return (
    <View style={[styles.screen, { backgroundColor: palette.canvas }]} accessibilityState={{ busy: true }}>
      <ActivityIndicator size="large" color={palette.text} accessibilityLabel={label} />
      <Text accessibilityLiveRegion="polite" style={[styles.label, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Space.md, padding: Space.lg },
  label: { fontFamily: PixelFonts.displayBold, fontSize: 19, textAlign: 'center' },
});
