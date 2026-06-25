import { Download, FileJson } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { mediaType } from '@/lib/media';
import { Model3D } from '@/components/Model3D';
import type { Asset } from '@/lib/api';

/** Full-size detail view for any asset — image, video, or audio. Shared by
 * Create, Explore, and Library so a tile click always opens the same viewer. */
export function MediaLightbox({ asset, onClose }: { asset: Asset | null; onClose: () => void }) {
  return (
    <Modal open={!!asset} onClose={onClose} className="max-w-3xl">
      {asset && (
        <div>
          <div className="grid place-items-center overflow-hidden rounded-xl bg-black">
            <MediaView asset={asset} />
          </div>
          <div className="mt-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-zinc-300">{asset.prompt || '—'}</p>
              <p className="mt-1 text-xs text-zinc-500">{asset.model}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              {asset.manifestUrl && (
                <a href={asset.manifestUrl} target="_blank" rel="noreferrer">
                  <Button size="sm" variant="ghost"><FileJson className="h-4 w-4" /> Workflow</Button>
                </a>
              )}
              <a href={asset.url} download>
                <Button size="sm" variant="secondary"><Download className="h-4 w-4" /> Save</Button>
              </a>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

function MediaView({ asset }: { asset: Asset }) {
  const type = mediaType(asset.url);
  if (type === 'video') {
    return <video src={asset.url} poster={asset.poster} controls autoPlay loop playsInline className="max-h-[70vh] w-full object-contain" />;
  }
  if (type === 'audio') {
    return (
      <div className="flex w-full flex-col items-center gap-4 p-8">
        {asset.poster && <img src={asset.poster} alt={asset.prompt} className="max-h-[40vh] rounded-lg object-contain" />}
        <audio src={asset.url} controls autoPlay className="w-full max-w-md" />
      </div>
    );
  }
  if (type === 'model') {
    return <div className="h-[70vh] w-full"><Model3D src={asset.url} /></div>;
  }
  return <img src={asset.url} alt={asset.prompt} className="max-h-[70vh] w-full object-contain" />;
}
