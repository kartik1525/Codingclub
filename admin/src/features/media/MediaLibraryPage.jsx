import { useEffect, useState } from 'react';
import { Archive, CheckCircle2, LayoutGrid, List, RefreshCw, ShieldAlert, Trash2, Upload, XCircle } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { DataTable } from '../../components/data-display/DataTable.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { ConfirmDialog, EmptyState, ErrorState, InlineAlert, LoadingSkeleton } from '../../components/feedback/Feedback.jsx';
import { useToast } from '../../components/feedback/ToastProvider.jsx';
import { Button, Card, Input, Select } from '../../components/ui/Primitives.jsx';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsList, useCmsMutations } from '../../hooks/useCmsResource.js';
import { cmsApi } from '../../api/cms-api.js';
import { can } from '../../lib/permissions.js';

export default function MediaLibraryPage() {
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState('grid');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [uploadCategory, setUploadCategory] = useState('event');
  const [uploadAlt, setUploadAlt] = useState('');
  const [uploadCaption, setUploadCaption] = useState('');
  const [uploadCredit, setUploadCredit] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadResults, setUploadResults] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [refInfo, setRefInfo] = useState(null);

  const toast = useToast();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const { remove } = useCmsMutations('media');

  const page = Number(params.get('page') || 1);
  const search = params.get('search') || '';
  const category = params.get('category') || '';
  const verificationStatus = params.get('verificationStatus') || '';
  const storageLifecycle = params.get('storageLifecycle') || 'active';

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  const { data, isLoading, isError, error, refetch } = useCmsList('media', {
    page,
    limit: 24,
    ...(search ? { search } : {}),
    ...(category ? { category } : {}),
    ...(verificationStatus ? { verificationStatus } : {}),
    ...(storageLifecycle ? { storageLifecycle } : {}),
  });

  useEffect(() => {
    const urls = selectedFiles.map(file => ({ name: file.name, url: URL.createObjectURL(file) }));
    setPreviews(urls);
    return () => { urls.forEach(u => URL.revokeObjectURL(u.url)); };
  }, [selectedFiles]);

  const handleUpload = async () => {
    if (selectedFiles.length === 0) return;
    setUploading(true);
    setUploadResults(null);
    try {
      const res = await cmsApi.uploadMedia(
        selectedFiles,
        { category: uploadCategory, alt: uploadAlt, caption: uploadCaption, credit: uploadCredit },
        { permissions, actorEmail: auth?.administrator?.email },
      );
      setUploadResults(res);
      setSelectedFiles([]);
      setUploadAlt('');
      setUploadCaption('');
      toast?.pushToast({ title: 'Upload processed', tone: 'success' });
      await refetch();
    } catch (err) {
      toast?.pushToast({ title: 'Upload failed', message: err.message, tone: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const runMediaAction = async (item, act, body = {}) => {
    try {
      const res = await cmsApi.mediaAction(item._id, act, body, { permissions, actorEmail: auth?.administrator?.email });
      if (act === 'references') {
        setRefInfo(res);
      } else {
        toast?.pushToast({ title: `Media ${act} succeeded`, tone: 'success' });
        await refetch();
      }
    } catch (err) {
      toast?.pushToast({ title: 'Action failed', message: err.message, tone: 'error' });
    }
  };

  const items = data?.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Media Library"
        description="Upload, verify attribution, inspect references, and manage Cloudinary-backed assets."
        breadcrumbs={[{ label: 'Content Management' }, { label: 'Media Library' }]}
        actions={
          <div className="flex items-center gap-1.5">
            <Button variant={view === 'grid' ? 'primary' : 'secondary'} size="sm" onClick={() => setView('grid')}>
              <LayoutGrid size={14} /> Grid
            </Button>
            <Button variant={view === 'list' ? 'primary' : 'secondary'} size="sm" onClick={() => setView('list')}>
              <List size={14} /> List
            </Button>
          </div>
        }
      />

      {can(permissions, 'media:upload') && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-semibold text-ink">Upload images (JPEG, PNG, WebP, AVIF)</h2>
            <span className="text-xs text-muted">Uploaded assets start as pending verification & private until published.</span>
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              setSelectedFiles(Array.from(e.dataTransfer.files || []));
            }}
            className="rounded-md border-2 border-dashed border-border bg-raised p-4 text-center"
          >
            <input
              id="media-file-input"
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))}
              className="text-sm text-ink"
            />
            {previews.length > 0 && (
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {previews.map(p => (
                  <img key={p.url} src={p.url} alt={p.name} className="h-16 w-24 rounded border border-border object-cover" />
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select value={uploadCategory} onChange={(e) => setUploadCategory(e.target.value)} aria-label="Upload category">
              <option value="event">Event</option>
              <option value="gallery">Gallery</option>
              <option value="project">Project</option>
              <option value="team">Team</option>
              <option value="campus">Campus</option>
              <option value="branding">Branding</option>
              <option value="other">Other</option>
            </Select>
            <Input value={uploadAlt} onChange={(e) => setUploadAlt(e.target.value)} placeholder="Alternative text" />
            <Input value={uploadCaption} onChange={(e) => setUploadCaption(e.target.value)} placeholder="Caption" />
            <Input value={uploadCredit} onChange={(e) => setUploadCredit(e.target.value)} placeholder="Photographer / source" />
          </div>

          <div className="flex items-center gap-3">
            <Button onClick={handleUpload} disabled={uploading || selectedFiles.length === 0}>
              <Upload size={15} /> {uploading ? 'Processing upload…' : `Upload ${selectedFiles.length || ''} file(s)`}
            </Button>
            {uploadResults?.failedCount > 0 && (
              <span className="text-xs font-medium text-amber-700 dark:text-gold">
                {uploadResults.uploadedCount} uploaded · {uploadResults.failedCount} failed
              </span>
            )}
          </div>
        </Card>
      )}

      {refInfo && (
        <InlineAlert tone="info" title={`References for ${refInfo.mediaId}`}>
          Total: {refInfo.total} ({Object.entries(refInfo.references || {}).map(([k, v]) => `${k}: ${v}`).join(', ')})
        </InlineAlert>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Input
          type="search"
          value={search}
          onChange={(e) => updateParam('search', e.target.value)}
          placeholder="Search filename or caption…"
          className="w-64"
        />
        <Select value={category} onChange={(e) => updateParam('category', e.target.value)} className="w-36">
          <option value="">All categories</option>
          <option value="event">Event</option>
          <option value="gallery">Gallery</option>
          <option value="project">Project</option>
          <option value="team">Team</option>
          <option value="campus">Campus</option>
          <option value="branding">Branding</option>
        </Select>
        <Select value={verificationStatus} onChange={(e) => updateParam('verificationStatus', e.target.value)} className="w-40">
          <option value="">All verification</option>
          <option value="pending">Pending</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
          <option value="disputed">Disputed</option>
        </Select>
        <Select value={storageLifecycle} onChange={(e) => updateParam('storageLifecycle', e.target.value)} className="w-36">
          <option value="active">Active</option>
          <option value="archived">Archived</option>
          <option value="">All states</option>
        </Select>
      </div>

      {view === 'list' ? (
        <DataTable
          columns={[
            { key: 'name', label: 'Asset', render: (row) => row.displayName || row.originalFilename },
            { key: 'category', label: 'Category' },
            { key: 'dims', label: 'Dimensions', render: (row) => `${row.width || '?'}×${row.height || '?'}` },
            { key: 'verify', label: 'Verification', render: (row) => <StatusBadge status={row.verificationStatus} /> },
            { key: 'life', label: 'Lifecycle', render: (row) => <StatusBadge status={row.storageLifecycle} /> },
          ]}
          rows={items}
          isLoading={isLoading}
          isError={isError}
          errorMessage={error?.message}
          onRetry={refetch}
          pagination={data?.pagination}
          onPageChange={(p) => updateParam('page', String(p))}
        />
      ) : isLoading ? (
        <LoadingSkeleton lines={5} />
      ) : isError ? (
        <ErrorState message={error?.message} onRetry={refetch} />
      ) : items.length === 0 ? (
        <EmptyState title="No media assets match" description="Upload images or adjust your filters." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map(item => (
            <Card key={item._id} className="flex flex-col overflow-hidden p-0">
              <div className="aspect-video w-full bg-raised">
                {(item.thumbnailUrl || item.previewUrl || item.url) && (
                  <img src={item.thumbnailUrl || item.previewUrl || item.url} alt={item.alt || item.originalFilename} className="h-full w-full object-cover" loading="lazy" />
                )}
              </div>
              <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                <div className="space-y-1.5">
                  <p className="truncate text-sm font-semibold text-ink">{item.displayName || item.originalFilename}</p>
                  <p className="text-xs text-muted">{item.category} · {item.width || '?'}×{item.height || '?'} · {Math.round((item.sizeBytes || 0) / 1024)} KB</p>
                  <div className="flex flex-wrap gap-1.5">
                    <StatusBadge status={item.verificationStatus} />
                    <StatusBadge status={item.storageLifecycle} />
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 border-t border-border pt-2.5 text-xs">
                  <Button variant="ghost" size="sm" onClick={() => runMediaAction(item, 'references')}>Refs</Button>
                  {can(permissions, 'media:verify') && item.verificationStatus !== 'verified' && (
                    <Button variant="secondary" size="sm" onClick={() => runMediaAction(item, 'verify', { verificationStatus: 'verified', version: item.__v })}>
                      <CheckCircle2 size={13} /> Verify
                    </Button>
                  )}
                  {can(permissions, 'media:verify') && item.verificationStatus !== 'rejected' && (
                    <Button variant="ghost" size="sm" onClick={() => runMediaAction(item, 'verify', { verificationStatus: 'rejected', version: item.__v })}>
                      <XCircle size={13} /> Reject
                    </Button>
                  )}
                  {can(permissions, 'media:verify') && item.verificationStatus !== 'disputed' && (
                    <Button variant="ghost" size="sm" onClick={() => runMediaAction(item, 'verify', { verificationStatus: 'disputed', version: item.__v })}>
                      <ShieldAlert size={13} /> Disputed
                    </Button>
                  )}
                  {can(permissions, 'media:archive') && item.storageLifecycle === 'active' && (
                    <Button variant="ghost" size="sm" onClick={() => runMediaAction(item, 'archive', { version: item.__v })}>
                      <Archive size={13} /> Archive
                    </Button>
                  )}
                  {can(permissions, 'media:restore') && item.storageLifecycle === 'archived' && (
                    <Button variant="ghost" size="sm" onClick={() => runMediaAction(item, 'restore', { version: item.__v })}>
                      <RefreshCw size={13} /> Restore
                    </Button>
                  )}
                  {can(permissions, 'media:delete') && (
                    <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(item)}>
                      <Trash2 size={13} className="text-red-600" />
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        title="Delete media asset?"
        description="Deletion is blocked if any active draft, published snapshot, or historical revision references this asset."
        confirmLabel="Delete"
        isBusy={remove.isPending}
        onConfirm={async () => {
          try {
            await remove.mutateAsync({ id: confirmDelete._id, body: { version: confirmDelete.__v } });
            toast?.pushToast({ title: 'Media deleted', tone: 'success' });
          } catch (err) {
            toast?.pushToast({ title: 'Cannot delete media', message: err.message, tone: 'error' });
          } finally {
            setConfirmDelete(null);
          }
        }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
