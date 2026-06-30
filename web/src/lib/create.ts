import type { GenKind } from '@/data/catalog';

export type CreateTab = GenKind;

const VALID_TABS: CreateTab[] = ['image', 'video', 'speak', 'music', 'edit', 'threed', 'vision', 'enhance', 'faceswap'];

export function isCreateTab(value: string | null | undefined): value is CreateTab {
  return !!value && VALID_TABS.includes(value as CreateTab);
}

export function normalizeCreateTab(value: string | null | undefined): CreateTab {
  return isCreateTab(value) ? value : 'image';
}

export function showsUpload(tab: CreateTab): boolean {
  return tab !== 'image' && tab !== 'music';
}

export function requiresUpload(tab: CreateTab): boolean {
  return tab === 'speak' || tab === 'vision' || tab === 'edit' || tab === 'enhance' || tab === 'faceswap';
}

export function canGenerateCreateTab({
  tab,
  busy,
  prompt,
  hasPreset,
  hasUpload,
  hasSourceUpload = false,
}: {
  tab: CreateTab;
  busy: boolean;
  prompt: string;
  hasPreset: boolean;
  hasUpload: boolean;
  hasSourceUpload?: boolean;
}): boolean {
  if (busy) return false;
  if ((tab === 'speak' || tab === 'vision') && !hasUpload) return false;
  if (tab === 'edit' && !hasUpload) return false;
  if (tab === 'enhance' && !hasUpload) return false;
  if (tab === 'faceswap' && (!hasUpload || !hasSourceUpload)) return false; // source face + target image

  const hasPrompt = prompt.trim().length > 0;
  if (tab === 'enhance') return hasUpload;
  if (tab === 'vision') return hasPrompt || hasPreset;
  if (tab === 'speak') return hasPrompt;
  if (tab === 'faceswap') return hasUpload && hasSourceUpload;
  return hasPrompt || hasPreset;
}
