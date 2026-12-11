import { useEffect, useRef, useState } from 'react';
import { Check, ImagePlus, Search, X } from 'lucide-react';
import { LoadingSkeleton } from '../../components/feedback/Feedback.jsx';
import { Button, Input, Select } from '../../components/ui/Primitives.jsx';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';
import { useCmsList } from '../../hooks/useCmsResource.js';

export function MediaPicker({
  label = 'Select media',
  value,
  multiple = false,
  defaultCategory = '',
  onChange,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(defaultCategory);
  const dialogRef = useRef(null);

  const selectedIds = multiple
    ? (Array.isArray(value) ? value.map(String) : [])
    : (value ? [String(value)] : []);

  const { data, isLoading } = useCmsList('media', {
    page: 1,
    limit: 24,
    storageLifecycle: 'active',
    ...(search ? { search } : {}),
    ...(category ? { category } : {}),
  }, open);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const items = data?.data ?? [];

  const toggleItem = (id) => {
    if (!multiple) {
      onChange(id);
      setOpen(false);
      return;
    }
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter(x => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          <ImagePlus size={15} aria-hidden="true" /> {label}
        </Button>
        {selectedIds.length > 0 && (
          <span className="text-xs text-muted">
            {multiple ? `${selectedIds.length} selected` : `Media ID: ${selectedIds[0].slice(-6)}`}
          </span>
        )}
        {selectedIds.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => onChange(multiple ? [] : null)}>
            <X size={14} aria-hidden="true" /> Clear
          </Button>
        )}
      </div>

      <dialog
        ref={dialogRef}
        aria-label="Media library picker"
        onCancel={(e) => { e.preventDefault(); setOpen(false); }}
        className="w-full max-w-4xl rounded-lg border border-border bg-surface p-5 text-ink shadow-xl backdrop:bg-black/60"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
          <h2 className="font-display text-2xl font-semibold">Select media asset</h2>
          <button type="button" aria-label="Close media picker" onClick={() => setOpen(false)} className="p-1 text-muted hover:text-ink">
            <X size={18} />
          </button>
        </div>

        <div className="my-4 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[12rem]">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search filename or caption…" className="pl-9" />
          </div>
          <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-44">
            <option value="">All categories</option>
            <option value="event">Event</option>
            <option value="gallery">Gallery</option>
            <option value="project">Project</option>
            <option value="team">Team</option>
            <option value="campus">Campus</option>
            <option value="branding">Branding</option>
          </Select>
        </div>

        {isLoading ? (
          <LoadingSkeleton lines={4} />
        ) : (
          <div className="grid max-h-96 grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3 md:grid-cols-4">
            {items.map(item => {
              const isSelected = selectedIds.includes(String(item._id));
              return (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => toggleItem(String(item._id))}
                  className={`flex flex-col overflow-hidden rounded-md border text-left transition-colors ${
                    isSelected ? 'border-navy ring-2 ring-navy/30 dark:border-gold dark:ring-gold/30' : 'border-border hover:border-navy/50'
                  }`}
                >
                  <div className="relative aspect-video w-full bg-raised">
                    {(item.thumbnailUrl || item.previewUrl || item.url) && (
                      <img src={item.thumbnailUrl || item.previewUrl || item.url} alt={item.alt || item.originalFilename} className="h-full w-full object-cover" loading="lazy" />
                    )}
                    {isSelected && (
                      <span className="absolute right-1.5 top-1.5 rounded-full bg-navy p-1 text-white dark:bg-gold dark:text-navy">
                        <Check size={12} />
                      </span>
                    )}
                  </div>
                  <div className="space-y-1 p-2">
                    <p className="truncate text-xs font-medium text-ink">{item.displayName || item.originalFilename}</p>
                    <StatusBadge status={item.verificationStatus} />
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
          <Button variant="secondary" onClick={() => setOpen(false)}>Done</Button>
        </div>
      </dialog>
    </div>
  );
}
