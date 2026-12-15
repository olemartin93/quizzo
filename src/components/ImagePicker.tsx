import { createPortal } from 'react-dom';
import { useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent, type DragEvent, type FormEvent } from 'react';
import { Button } from './Button.tsx';
import { ErrorBanner } from './PageShell.tsx';
import { compressImage, downloadImage, ImageError } from '../lib/images.ts';
import { PROVIDER_NAMES, searchImages, type ImageProvider, type ImageResult } from '../lib/imageSearch.ts';
import { cn } from '../lib/cn.ts';
import type { QuizImage } from '../game/types.ts';

interface ImagePickerProps {
  /** Pre-filled search, e.g. the question text. */
  initialQuery?: string;
  onPick: (image: QuizImage) => void;
  onClose: () => void;
}

type Tab = 'search' | 'upload';

type SearchState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; provider: ImageProvider; results: ImageResult[]; page: number; note: string | null; hasMore: boolean }
  | { status: 'error'; error: string };

const errorMessage = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);

/** Dialog for adding a picture to a question: search free image libraries or upload your own. */
export function ImagePicker({ initialQuery = '', onPick, onClose }: ImagePickerProps) {
  const [tab, setTab] = useState<Tab>('search');
  const [query, setQuery] = useState(initialQuery);
  const [provider, setProvider] = useState<ImageProvider>('openverse');
  const [search, setSearch] = useState<SearchState>({ status: 'idle' });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const previous = document.activeElement;
    return () => {
      window.removeEventListener('keydown', onKey);
      abortRef.current?.abort();
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [onClose]);

  async function runSearch(page: number, preferred: ImageProvider = provider) {
    const q = query.trim();
    if (!q) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setError(null);
    if (page === 1) setSearch({ status: 'loading' });
    try {
      const outcome = await searchImages(q, preferred, page, controller.signal);
      setSearch((prev) => ({
        status: 'done',
        provider: outcome.provider,
        results: page > 1 && prev.status === 'done' ? [...prev.results, ...outcome.results] : outcome.results,
        page,
        hasMore: outcome.results.length >= 20,
        note: outcome.fallbackReason ? `${outcome.fallbackReason} Showing ${PROVIDER_NAMES[outcome.provider]} results instead.` : null,
      }));
      if (outcome.provider !== preferred) setProvider(outcome.provider);
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setSearch({ status: 'error', error: errorMessage(e, 'Image search failed.') });
    }
  }

  async function pickResult(result: ImageResult) {
    if (busyId) return;
    setBusyId(result.id);
    setError(null);
    const credit = { author: result.author, license: result.license, provider: PROVIDER_NAMES[result.provider], sourceUrl: result.sourceUrl };
    const alt = result.title.slice(0, 200);
    // Prefer a downloaded, compressed copy so the quiz is self-contained; fall
    // back to linking the image if its host doesn't allow downloads.
    for (const url of result.downloadUrls) {
      try {
        onPick({ src: await downloadImage(url), alt, credit });
        return;
      } catch {
        // try the next URL
      }
    }
    const link = result.downloadUrls.at(-1);
    setBusyId(null);
    if (link) onPick({ src: link, alt, credit });
    else setError("Couldn't get that image. Try another one.");
  }

  async function addFile(file: File | null | undefined) {
    if (!file) return;
    setError(null);
    setBusyId('upload');
    try {
      onPick({ src: await compressImage(file), alt: file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').slice(0, 200), credit: null });
    } catch (e) {
      setError(e instanceof ImageError ? e.message : 'Could not use that image.');
      setBusyId(null);
    }
  }

  const onPaste = (event: ClipboardEvent) => {
    const file = [...event.clipboardData.files].find((f) => f.type.startsWith('image/'));
    if (file) {
      event.preventDefault();
      void addFile(file);
    }
  };

  // Portal: the picker is opened from inside the quiz editor's <form>, and its
  // own search form must never submit (or bubble into) that one.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="image-picker-title"
        onPaste={onPaste}
        className="flex max-h-[92dvh] w-full max-w-3xl animate-slide-up flex-col gap-4 rounded-t-[2rem] border border-white/10 bg-night-800 p-5 shadow-2xl sm:rounded-[2rem]"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="image-picker-title" className="text-2xl font-black">
            Add an image
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-10 place-items-center rounded-xl bg-white/10 text-xl hover:bg-white/20">
            ✕
          </button>
        </div>

        <div role="tablist" className="flex gap-2">
          {(
            [
              ['search', '🔎 Search free images'],
              ['upload', '📁 Upload'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cn('rounded-xl px-4 py-2 font-bold transition', tab === id ? 'bg-white text-night-900' : 'bg-white/10 hover:bg-white/20')}
            >
              {label}
            </button>
          ))}
        </div>

        {error && <ErrorBanner>{error}</ErrorBanner>}

        {tab === 'search' ? (
          <div role="tabpanel" className="flex min-h-0 flex-1 flex-col gap-3">
            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                e.stopPropagation();
                void runSearch(1);
              }}
            >
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Eiffel Tower"
                aria-label="Search images"
                maxLength={100}
                autoFocus
                className="min-w-0 flex-1 rounded-2xl bg-white px-4 py-3 font-bold text-night-900"
              />
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as ImageProvider)}
                aria-label="Image library"
                className="rounded-2xl bg-white/10 px-3 py-3 font-bold"
              >
                {(Object.keys(PROVIDER_NAMES) as ImageProvider[]).map((p) => (
                  <option key={p} value={p} className="text-night-900">
                    {PROVIDER_NAMES[p]}
                  </option>
                ))}
              </select>
              <Button type="submit" disabled={!query.trim() || search.status === 'loading'}>
                Search
              </Button>
            </form>

            <div className="min-h-48 overflow-y-auto">
              {search.status === 'idle' && <p className="py-8 text-center text-white/50">Search openly licensed photos and illustrations — no account needed.</p>}
              {search.status === 'loading' && <p className="animate-pulse py-8 text-center text-white/60">Searching…</p>}
              {search.status === 'error' && <ErrorBanner>{search.error}</ErrorBanner>}
              {search.status === 'done' && (
                <>
                  {search.note && <p className="mb-2 rounded-xl bg-amber-400/10 px-3 py-2 text-sm text-amber-100">{search.note}</p>}
                  {search.results.length === 0 ? (
                    <p className="py-8 text-center text-white/60">No images found. Try different words.</p>
                  ) : (
                    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Image results">
                      {search.results.map((result) => (
                        <li key={result.id}>
                          <button
                            type="button"
                            onClick={() => void pickResult(result)}
                            disabled={busyId !== null}
                            aria-label={`Use image: ${result.title || 'untitled'}`}
                            className="group relative block aspect-square w-full overflow-hidden rounded-xl bg-white/5 ring-brand-400 transition hover:ring-4 disabled:opacity-60"
                          >
                            <img src={result.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" />
                            <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-2 py-1 text-left text-xs">{result.license || result.title}</span>
                            {busyId === result.id && <span className="absolute inset-0 grid animate-pulse place-items-center bg-black/60 font-bold">Adding…</span>}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {search.hasMore && (
                    <div className="mt-3 flex justify-center">
                      <Button variant="ghost" size="sm" onClick={() => void runSearch(search.page + 1, search.provider)}>
                        More results
                      </Button>
                    </div>
                  )}
                  <p className="mt-3 text-center text-xs text-white/40">
                    Images from {PROVIDER_NAMES[search.provider]} are openly licensed; the author and licence are saved with the quiz and shown with the image.
                  </p>
                </>
              )}
            </div>
          </div>
        ) : (
          <div role="tabpanel">
            <UploadZone busy={busyId === 'upload'} onFile={(file) => void addFile(file)} />
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

function UploadZone({ busy, onFile }: { busy: boolean; onFile: (file: File | undefined) => void }) {
  const [dragging, setDragging] = useState(false);
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    onFile([...event.dataTransfer.files].find((f) => f.type.startsWith('image/')));
  };
  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={cn(
        'flex min-h-56 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition',
        dragging ? 'border-brand-400 bg-brand-500/10' : 'border-white/20 hover:border-white/40 hover:bg-white/5',
      )}
    >
      <span className="text-5xl">{busy ? '⏳' : '🖼️'}</span>
      <span className="font-display text-lg font-black">{busy ? 'Preparing image…' : 'Choose a picture, drop it here, or paste it'}</span>
      <span className="text-sm text-white/50">JPG, PNG, WebP or GIF · resized automatically to keep quizzes small</span>
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label="Upload image"
        disabled={busy}
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          onFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </label>
  );
}
