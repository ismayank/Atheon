import { Image } from 'react-native';
import { useTheme } from '@/context/theme-context';

const marks = {
  emblem: {
    day: require('../../assets/brand/emblem-light.png'),
    night: require('../../assets/brand/emblem-dark.png'),
    aspectRatio: 400 / 249,
    width: 54,
  },
  wordmark: {
    day: require('../../assets/brand/wordmark-light.png'),
    night: require('../../assets/brand/wordmark-dark.png'),
    aspectRatio: 4,
    width: 160,
  },
};

export function BrandMark({ variant = 'emblem', width }: { variant?: keyof typeof marks; width?: number }) {
  const { mode } = useTheme();
  const mark = marks[variant];
  const renderWidth = width ?? mark.width;
  return (
    <Image
      accessible
      accessibilityRole="image"
      accessibilityLabel="Atheon"
      source={mark[mode]}
      resizeMode="contain"
      style={{ width: renderWidth, height: renderWidth / mark.aspectRatio, maxWidth: '100%' }}
    />
  );
}
