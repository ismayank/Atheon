import React from 'react';
import Svg, { Rect } from 'react-native-svg';

import { useTheme } from '@/context/theme-context';

export type PixelIconName =
  | 'steps'
  | 'water'
  | 'sleep'
  | 'protein'
  | 'calories'
  | 'streak'
  | 'workout'
  | 'readiness'
  | 'xp'
  | 'completed';

/**
 * Original minimal 16x16 pixel-art grids.
 * '#' = solid pixel, '=' = dynamic fill area (water droplet vertical fill, battery horizontal fill).
 */
const GRIDS: Record<PixelIconName, readonly string[]> = {
  // Sneaker (side profile)
  steps: [
    '................',
    '................',
    '................',
    '....##..........',
    '....###.........',
    '....####........',
    '....#.##.#......',
    '....#..#####....',
    '...##....#####..',
    '..###......####.',
    '..#############.',
    '..#############.',
    '..##.#.#.#.#.##.',
    '...###########..',
    '................',
    '................',
  ],
  // Droplet (fillable bottom-to-top)
  water: [
    '................',
    '.......##.......',
    '......####......',
    '......#==#......',
    '.....#====#.....',
    '....#======#....',
    '....#======#....',
    '...#========#...',
    '...#========#...',
    '...#========#...',
    '...#========#...',
    '....#======#....',
    '....#======#....',
    '.....######.....',
    '................',
    '................',
  ],
  // Crescent moon
  sleep: [
    '................',
    '......####......',
    '....######......',
    '...#####........',
    '..####..........',
    '..####..........',
    '.#####..........',
    '.#####..........',
    '.#####..........',
    '.######.........',
    '..#######...#...',
    '..##########....',
    '...########.....',
    '....######......',
    '................',
    '................',
  ],
  // Egg (clean silhouette)
  protein: [
    '................',
    '......####......',
    '.....######.....',
    '....##....##....',
    '....#..##..#....',
    '...##.#..#.##...',
    '...##......##...',
    '...##......##...',
    '...##......##...',
    '...##......##...',
    '...##......##...',
    '....##....##....',
    '....###..###....',
    '.....######.....',
    '................',
    '................',
  ],
  // Minimal flame
  calories: [
    '................',
    '........#.......',
    '.......##.......',
    '......###.......',
    '.....####.#.....',
    '....#####.##....',
    '....####..###...',
    '...#####..###...',
    '...#####..###...',
    '...####..####...',
    '...###..#####...',
    '....##..####....',
    '....########....',
    '.....######.....',
    '................',
    '................',
  ],
  // Lightning bolt
  streak: [
    '................',
    '........###.....',
    '.......###......',
    '......###.......',
    '.....###........',
    '....###.........',
    '...##########...',
    '........###.....',
    '.......###......',
    '......###.......',
    '.....###........',
    '....###.........',
    '...###..........',
    '...#............',
    '................',
    '................',
  ],
  // Minimal dumbbell
  workout: [
    '................',
    '................',
    '................',
    '..##........##..',
    '.###........###.',
    '.###........###.',
    '.###........###.',
    '.##############.',
    '.##############.',
    '.###........###.',
    '.###........###.',
    '.###........###.',
    '..##........##..',
    '................',
    '................',
    '................',
  ],
  // Battery (fillable left-to-right)
  readiness: [
    '................',
    '................',
    '................',
    '.############...',
    '.#==========#...',
    '.#==========###.',
    '.#==========###.',
    '.#==========###.',
    '.#==========###.',
    '.#==========###.',
    '.#==========#...',
    '.############...',
    '................',
    '................',
    '................',
    '................',
  ],
  // Geometric diamond (XP)
  xp: [
    '................',
    '.......##.......',
    '......####......',
    '.....######.....',
    '....###..###....',
    '...###.##.###...',
    '..###.####.###..',
    '..###.####.###..',
    '...###.##.###...',
    '....###..###....',
    '.....######.....',
    '......####......',
    '.......##.......',
    '................',
    '................',
    '................',
  ],
  // Minimal flag (completed)
  completed: [
    '................',
    '...#............',
    '...#########....',
    '...##########...',
    '...##.....###...',
    '...##...####....',
    '...#########....',
    '...##...........',
    '...##...........',
    '...##...........',
    '...##...........',
    '...##...........',
    '...##...........',
    '..####..........',
    '................',
    '................',
  ],
};

function getBounds(grid: readonly string[], target: string) {
  let minX = 16;
  let maxX = -1;
  let minY = 16;
  let maxY = -1;
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      if (row[x] === target) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return { minX, maxX, minY, maxY };
}

/**
 * Reusable single-colour 16x16 pixel-art SVG icon using theme tokens.
 * Supports dynamic `fill` (0..1) on `water` (bottom-to-top) and `readiness` (left-to-right).
 */
export function PixelIcon({
  name,
  size = 16,
  color,
  fill = 1,
}: {
  name: PixelIconName;
  size?: number;
  color?: string;
  fill?: number;
}) {
  const { palette } = useTheme();
  const tokenColor = color ?? palette.textPrimary;
  const grid = GRIDS[name];
  const clampedFill = Math.max(0, Math.min(1, fill));
  const bounds = name === 'water' || name === 'readiness' ? getBounds(grid, '=') : null;

  const rects: React.ReactElement[] = [];
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '#') {
        rects.push(
          <Rect
            key={`${x}-${y}`}
            x={x}
            y={y}
            width={1.02}
            height={1.02}
            fill={tokenColor}
          />,
        );
      } else if (ch === '=' && bounds) {
        let isFilled = false;
        if (name === 'water') {
          const totalRows = bounds.maxY - bounds.minY + 1;
          const filledRows = Math.round(clampedFill * totalRows);
          isFilled = y > bounds.maxY - filledRows;
        } else if (name === 'readiness') {
          const totalCols = bounds.maxX - bounds.minX + 1;
          const filledCols = Math.round(clampedFill * totalCols);
          isFilled = x < bounds.minX + filledCols;
        }
        rects.push(
          <Rect
            key={`${x}-${y}`}
            x={x}
            y={y}
            width={1.02}
            height={1.02}
            fill={tokenColor}
            fillOpacity={isFilled ? 1 : 0.16}
          />,
        );
      }
    }
  }

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      accessibilityRole="image"
      accessibilityLabel={name}>
      {rects}
    </Svg>
  );
}
