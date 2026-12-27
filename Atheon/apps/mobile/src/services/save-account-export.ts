import { Platform } from 'react-native';
import { API_BASE_URL, apiFetch, currentApiSession } from './api-hooks';
import { downloadAccountJson, encodeAccountExport, writeAccountJson } from './account-export';

export async function saveAccountExport(owner: string, token: string) {
  const verifyOwner = () => {
    if (currentApiSession()?.user.id !== owner) throw new Error('Account changed. Export cancelled.');
  };
  verifyOwner();
  const res = await apiFetch(`${API_BASE_URL}/profile/export`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Could not export your records. Check your connection and try again.');
  const json = encodeAccountExport(await res.json(), owner);
  verifyOwner();
  const filename = `atheon-account-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  if (Platform.OS === 'web') {
    downloadAccountJson(filename, json);
    return 'Download requested. Check your browser’s downloads.';
  }
  const { Directory } = await import('expo-file-system');
  await writeAccountJson(() => Directory.pickDirectoryAsync(), verifyOwner, filename, json);
  return `Saved ${filename} in the selected folder.`;
}
