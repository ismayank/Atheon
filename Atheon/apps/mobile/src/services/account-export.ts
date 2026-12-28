export type AccountExport = { version: 1; exportedAt: string; account: { id: string } };

type ExportDirectory = {
  createFile(name: string, mime: string): { write(contents: string): Promise<void>; delete(): void };
};

export async function writeAccountJson(
  pickDirectory: () => Promise<ExportDirectory>, verifyOwner: () => void,
  filename: string, json: string,
) {
  const directory = await pickDirectory();
  verifyOwner();
  const file = directory.createFile(filename, 'application/json');
  try {
    await file.write(json);
  } catch (error) {
    try { file.delete(); } catch { /* The directory may no longer be writable. */ }
    throw error;
  }
}

export function encodeAccountExport(data: AccountExport, owner: string) {
  if (!data || data.version !== 1 || data.account?.id !== owner || !data.exportedAt) {
    throw new Error('Could not verify this account export.');
  }
  return JSON.stringify(data, null, 2);
}

export function downloadAccountJson(filename: string, json: string) {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const link = document.createElement('a');
  try {
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
