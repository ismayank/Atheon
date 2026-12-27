import React from 'react';
import { RefreshControlProps, ScrollView, StyleSheet } from 'react-native';

import { Space } from '@/constants/journey-theme';

/**
 * Lightweight content-only scroll container.
 * Header, sub-pills, FAB, ambient blobs, and bottom tab bar live persistently in _layout.tsx
 * so switching tabs/pages is instant and glass refracts the soft blobs underneath.
 */
export function JourneyShell({
  stepNumber,
  refreshControl,
  children,
}: {
  stepNumber: string;
  backgroundColor?: string;
  dark?: boolean;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  children: React.ReactNode;
}) {
  const isAuth = stepNumber === '01';

  return (
    <ScrollView
      style={[styles.scroll, { backgroundColor: 'transparent' }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: isAuth ? 28 : Space.md },
      ]}
      refreshControl={refreshControl}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: Space.md,
    paddingBottom: 140,
    gap: Space.sm + 4,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
});
