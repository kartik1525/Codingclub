import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Mail, Plus, Trash2, X } from 'lucide-react';
import { useEventRegistrationConfig, useSubmitEventRegistration } from '../hooks/queries/useEventRegistration.js';

function emptyParticipant(isLeader = false) {
  return { fullName: '', email: '', phone: '', institution: '', course: '', branch: '', academicYear: '', rollNumber: '', isLeader, customAnswers: {} };
}

export default function EventRegistrationModal({ event, isOpen, onClose }) {
  const dialogRef = useRef(null);
  const { data: config, isLoading } = useEventRegistrationConfig(event?.slug || event?.id, isOpen);
  const submitMutation = useSubmitEventRegistration(event?.slug || event?.id);

  const format = config?.format || event?.registrationFormat || 'individual';
  const minTeamSize = config?.minTeamSize ?? event?.minTeamSize ?? 2;
  const maxTeamSize = config?.maxTeamSize ?? event?.maxTeamSize ?? 4;

  const [step, setStep] = useState('form'); // 'form' | 'review' | 'done'
  const [registrationType, setRegistrationType] = useState(format === 'team' ? 'team' : 'individual');
  const [teamName, setTeamName] = useState('');
  const [participants, setParticipants] = useState([emptyParticipant(true)]);
  const [teamCustomAnswers, setTeamCustomAnswers] = useState({});
  const [consentAcknowledged, setConsentAcknowledged] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [confirmation, setConfirmation] = useState(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const defaultType = format === 'team' ? 'team' : 'individual';
    setRegistrationType(defaultType);
    setParticipants(
      defaultType === 'team'
        ? Array.from({ length: minTeamSize }, (_, i) => emptyParticipant(i === 0))
        : [emptyParticipant(true)],
    );
    setStep('form');
    setErrorMsg(null);
    setConfirmation(null);
  }, [isOpen, format, minTeamSize]);

  if (!isOpen) return null;

  const switchType = (nextType) => {
    setRegistrationType(nextType);
    setParticipants(prev => {
      if (nextType === 'individual') return [prev[0] || emptyParticipant(true)];
      const next = [...prev];
      while (next.length < minTeamSize) next.push(emptyParticipant(false));
      return next.slice(0, maxTeamSize);
    });
  };

  const updateParticipant = (idx, patch) => {
    setParticipants(prev => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  };

  const fields = config?.formFields ?? [];
  const individualFields = fields.filter(f => f.scope !== 'team');
  const teamFields = fields.filter(f => f.scope === 'team' || f.scope === 'both');

  const handleReview = (e) => {
    e.preventDefault();
    setErrorMsg(null);
    if (registrationType === 'team' && !teamName.trim()) {
      setErrorMsg('Team name is required.');
      return;
    }
    for (let i = 0; i < participants.length; i += 1) {
      if (!participants[i].fullName.trim() || !participants[i].email.trim()) {
        setErrorMsg(`Participant #${i + 1} name and email are required.`);
        return;
      }
    }
    setStep('review');
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    if (!consentAcknowledged) {
      setErrorMsg('Privacy consent acknowledgment is required.');
      return;
    }
    try {
      const result = await submitMutation.mutateAsync({
        registrationType,
        ...(registrationType === 'team' ? { teamName: teamName.trim(), teamCustomAnswers } : {}),
        participants: participants.map((p, idx) => ({
          fullName: p.fullName.trim(),
          email: p.email.trim().toLowerCase(),
          ...(p.phone.trim() ? { phone: p.phone.trim() } : {}),
          ...(p.institution.trim() ? { institution: p.institution.trim() } : {}),
          ...(p.rollNumber.trim() ? { rollNumber: p.rollNumber.trim() } : {}),
          ...(p.course.trim() ? { course: p.course.trim() } : {}),
          ...(p.branch.trim() ? { branch: p.branch.trim() } : {}),
          ...(p.academicYear.trim() ? { academicYear: p.academicYear.trim() } : {}),
          isLeader: registrationType === 'team' ? idx === 0 : true,
          customAnswers: p.customAnswers,
        })),
        consentAcknowledged: true,
      });
      setConfirmation(result);
      setStep('done');
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to complete registration. Your entered details have been preserved.');
    }
  };

  const renderDynamicField = (field, value, onChange) => (
    <div key={field.key} className="block text-sm">
      <label className="font-medium">{field.label}{field.required ? ' *' : ''}</label>
      {field.helpText && <p className="text-xs opacity-75">{field.helpText}</p>}
      {(field.type === 'short_text' || field.type === 'url') && (
        <input className="mt-1 w-full rounded border px-3 py-2" type={field.type === 'url' ? 'url' : 'text'} required={field.required} value={value || ''} onChange={e => onChange(e.target.value)} />
      )}
      {field.type === 'long_text' && (
        <textarea className="mt-1 w-full rounded border px-3 py-2" rows={2} required={field.required} value={value || ''} onChange={e => onChange(e.target.value)} />
      )}
      {field.type === 'number' && (
        <input className="mt-1 w-full rounded border px-3 py-2" type="number" required={field.required} value={value ?? ''} onChange={e => onChange(e.target.value)} />
      )}
      {(field.type === 'dropdown' || field.type === 'single_select') && (
        <select className="mt-1 w-full rounded border px-3 py-2" required={field.required} value={value || ''} onChange={e => onChange(e.target.value)}>
          <option value="">Select…</option>
          {(field.options ?? []).map(opt => <option key={opt} value={opt}>{opt}</option>)}
        </select>
      )}
      {field.type === 'checkbox' && (
        <label className="mt-1 inline-flex items-center gap-2">
          <input type="checkbox" checked={Boolean(value)} onChange={e => onChange(e.target.checked)} />
          <span>Yes</span>
        </label>
      )}
    </div>
  );

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      className="w-full max-w-2xl rounded-lg border bg-white p-6 text-slate-900 shadow-xl backdrop:bg-black/60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-semibold">Register: {event?.title}</h2>
        <button type="button" onClick={onClose} aria-label="Close registration dialog" className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
          <X size={20} />
        </button>
      </div>

      {isLoading ? (
        <p className="py-6 text-sm opacity-75">Loading registration configuration…</p>
      ) : config && !config.isAcceptingRegistrations && step !== 'done' ? (
        <div className="space-y-3 text-sm">
          <p className="font-medium">Registration is currently unavailable ({config.availabilityState?.replace(/_/g, ' ')}).</p>
          {config.eligibility && <p>{config.eligibility}</p>}
        </div>
      ) : step === 'done' && confirmation ? (
        <div className="space-y-3 text-sm" role="status" aria-live="polite">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 size={22} aria-hidden="true" />
            <h3 className="text-lg font-semibold">
              {confirmation.status === 'confirmed'
                ? 'Registration confirmed'
                : confirmation.status === 'waitlisted'
                  ? `Added to waitlist (Position #${confirmation.waitlistPosition ?? '—'})`
                  : 'Registration submitted (pending organizer approval)'}
            </h3>
          </div>
          <p><strong>Reference Number:</strong> <code>{confirmation.referenceNumber}</code></p>
          <p><strong>Event:</strong> {confirmation.eventTitle}</p>
          <p><strong>Format:</strong> {confirmation.registrationType}{confirmation.teamName ? ` — Team "${confirmation.teamName}" (${confirmation.participantCount} members)` : ''}</p>
          <p>
            {confirmation.status === 'confirmed'
              ? 'Your seat allocation is confirmed. Keep your reference number for event check-in.'
              : confirmation.status === 'waitlisted'
                ? 'Event capacity is currently full; your registration has been placed on the waitlist.'
                : 'Authorized event organizers will review pending registrations before confirming seats.'}
          </p>
          {confirmation.officialEmail && (
            <a className="inline-flex items-center gap-1.5 underline" href={`mailto:${confirmation.officialEmail}`}>
              <Mail size={15} /> Contact organizers
            </a>
          )}
        </div>
      ) : step === 'review' ? (
        <div className="space-y-4 text-sm">
          {errorMsg && <p className="rounded bg-red-50 p-2.5 text-red-800 dark:bg-red-950 dark:text-red-200" role="alert">{errorMsg}</p>}
          <h3 className="font-semibold">Review Registration Details</h3>
          {config?.isWaitlistOnly && (
            <p className="rounded bg-amber-50 p-2.5 text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              Capacity is full. Submitting will place you on the event waitlist.
            </p>
          )}
          <p><strong>Type:</strong> {registrationType}{registrationType === 'team' ? ` · Team "${teamName}" (${participants.length} members)` : ''}</p>
          <ul className="space-y-1">
            {participants.map((p, i) => (
              <li key={i}>{i === 0 && registrationType === 'team' ? 'Leader: ' : `Member ${i + 1}: `}{p.fullName} ({p.email})</li>
            ))}
          </ul>
          <label className="flex items-start gap-2">
            <input type="checkbox" checked={consentAcknowledged} onChange={e => setConsentAcknowledged(e.target.checked)} className="mt-1" />
            <span>
              {registrationType === 'team'
                ? 'I acknowledge the Privacy Charter on behalf of submitting this registration and confirm team members have been informed.'
                : 'I acknowledge that my registration details will be used by BBS Coding Club organizers for this event in accordance with the Privacy Charter.'}
            </span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="in-control" onClick={() => setStep('form')}>Back to edit</button>
            <button type="button" className="membership-link" disabled={submitMutation.isPending} onClick={handleSubmit}>
              {submitMutation.isPending ? 'Submitting…' : config?.isWaitlistOnly ? 'Join waitlist' : 'Confirm submission'}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleReview} className="space-y-4 text-sm">
          {errorMsg && <p className="rounded bg-red-50 p-2.5 text-red-800 dark:bg-red-950 dark:text-red-200" role="alert">{errorMsg}</p>}
          {config?.instructions && <p className="opacity-80">{config.instructions}</p>}
          {config?.eligibility && <p><strong>Eligibility:</strong> {config.eligibility}</p>}
          {config?.remainingAttendees != null && (
            <p className="text-xs font-medium">
              {config.isWaitlistOnly ? 'Capacity reached — Waitlist open' : `Remaining seats: ${config.remainingAttendees}`}
            </p>
          )}

          {format === 'both' && (
            <div className="flex gap-2">
              <button type="button" className={registrationType === 'individual' ? 'membership-link' : 'in-control'} onClick={() => switchType('individual')}>Individual</button>
              <button type="button" className={registrationType === 'team' ? 'membership-link' : 'in-control'} onClick={() => switchType('team')}>Team ({minTeamSize}–{maxTeamSize})</button>
            </div>
          )}

          {registrationType === 'team' && (
            <div className="space-y-3 rounded border p-3 dark:border-slate-700">
              <label className="block">
                <span className="font-medium">Team Name *</span>
                <input className="mt-1 w-full rounded border px-3 py-2" required value={teamName} onChange={e => setTeamName(e.target.value)} />
              </label>
              {teamFields.map(f => renderDynamicField(f, teamCustomAnswers[f.key], val => setTeamCustomAnswers(p => ({ ...p, [f.key]: val }))))}
            </div>
          )}

          <div className="space-y-4">
            {participants.map((p, idx) => (
              <div key={idx} className="space-y-2 rounded border p-3 dark:border-slate-700">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">
                    {registrationType === 'team' ? (idx === 0 ? 'Team Leader' : `Team Member #${idx + 1}`) : 'Participant Details'}
                  </span>
                  {registrationType === 'team' && idx >= minTeamSize && (
                    <button type="button" onClick={() => setParticipants(prev => prev.filter((_, i) => i !== idx))} className="inline-flex items-center gap-1 text-xs text-red-600">
                      <Trash2 size={13} /> Remove
                    </button>
                  )}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input className="rounded border px-3 py-1.5" placeholder="Full Name *" required value={p.fullName} onChange={e => updateParticipant(idx, { fullName: e.target.value })} />
                  <input className="rounded border px-3 py-1.5" placeholder="Email *" type="email" required value={p.email} onChange={e => updateParticipant(idx, { email: e.target.value })} />
                  <input className="rounded border px-3 py-1.5" placeholder="Phone" value={p.phone} onChange={e => updateParticipant(idx, { phone: e.target.value })} />
                  <input className="rounded border px-3 py-1.5" placeholder="Institution" value={p.institution} onChange={e => updateParticipant(idx, { institution: e.target.value })} />
                  <input className="rounded border px-3 py-1.5" placeholder="Course / Branch" value={p.course} onChange={e => updateParticipant(idx, { course: e.target.value })} />
                  <input className="rounded border px-3 py-1.5" placeholder="Academic Year" value={p.academicYear} onChange={e => updateParticipant(idx, { academicYear: e.target.value })} />
                </div>
                {individualFields.map(f => renderDynamicField(f, p.customAnswers?.[f.key], val => updateParticipant(idx, { customAnswers: { ...p.customAnswers, [f.key]: val } })))}
              </div>
            ))}
          </div>

          {registrationType === 'team' && participants.length < maxTeamSize && (
            <button type="button" className="in-control inline-flex items-center gap-1.5" onClick={() => setParticipants(prev => [...prev, emptyParticipant(false)])}>
              <Plus size={14} /> Add team member ({participants.length}/{maxTeamSize})
            </button>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="in-control" onClick={onClose}>Cancel</button>
            <button type="submit" className="membership-link">Review &amp; continue</button>
          </div>
        </form>
      )}
    </dialog>
  );
}
