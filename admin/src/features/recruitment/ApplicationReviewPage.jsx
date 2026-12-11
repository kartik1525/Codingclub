import { useState } from 'react';
import { ArrowLeft, Calendar, CheckCircle2, XCircle } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { ConfirmDialog, InlineAlert, LoadingSkeleton, Modal } from '../../components/feedback/Feedback.jsx';
import { useToast } from '../../components/feedback/ToastProvider.jsx';
import { FormField } from '../../components/forms/FormField.jsx';
import { Badge, Button, Card, Input, Select, Textarea } from '../../components/ui/Primitives.jsx';
import { useCmsDetail } from '../../hooks/useCmsResource.js';
import { useRecruitmentMutations } from '../../hooks/useRecruitment.js';

export default function ApplicationReviewPage() {
  const { id } = useParams();
  const toast = useToast();
  const { data, isLoading, isError, error, refetch } = useCmsDetail('recruitment-applications', id, true);
  const { applicationAction } = useRecruitmentMutations();

  const app = data?.application;
  const reviews = data?.reviews ?? [];
  const criteria = app?.drive?.evaluationCriteria ?? [];

  const [scores, setScores] = useState({});
  const [overallComment, setOverallComment] = useState('');
  const [recommendation, setRecommendation] = useState('neutral');
  const [internalNote, setInternalNote] = useState('');
  const [interviewOpen, setInterviewOpen] = useState(false);
  const [interview, setInterview] = useState({ scheduledDate: '', scheduledTime: '', mode: 'online', locationOrLink: '', notes: '' });
  const [confirmDecision, setConfirmDecision] = useState(null);
  const [actionError, setActionError] = useState(null);

  if (isLoading) return <LoadingSkeleton lines={5} />;
  if (isError) return <InlineAlert tone="error" title="Could not load application">{error?.message}</InlineAlert>;
  if (!app) return null;

  const isFinal = ['approved', 'rejected', 'withdrawn'].includes(app.status);

  const handleEvaluate = async (e) => {
    e.preventDefault();
    setActionError(null);
    try {
      await applicationAction.mutateAsync({
        id,
        action: 'evaluate',
        body: {
          scores: criteria.map(c => ({
            criterionKey: c.key,
            score: Number(scores[c.key]?.score ?? 0),
            comment: scores[c.key]?.comment || undefined,
          })),
          overallComment: overallComment.trim() || undefined,
          recommendation,
        },
      });
      toast?.pushToast({ title: 'Evaluation submitted', tone: 'success' });
      refetch();
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleStatusChange = async (status) => {
    setActionError(null);
    try {
      await applicationAction.mutateAsync({ id, action: 'status', body: { status, internalNote: internalNote.trim() || undefined } });
      toast?.pushToast({ title: `Application marked ${status}`, tone: 'success' });
      setInternalNote('');
      refetch();
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleApprove = async () => {
    setActionError(null);
    try {
      await applicationAction.mutateAsync({ id, action: 'approve', body: { summary: internalNote.trim() || undefined, internalNote: internalNote.trim() || undefined } });
      toast?.pushToast({ title: 'Application approved', tone: 'success' });
      setConfirmDecision(null);
      refetch();
    } catch (err) {
      setActionError(err.message);
      setConfirmDecision(null);
    }
  };

  const handleInterview = async (e) => {
    e.preventDefault();
    setActionError(null);
    try {
      await applicationAction.mutateAsync({ id, action: 'interview', body: { ...interview, status: 'scheduled' } });
      toast?.pushToast({ title: 'Interview scheduled', tone: 'success' });
      setInterviewOpen(false);
      refetch();
    } catch (err) {
      setActionError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={app.applicant?.fullName || 'Application Review'}
        description={`${app.referenceNumber} · ${app.drive?.title || app.recruitmentType}`}
        breadcrumbs={[{ label: 'Applications', to: '/recruitment/applications' }, { label: app.referenceNumber }]}
        actions={<Link to="/recruitment/applications" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft size={15} /> Back</Link>}
      />

      {actionError && <InlineAlert tone="error" title="Action failed">{actionError}</InlineAlert>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="space-y-6">
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-semibold text-ink">Applicant Profile</h2>
              <Badge tone={app.status === 'approved' ? 'success' : app.status === 'rejected' ? 'error' : 'info'}>{app.status}</Badge>
            </div>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-muted">Email</dt><dd className="text-ink">{app.applicant?.email}</dd></div>
              <div><dt className="text-xs text-muted">Institution</dt><dd className="text-ink">{app.applicant?.institution || '—'}</dd></div>
              <div><dt className="text-xs text-muted">Course / Branch</dt><dd className="text-ink">{[app.applicant?.course, app.applicant?.branch, app.applicant?.academicYear].filter(Boolean).join(' · ') || '—'}</dd></div>
              <div><dt className="text-xs text-muted">Preferred Positions</dt><dd className="text-ink">{(app.preferredPositions ?? []).join(', ') || '—'}</dd></div>
              <div><dt className="text-xs text-muted">Skills</dt><dd className="text-ink">{(app.skills ?? []).join(', ') || '—'}</dd></div>
              <div><dt className="text-xs text-muted">Links</dt><dd className="space-x-2 text-xs">
                {app.applicant?.githubUrl && <a href={app.applicant.githubUrl} target="_blank" rel="noopener noreferrer" className="underline">GitHub</a>}
                {app.applicant?.linkedinUrl && <a href={app.applicant.linkedinUrl} target="_blank" rel="noopener noreferrer" className="underline">LinkedIn</a>}
                {app.applicant?.portfolioUrl && <a href={app.applicant.portfolioUrl} target="_blank" rel="noopener noreferrer" className="underline">Portfolio</a>}
                {!app.applicant?.githubUrl && !app.applicant?.linkedinUrl && !app.applicant?.portfolioUrl && '—'}
              </dd></div>
            </dl>
            {app.motivation && (
              <div className="border-t border-border pt-3 text-sm">
                <p className="text-xs font-medium text-muted">Motivation &amp; Experience</p>
                <p className="mt-1 whitespace-pre-wrap text-ink">{app.motivation}</p>
              </div>
            )}
            {(app.formSnapshot ?? []).length > 0 && (
              <div className="space-y-2 border-t border-border pt-3 text-sm">
                <p className="text-xs font-medium text-muted">Form Responses (v{app.formVersion})</p>
                {app.formSnapshot.map(f => (
                  <div key={f.key} className="rounded bg-surface-muted p-2.5">
                    <p className="text-xs font-medium text-ink">{f.label}</p>
                    <p className="mt-0.5 text-sm text-muted">{String(app.customAnswers?.[f.key] ?? '—')}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-ink">Reviewer Evaluations ({reviews.length})</h2>
              {app.aggregateScore?.evaluationCount > 0 && (
                <Badge tone="info">Aggregate: {app.aggregateScore.averageScore} / {app.aggregateScore.maxPossibleScore}</Badge>
              )}
            </div>
            {reviews.map(r => (
              <div key={r._id} className="rounded border border-border p-3 text-sm">
                <div className="flex justify-between">
                  <span className="font-medium text-ink">{r.reviewer?.fullName || r.reviewer?.email}</span>
                  <span className="font-mono text-xs">{r.totalWeightedScore} / {r.maxPossibleScore} · {r.recommendation}</span>
                </div>
                {r.overallComment && <p className="mt-1 text-muted">{r.overallComment}</p>}
              </div>
            ))}

            <form onSubmit={handleEvaluate} className="space-y-3 border-t border-border pt-4">
              <h3 className="text-sm font-semibold text-ink">Submit Your Evaluation</h3>
              {criteria.map(c => (
                <div key={c.key} className="grid gap-2 sm:grid-cols-[1fr_6rem_1fr] sm:items-center">
                  <span className="text-xs font-medium text-ink">{c.name} (max {c.maxScore}, wt {c.weight})</span>
                  <Input
                    type="number"
                    min={0}
                    max={c.maxScore}
                    step="0.5"
                    value={scores[c.key]?.score ?? ''}
                    onChange={e => setScores(p => ({ ...p, [c.key]: { ...p[c.key], score: e.target.value } }))}
                  />
                  <Input
                    placeholder="Notes"
                    value={scores[c.key]?.comment ?? ''}
                    onChange={e => setScores(p => ({ ...p, [c.key]: { ...p[c.key], comment: e.target.value } }))}
                  />
                </div>
              ))}
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField id="eval-rec" label="Recommendation">
                  <Select id="eval-rec" value={recommendation} onChange={e => setRecommendation(e.target.value)}>
                    <option value="strong_yes">Strong Yes</option>
                    <option value="yes">Yes</option>
                    <option value="neutral">Neutral</option>
                    <option value="no">No</option>
                    <option value="strong_no">Strong No</option>
                  </Select>
                </FormField>
                <FormField id="eval-comment" label="Overall Comment">
                  <Input id="eval-comment" value={overallComment} onChange={e => setOverallComment(e.target.value)} />
                </FormField>
              </div>
              <Button type="submit" size="sm" variant="secondary" disabled={applicationAction.isPending}>Save evaluation</Button>
            </form>
          </Card>

          <Card className="space-y-3">
            <h2 className="font-display text-xl font-semibold text-ink">Status Timeline</h2>
            <ul className="space-y-2 text-xs">
              {(app.statusHistory ?? []).map((h, i) => (
                <li key={i} className="flex justify-between border-b border-border pb-1.5 last:border-0">
                  <span><strong>{h.toStatus}</strong>{h.internalNote ? ` — ${h.internalNote}` : ''}</span>
                  <span className="font-mono text-muted">{new Date(h.changedAt).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20">
          <Card className="space-y-3">
            <h2 className="font-display text-xl font-semibold text-ink">Reviewer Actions</h2>
            <Textarea rows={2} placeholder="Internal decision / stage note…" value={internalNote} onChange={e => setInternalNote(e.target.value)} disabled={isFinal} />
            <div className="flex flex-col gap-2">
              <Button type="button" size="sm" variant="secondary" disabled={isFinal} onClick={() => handleStatusChange('under_review')}>Mark under review</Button>
              <Button type="button" size="sm" variant="secondary" disabled={isFinal} onClick={() => handleStatusChange('shortlisted')}>Shortlist</Button>
              <Button type="button" size="sm" variant="secondary" disabled={isFinal} onClick={() => setInterviewOpen(true)}>
                <Calendar size={14} /> Schedule interview
              </Button>
              <Button type="button" size="sm" variant="secondary" disabled={isFinal} onClick={() => handleStatusChange('waitlisted')}>Waitlist</Button>
              <Button type="button" size="sm" disabled={isFinal} onClick={() => setConfirmDecision('approve')}>
                <CheckCircle2 size={14} /> Approve applicant
              </Button>
              <Button type="button" size="sm" variant="danger" disabled={isFinal} onClick={() => setConfirmDecision('reject')}>
                <XCircle size={14} /> Reject applicant
              </Button>
            </div>
            <p className="text-[11px] text-muted">Approvals never automatically grant CMS admin access or publish public team profiles.</p>
          </Card>
        </aside>
      </div>

      <Modal open={interviewOpen} onClose={() => setInterviewOpen(false)} title="Schedule Optional Interview">
        <form onSubmit={handleInterview} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="int-date" label="Date" required><Input id="int-date" type="date" required value={interview.scheduledDate} onChange={e => setInterview(p => ({ ...p, scheduledDate: e.target.value }))} /></FormField>
            <FormField id="int-time" label="Time" required><Input id="int-time" type="time" required value={interview.scheduledTime} onChange={e => setInterview(p => ({ ...p, scheduledTime: e.target.value }))} /></FormField>
          </div>
          <FormField id="int-mode" label="Mode">
            <Select id="int-mode" value={interview.mode} onChange={e => setInterview(p => ({ ...p, mode: e.target.value }))}>
              <option value="online">Online</option>
              <option value="in_person">In-person</option>
              <option value="phone">Phone</option>
            </Select>
          </FormField>
          <FormField id="int-loc" label="Venue or Meeting Link"><Input id="int-loc" value={interview.locationOrLink} onChange={e => setInterview(p => ({ ...p, locationOrLink: e.target.value }))} /></FormField>
          <FormField id="int-notes" label="Notes"><Textarea id="int-notes" rows={2} value={interview.notes} onChange={e => setInterview(p => ({ ...p, notes: e.target.value }))} /></FormField>
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setInterviewOpen(false)}>Cancel</Button><Button type="submit">Save interview</Button></div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmDecision)}
        onCancel={() => setConfirmDecision(null)}
        onConfirm={confirmDecision === 'approve' ? handleApprove : () => { setConfirmDecision(null); handleStatusChange('rejected'); }}
        title={confirmDecision === 'approve' ? 'Approve this application?' : 'Reject this application?'}
        description={confirmDecision === 'approve'
          ? 'This executes a transactional approval creating the corresponding volunteer profile, event assignment, or private core-team record.'
          : 'This records a final rejection decision in the application history.'}
        confirmLabel={confirmDecision === 'approve' ? 'Confirm approval' : 'Confirm rejection'}
        variant={confirmDecision === 'approve' ? 'primary' : 'danger'}
      />
    </div>
  );
}
