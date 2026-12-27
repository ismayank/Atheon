import React, { useEffect, useState } from 'react';
import { Platform, Text } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { ScreenCard, ScreenChip, ScreenLabel, ScreenSub } from './journey-ui';
import { useTheme } from '@/context/theme-context';
import { referencePlansApi } from '@/services/api-hooks';
import { sarvamAi, type SarvamLanguageCode } from '@/services/sarvam-ai';

export function ReferencePlans({ token, language }: { token: string; language: SarvamLanguageCode }) {
  const { palette } = useTheme();
  const [plans, setPlans] = useState<Awaited<ReturnType<typeof referencePlansApi.list>>>([]);
  const [revision, refresh] = useState(0);
  const [listError, setListError] = useState('');
  const [draft, setDraft] = useState<{ jobId: string; text: string; name: string } | null>(null);
  const [open, setOpen] = useState<{ text: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  useEffect(() => {
    let current = true;
    referencePlansApi.list(token).then(rows => {
      if (current) { setPlans(rows); setListError(''); }
    }).catch((e: Error) => { if (current) setListError(e.message); });
    return () => { current = false; };
  }, [token, revision]);

  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try { await task(); }
    catch (e) { setStatus(e instanceof Error ? e.message : 'Could not complete the plan request.'); }
    finally { setBusy(false); }
  }
  async function pick() {
    const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, base64: false });
    if (result.canceled) return;
    const asset = result.assets[0];
    try {
      if ((asset.size ?? 0) > 10 * 1024 * 1024) throw new Error('Choose a PDF no larger than 10 MiB.');
      let data: string;
      if (asset.file) {
        const file = asset.file;
        data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Could not read the selected PDF.'));
          reader.readAsDataURL(file);
        });
      } else {
        const { File } = await import('expo-file-system');
        data = await new File(asset.uri).base64();
      }
      setStatus('Extracting your plan...');
      const result = await sarvamAi.parsePlanPdf(data, language, token);
      if (result.error || !result.jobId || !result.markdown) throw new Error(result.error || 'No plan text returned.');
      setOpen(null);
      setDraft({ name: asset.name, jobId: result.jobId, text: result.markdown });
      setStatus('Review the extracted text, then confirm to save it to your account.');
    } finally {
      if (Platform.OS === 'web' && asset.uri.startsWith('blob:')) URL.revokeObjectURL(asset.uri);
    }
  }
  return <ScreenCard style={{ gap: 8 }}>
    <ScreenLabel>Diet and gym plan references</ScreenLabel>
    <ScreenSub>Your PDF is sent to Sarvam for text extraction. Confirm to save the text as a reference, not as logged meals, workouts, or targets.</ScreenSub>
    <ScreenChip label="Upload PDF" active onPress={() => void run(pick)} />
    {status ? <ScreenSub>{status}</ScreenSub> : null}
    {draft ? <>
      <ScreenLabel>{draft.name}</ScreenLabel>
      <Text selectable style={{ color: palette.text }}>{draft.text}</Text>
      <ScreenChip label="Confirm and save plan" active onPress={() => void run(async () => {
        const saved = await referencePlansApi.save(token, draft);
        setOpen({ name: saved.name, text: draft.text }); setDraft(null);
        setStatus('Saved to your account under Saved plans.'); refresh(n => n + 1);
      })} />
      <ScreenChip label="Discard preview" onPress={() => { if (!busy) { setDraft(null); setStatus(''); } }} />
    </> : null}
    <ScreenLabel>Saved plans</ScreenLabel>
    {listError ? <><ScreenSub>{listError}</ScreenSub><ScreenChip label="Retry saved plans" onPress={() => refresh(n => n + 1)} /></> : null}
    {plans.map(plan => <ScreenChip key={plan.id} label={plan.name} onPress={() => void run(async () => {
      setOpen(await referencePlansApi.open(token, plan.id)); setStatus('');
    })} />)}
    {open ? <><ScreenLabel>{open.name}</ScreenLabel><Text selectable style={{ color: palette.text }}>{open.text}</Text>
      <ScreenChip label="Close reference" onPress={() => setOpen(null)} /></> : null}
  </ScreenCard>;
}
