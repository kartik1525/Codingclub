import { useEffect, useState } from 'react';
import { ArrowLeft, Eye, Plus, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { InlineAlert, LoadingSkeleton, Modal } from '../../components/feedback/Feedback.jsx';
import { useToast } from '../../components/feedback/ToastProvider.jsx';
import { FormField } from '../../components/forms/FormField.jsx';
import { Badge, Button, Card, Input, Select, Textarea } from '../../components/ui/Primitives.jsx';
import { StatusBadge } from '../../components/ui/StatusBadge.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsDetail, useCmsList, useCmsMutations } from '../../hooks/useCmsResource.js';
import { useDriveReviewers, useRecruitmentMutations } from '../../hooks/useRecruitment.js';
import { can } from '../../lib/permissions.js';

const FIELD_TYPES = ['short_text', 'long_text', 'number', 'single_select', 'multi_select', 'dropdown', 'checkbox', 'url'];
const CAPABILITIES = ['view', 'review', 'evaluate', 'shortlist', 'interview', 'decide', 'export', 'manage'];

export default function RecruitmentDriveEditorPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const toast = useToast();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const canManage = can(permissions, 'recruitment:manage');
  const canPublish = can(permissions, 'recruitment:publish');
  const canAssignReviewers = can(permissions, 'recruitment:assign-reviewers');

  const { data: doc, isLoading, refetch } = useCmsDetail('recruitment-drives', id, !isNew);
  const { data: eventsData } = useCmsList('events', { page: 1, limit: 100 });
  const { data: sessionsData } = useCmsList('academic-sessions', { page: 1, limit: 50 });
  const { data: usersData } = useCmsList('users', { page: 1, limit: 100 }, canAssignReviewers);
  const { data: reviewers = [] } = useDriveReviewers(id, !isNew && can(permissions, 'recruitment:read'));

  const { create, update } = useCmsMutations('recruitment-drives');
  const { driveAction } = useRecruitmentMutations();

  const [previewOpen, setPreviewOpen] = useState(false);
  const [apiError, setApiError] = useState(null);
  const [form, setForm] = useState({
    title: '',
    slug: '',
    description: '',
    recruitmentType: 'CORE_TEAM',
    academicSession: '',
    event: '',
    opensAt: '',
    closesAt: '',
    eligibility: '',
    intakeCapacity: '',
    instructions: '',
    positions: [],
    formFields: [],
    evaluationCriteria: [],
  });
  const [newReviewer, setNewReviewer] = useState({ administrator: '', roleLabel: 'Reviewer', capabilities: ['view', 'review', 'evaluate'] });

  useEffect(() => {
    if (!doc) return;
    setForm({
      title: doc.title || '',
      slug: doc.slug || '',
      description: doc.description || '',
      recruitmentType: doc.recruitmentType || 'CORE_TEAM',
      academicSession: doc.academicSession?._id || doc.academicSession || '',
      event: doc.event?._id || doc.event || '',
      opensAt: doc.opensAt ? String(doc.opensAt).slice(0, 16) : '',
      closesAt: doc.closesAt ? String(doc.closesAt).slice(0, 16) : '',
      eligibility: doc.eligibility || '',
      intakeCapacity: doc.intakeCapacity ?? '',
      instructions: doc.instructions || '',
      positions: doc.positions ?? [],
      formFields: doc.formFields ?? [],
      evaluationCriteria: doc.evaluationCriteria ?? [],
    });
  }, [doc]);

  const handleSave = async (e) => {
    e.preventDefault();
    setApiError(null);
    if (!form.title.trim() || (!isNew ? false : !form.slug.trim())) {
      setApiError('Title and slug are required.');
      return;
    }
    if (form.recruitmentType === 'EVENT_VOLUNTEER' && !form.event) {
      setApiError('An associated event is required for EVENT_VOLUNTEER recruitment.');
      return;
    }
    const payload = {
      ...(isNew ? { slug: form.slug.trim().toLowerCase() } : {}),
      title: form.title.trim(),
      description: form.description.trim() || null,
      recruitmentType: form.recruitmentType,
      academicSession: form.academicSession || null,
      event: form.event || null,
      opensAt: form.opensAt ? new Date(form.opensAt).toISOString() : null,
      closesAt: form.closesAt ? new Date(form.closesAt).toISOString() : null,
      eligibility: form.eligibility.trim() || null,
      intakeCapacity: form.intakeCapacity ? Number(form.intakeCapacity) : null,
      instructions: form.instructions.trim() || null,
      positions: form.positions.map(p => ({ ...p, capacity: p.capacity ? Number(p.capacity) : null })),
      formFields: form.formFields.map((f, idx) => ({ ...f, displayOrder: idx })),
      evaluationCriteria: form.evaluationCriteria.map(c => ({ ...c, maxScore: Number(c.maxScore) || 10, weight: Number(c.weight) || 1 })),
    };
    try {
      if (isNew) {
        const created = await create.mutateAsync(payload);
        toast?.pushToast({ title: 'Recruitment drive created', tone: 'success' });
        navigate(`/recruitment/drives/${created._id}`, { replace: true });
      } else {
        await update.mutateAsync({ id, body: { ...payload, version: doc.__v } });
        toast?.pushToast({ title: 'Drive draft saved', tone: 'success' });
        refetch();
      }
    } catch (err) {
      setApiError(err.message);
    }
  };

  const runAction = async (action, label) => {
    setApiError(null);
    try {
      await driveAction.mutateAsync({ id, action, body: { version: doc?.__v } });
      toast?.pushToast({ title: label, tone: 'success' });
      refetch();
    } catch (err) {
      setApiError(err.message);
    }
  };

  if (!isNew && isLoading) return <LoadingSkeleton lines={5} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={isNew ? 'Create Recruitment Drive' : (doc?.title || 'Edit Recruitment Drive')}
        breadcrumbs={[{ label: 'Recruitment Drives', to: '/recruitment/drives' }, { label: isNew ? 'New' : doc?.slug || 'Edit' }]}
        actions={(
          <div className="flex items-center gap-2">
            <Button type="button" variant="secondary" onClick={() => setPreviewOpen(true)}>
              <Eye size={15} /> Preview form
            </Button>
            <Link to="/recruitment/drives" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
              <ArrowLeft size={15} /> Back
            </Link>
          </div>
        )}
      />

      {apiError && <InlineAlert tone="error" title="Operation failed">{apiError}</InlineAlert>}

      <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="space-y-6">
          <Card className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-ink">Drive Configuration</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="drv-title" label="Title" required>
                <Input id="drv-title" disabled={!canManage} value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} />
              </FormField>
              <FormField id="drv-slug" label="Slug" required>
                <Input id="drv-slug" disabled={!canManage || !isNew} value={form.slug} onChange={e => setForm(p => ({ ...p, slug: e.target.value }))} />
              </FormField>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <FormField id="drv-type" label="Recruitment Type" required>
                <Select id="drv-type" disabled={!canManage} value={form.recruitmentType} onChange={e => setForm(p => ({ ...p, recruitmentType: e.target.value }))}>
                  <option value="CORE_TEAM">CORE_TEAM</option>
                  <option value="PERMANENT_VOLUNTEER">PERMANENT_VOLUNTEER</option>
                  <option value="EVENT_VOLUNTEER">EVENT_VOLUNTEER</option>
                </Select>
              </FormField>
              <FormField id="drv-session" label="Academic Session">
                <Select id="drv-session" disabled={!canManage} value={form.academicSession} onChange={e => setForm(p => ({ ...p, academicSession: e.target.value }))}>
                  <option value="">None</option>
                  {(sessionsData?.data ?? []).map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
                </Select>
              </FormField>
              <FormField id="drv-cap" label="Intake Capacity">
                <Input id="drv-cap" type="number" min={1} disabled={!canManage} value={form.intakeCapacity} onChange={e => setForm(p => ({ ...p, intakeCapacity: e.target.value }))} />
              </FormField>
            </div>

            {form.recruitmentType === 'EVENT_VOLUNTEER' && (
              <FormField id="drv-event" label="Associated Event" required>
                <Select id="drv-event" disabled={!canManage} value={form.event} onChange={e => setForm(p => ({ ...p, event: e.target.value }))}>
                  <option value="">Select event…</option>
                  {(eventsData?.data ?? []).map(ev => <option key={ev._id} value={ev._id}>{ev.title}</option>)}
                </Select>
              </FormField>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="drv-open" label="Opens At">
                <Input id="drv-open" type="datetime-local" disabled={!canManage} value={form.opensAt} onChange={e => setForm(p => ({ ...p, opensAt: e.target.value }))} />
              </FormField>
              <FormField id="drv-close" label="Closes At">
                <Input id="drv-close" type="datetime-local" disabled={!canManage} value={form.closesAt} onChange={e => setForm(p => ({ ...p, closesAt: e.target.value }))} />
              </FormField>
            </div>

            <FormField id="drv-desc" label="Description">
              <Textarea id="drv-desc" rows={3} disabled={!canManage} value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
            </FormField>
            <FormField id="drv-elig" label="Eligibility Requirements">
              <Textarea id="drv-elig" rows={2} disabled={!canManage} value={form.eligibility} onChange={e => setForm(p => ({ ...p, eligibility: e.target.value }))} />
            </FormField>
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-ink">Positions ({form.positions.length})</h2>
              {canManage && (
                <Button type="button" size="sm" variant="secondary" onClick={() => setForm(p => ({ ...p, positions: [...p.positions, { key: `pos-${p.positions.length + 1}`, title: '', description: '' }] }))}>
                  <Plus size={14} /> Add position
                </Button>
              )}
            </div>
            {form.positions.map((pos, idx) => (
              <div key={idx} className="grid gap-3 rounded border border-border p-3 sm:grid-cols-[1fr_1fr_auto]">
                <Input placeholder="Key (e.g. web-dev)" value={pos.key} disabled={!canManage} onChange={e => setForm(p => ({ ...p, positions: p.positions.map((x, i) => i === idx ? { ...x, key: e.target.value } : x) }))} />
                <Input placeholder="Title (e.g. Web Development)" value={pos.title} disabled={!canManage} onChange={e => setForm(p => ({ ...p, positions: p.positions.map((x, i) => i === idx ? { ...x, title: e.target.value } : x) }))} />
                {canManage && <Button type="button" size="sm" variant="ghost" onClick={() => setForm(p => ({ ...p, positions: p.positions.filter((_, i) => i !== idx) }))}><Trash2 size={14} /></Button>}
              </div>
            ))}
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-semibold text-ink">Application Form Builder (v{doc?.formVersion ?? 1})</h2>
                <p className="text-xs text-muted">Identity and privacy consent fields are automatically protected. Updating fields increments the form version.</p>
              </div>
              {canManage && (
                <Button type="button" size="sm" variant="secondary" onClick={() => setForm(p => ({ ...p, formFields: [...p.formFields, { key: `q-${p.formFields.length + 1}`, label: '', type: 'short_text', required: false, options: [] }] }))}>
                  <Plus size={14} /> Add question
                </Button>
              )}
            </div>
            {form.formFields.map((field, idx) => (
              <div key={idx} className="space-y-2 rounded border border-border p-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <Input placeholder="Field key" value={field.key} disabled={!canManage} onChange={e => setForm(p => ({ ...p, formFields: p.formFields.map((x, i) => i === idx ? { ...x, key: e.target.value } : x) }))} />
                  <Input placeholder="Question label" value={field.label} disabled={!canManage} onChange={e => setForm(p => ({ ...p, formFields: p.formFields.map((x, i) => i === idx ? { ...x, label: e.target.value } : x) }))} />
                  <Select value={field.type} disabled={!canManage} onChange={e => setForm(p => ({ ...p, formFields: p.formFields.map((x, i) => i === idx ? { ...x, type: e.target.value } : x) }))}>
                    {FIELD_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </Select>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <label className="inline-flex items-center gap-1.5">
                    <input type="checkbox" checked={Boolean(field.required)} disabled={!canManage} onChange={e => setForm(p => ({ ...p, formFields: p.formFields.map((x, i) => i === idx ? { ...x, required: e.target.checked } : x) }))} />
                    Required
                  </label>
                  {['single_select', 'multi_select', 'dropdown'].includes(field.type) && (
                    <Input
                      className="max-w-sm text-xs"
                      placeholder="Options (comma-separated)"
                      value={(field.options ?? []).join(', ')}
                      disabled={!canManage}
                      onChange={e => setForm(p => ({ ...p, formFields: p.formFields.map((x, i) => i === idx ? { ...x, options: e.target.value.split(',').map(s => s.trim()).filter(Boolean) } : x) }))}
                    />
                  )}
                  {canManage && <Button type="button" size="sm" variant="ghost" onClick={() => setForm(p => ({ ...p, formFields: p.formFields.filter((_, i) => i !== idx) }))}><Trash2 size={14} /></Button>}
                </div>
              </div>
            ))}
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-ink">Evaluation Criteria (v{doc?.evaluationCriteriaVersion ?? 1})</h2>
              {canManage && (
                <Button type="button" size="sm" variant="secondary" onClick={() => setForm(p => ({ ...p, evaluationCriteria: [...p.evaluationCriteria, { key: `crit-${p.evaluationCriteria.length + 1}`, name: '', maxScore: 10, weight: 1 }] }))}>
                  <Plus size={14} /> Add criterion
                </Button>
              )}
            </div>
            {form.evaluationCriteria.map((crit, idx) => (
              <div key={idx} className="grid gap-3 rounded border border-border p-3 sm:grid-cols-[1fr_1fr_5rem_5rem_auto]">
                <Input placeholder="Key" value={crit.key} disabled={!canManage} onChange={e => setForm(p => ({ ...p, evaluationCriteria: p.evaluationCriteria.map((x, i) => i === idx ? { ...x, key: e.target.value } : x) }))} />
                <Input placeholder="Criterion name" value={crit.name} disabled={!canManage} onChange={e => setForm(p => ({ ...p, evaluationCriteria: p.evaluationCriteria.map((x, i) => i === idx ? { ...x, name: e.target.value } : x) }))} />
                <Input type="number" min={1} max={100} placeholder="Max" value={crit.maxScore} disabled={!canManage} onChange={e => setForm(p => ({ ...p, evaluationCriteria: p.evaluationCriteria.map((x, i) => i === idx ? { ...x, maxScore: e.target.value } : x) }))} />
                <Input type="number" step="0.5" min={0.1} max={10} placeholder="Wt" value={crit.weight} disabled={!canManage} onChange={e => setForm(p => ({ ...p, evaluationCriteria: p.evaluationCriteria.map((x, i) => i === idx ? { ...x, weight: e.target.value } : x) }))} />
                {canManage && <Button type="button" size="sm" variant="ghost" onClick={() => setForm(p => ({ ...p, evaluationCriteria: p.evaluationCriteria.filter((_, i) => i !== idx) }))}><Trash2 size={14} /></Button>}
              </div>
            ))}
          </Card>

          {!isNew && (
            <Card className="space-y-4">
              <h2 className="font-display text-xl font-semibold text-ink">Assigned Scoped Reviewers ({reviewers.length})</h2>
              {reviewers.map(r => (
                <div key={r._id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2 text-sm last:border-0">
                  <div>
                    <p className="font-medium text-ink">{r.administrator?.fullName || r.administrator?.email}</p>
                    <p className="text-xs text-muted">{r.roleLabel || 'Reviewer'} · {(r.capabilities ?? []).join(', ')}</p>
                  </div>
                  {canAssignReviewers && (
                    <Button type="button" size="sm" variant="ghost" onClick={() => driveAction.mutateAsync({ id, action: 'remove-reviewer', body: { assignmentId: r._id } })}>
                      Remove
                    </Button>
                  )}
                </div>
              ))}
              {canAssignReviewers && (
                <div className="space-y-3 border-t border-border pt-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Select value={newReviewer.administrator} onChange={e => setNewReviewer(p => ({ ...p, administrator: e.target.value }))}>
                      <option value="">Select administrator…</option>
                      {(usersData?.data ?? []).map(u => <option key={u._id} value={u._id}>{u.fullName} ({u.role})</option>)}
                    </Select>
                    <Input placeholder="Role label" value={newReviewer.roleLabel} onChange={e => setNewReviewer(p => ({ ...p, roleLabel: e.target.value }))} />
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {CAPABILITIES.map(cap => (
                      <label key={cap} className="inline-flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={newReviewer.capabilities.includes(cap)}
                          onChange={() => setNewReviewer(p => ({
                            ...p,
                            capabilities: p.capabilities.includes(cap) ? p.capabilities.filter(c => c !== cap) : [...p.capabilities, cap],
                          }))}
                        />
                        {cap}
                      </label>
                    ))}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={!newReviewer.administrator}
                    onClick={() => driveAction.mutateAsync({ id, action: 'assign-reviewer', body: newReviewer })}
                  >
                    Assign scoped reviewer
                  </Button>
                </div>
              )}
            </Card>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-ink">Lifecycle</h2>
              <StatusBadge status={doc?.publicationStatus || 'draft'} />
            </div>
            {!isNew && (
              <p className="text-xs text-muted">
                Availability: <Badge tone={doc?.effectiveStatus === 'open' ? 'success' : 'neutral'}>{doc?.effectiveStatus || 'draft'}</Badge>
              </p>
            )}
            <div className="flex flex-col gap-2">
              {canManage && <Button type="submit" disabled={create.isPending || update.isPending}>{isNew ? 'Create drive' : 'Save draft'}</Button>}
              {!isNew && canPublish && doc?.publicationStatus !== 'published' && (
                <Button type="button" variant="secondary" onClick={() => runAction('publish', 'Recruitment drive published')}>Publish drive</Button>
              )}
              {!isNew && canManage && doc?.effectiveStatus === 'open' && (
                <Button type="button" variant="secondary" onClick={() => runAction('close', 'Recruitment drive closed')}>Close recruitment</Button>
              )}
              {!isNew && canManage && doc?.publicationStatus !== 'archived' && (
                <Button type="button" variant="ghost" onClick={() => runAction('archive', 'Recruitment drive archived')}>Archive drive</Button>
              )}
            </div>
          </Card>
        </aside>
      </form>

      <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} title={`Form Preview: ${form.title || 'Draft Drive'}`}>
        <div className="space-y-3 text-sm">
          <p className="text-muted">Protected identity fields: Full Name, Email, Phone, Institution, Course/Branch, Academic Year.</p>
          {form.positions.length > 0 && (
            <p><strong>Positions:</strong> {form.positions.map(p => p.title || p.key).join(', ')}</p>
          )}
          {form.formFields.map(f => (
            <div key={f.key} className="rounded border border-border p-2.5">
              <p className="font-medium text-ink">{f.label || f.key} {f.required && '*'}</p>
              <p className="text-xs text-muted">Type: {f.type}</p>
            </div>
          ))}
          <p className="text-xs text-muted">Protected field: Privacy Charter Consent Acknowledgment (required).</p>
        </div>
      </Modal>
    </div>
  );
}
