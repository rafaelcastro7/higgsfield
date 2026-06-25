import type { GenKind } from '@/data/catalog';

export type CreateTab = GenKind;

const VALID_TABS: CreateTab[] = ['image', 'video', 'speak', 'music', 'edit', 'threed', 'vision', 'enhance'];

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
  return tab === 'speak' || tab === 'vision' || tab === 'edit' || tab === 'enhance';
}

export function canGenerateCreateTab({
  tab,
  busy,
  prompt,
  hasPreset,
  hasUpload,
}: {
  tab: CreateTab;
  busy: boolean;
  prompt: string;
  hasPreset: boolean;
  hasUpload: boolean;
}): boolean {
  if (busy) return false;
  if ((tab === 'speak' || tab === 'vision') && !hasUpload) return false;
  if (tab === 'edit' && !hasUpload) return false;
  if (tab === 'enhance' && !hasUpload) return false;

  const hasPrompt = prompt.trim().length > 0;
  if (tab === 'enhance') return hasUpload; // prompt is optional for enhance
  if (tab === 'vision') return hasPrompt || hasPreset;
  if (tab === 'speak') return hasPrompt;
  return hasPrompt || hasPreset;
}
