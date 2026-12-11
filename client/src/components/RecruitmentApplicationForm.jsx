import { useState } from 'react';
import { CheckCircle2, Mail } from 'lucide-react';
import { useSubmitRecruitmentApplication } from '../hooks/queries/useRecruitmentQueries.js';

const TYPE_LABELS = {
  CORE_TEAM: 'Core Team Recruitment',
  PERMANENT_VOLUNTEER: 'Permanent Volunteer Recruitment',
  EVENT_VOLUNTEER: 'Event-Specific Volunteer Recruitment',
};

export default function RecruitmentApplicationForm({ drive, defaultInterests = [], officialEmail, onBack }) {
  const submitMutation = useSubmitRecruitmentApplication();
  const [confirmation, setConfirmation] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    institution: '',
    rollNumber: '',
    course: '',
    branch: '',
    academicYear: '',
    graduationYear: '',
    githubUrl: '',
    linkedinUrl: '',
    portfolioUrl: '',
    preferredPositions: drive?.positions?.[0]?.title ? [drive.positions[0].title] : [],
    technicalInterests: defaultInterests,
    skillsText: '',
    experience: '',
    motivation: '',
    availability: '',
    consentAcknowledged: false,
  });
  const [customAnswers, setCustomAnswers] = useState({});

  const togglePosition = (title) => {
    setForm(prev => ({
      ...prev,
      preferredPositions: prev.preferredPositions.includes(title)
        ? prev.preferredPositions.filter(p => p !== title)
        : [...prev.preferredPositions, title],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!form.fullName.trim() || !form.email.trim()) {
      setErrorMsg('Full name and email address are required.');
      return;
    }
    if (!form.consentAcknowledged) {
      setErrorMsg('Please acknowledge the Privacy Charter before submitting.');
      return;
    }

    const payload = {
      fullName: form.fullName.trim(),
      email: form.email.trim().toLowerCase(),
      ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
      ...(form.institution.trim() ? { institution: form.institution.trim() } : {}),
      ...(form.rollNumber.trim() ? { rollNumber: form.rollNumber.trim() } : {}),
      ...(form.course.trim() ? { course: form.course.trim() } : {}),
      ...(form.branch.trim() ? { branch: form.branch.trim() } : {}),
      ...(form.academicYear.trim() ? { academicYear: form.academicYear.trim() } : {}),
      ...(form.graduationYear ? { graduationYear: Number(form.graduationYear) } : {}),
      ...(form.githubUrl.trim() ? { githubUrl: form.githubUrl.trim() } : {}),
      ...(form.linkedinUrl.trim() ? { linkedinUrl: form.linkedinUrl.trim() } : {}),
      ...(form.portfolioUrl.trim() ? { portfolioUrl: form.portfolioUrl.trim() } : {}),
      preferredPositions: form.preferredPositions,
      technicalInterests: form.technicalInterests,
      skills: form.skillsText ? form.skillsText.split(',').map(s => s.trim()).filter(Boolean) : [],
      ...(form.experience.trim() ? { experience: form.experience.trim() } : {}),
      ...(form.motivation.trim() ? { motivation: form.motivation.trim() } : {}),
      ...(form.availability.trim() ? { availability: form.availability.trim() } : {}),
      customAnswers,
      consentAcknowledged: true,
    };

    try {
      const result = await submitMutation.mutateAsync({ slug: drive.slug, body: payload });
      setConfirmation(result);
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to submit application. Please check your details and try again.');
    }
  };

  if (confirmation) {
    return (
      <div className="in-form in-copy" role="status" aria-live="polite">
        <div className="flex items-center gap-2">
          <CheckCircle2 size={22} className="in-accent" aria-hidden="true" />
          <h2 className="in-title" id="application-title">Application received</h2>
        </div>
        <p className="in-form__note" id="application-status">
          <strong>Reference Number:</strong> <code>{confirmation.referenceNumber}</code>
        </p>
        <p>
          Your application for <strong>{confirmation.driveTitle}</strong> ({TYPE_LABELS[confirmation.recruitmentType] || confirmation.recruitmentType}) has been recorded with status <strong>{confirmation.status}</strong>.
        </p>
        <p>
          Authorized club reviewers will evaluate submitted applications after the review window begins. Keep your reference number for future enquiries.
        </p>
        {(confirmation.officialEmail || officialEmail) && (
          <div className="in-actions">
            <a className="in-text-link" href={`mailto:${confirmation.officialEmail || officialEmail}`}>
              Contact the club <Mail size={17} aria-hidden="true" />
            </a>
          </div>
        )}
      </div>
    );
  }

  return (
    <form className="in-form in-copy" onSubmit={handleSubmit} noValidate>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="in-title" id="application-title">{drive.title}</h2>
        {onBack && (
          <button type="button" className="in-control" onClick={onBack}>Change drive</button>
        )}
      </div>
      <p className="in-form__note" id="application-status">
        <strong>{TYPE_LABELS[drive.recruitmentType] || drive.recruitmentType}</strong>
        {drive.closesAt ? ` · Closes ${new Date(drive.closesAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}` : ''}
      </p>
      {drive.eligibility && <p><strong>Eligibility:</strong> {drive.eligibility}</p>}
      {drive.instructions && <p>{drive.instructions}</p>}

      {errorMsg && (
        <p className="in-event__closed" role="alert">{errorMsg}</p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span>Full name *</span>
          <input className="mt-1 w-full rounded border px-3 py-2" required value={form.fullName} onChange={e => setForm(p => ({ ...p, fullName: e.target.value }))} />
        </label>
        <label className="block text-sm">
          <span>Email address *</span>
          <input className="mt-1 w-full rounded border px-3 py-2" type="email" required value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
        </label>
        <label className="block text-sm">
          <span>Phone number</span>
          <input className="mt-1 w-full rounded border px-3 py-2" type="tel" value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} />
        </label>
        <label className="block text-sm">
          <span>Institution / College</span>
          <input className="mt-1 w-full rounded border px-3 py-2" value={form.institution} onChange={e => setForm(p => ({ ...p, institution: e.target.value }))} />
        </label>
        <label className="block text-sm">
          <span>Course &amp; Branch</span>
          <input className="mt-1 w-full rounded border px-3 py-2" placeholder="e.g. B.Tech CSE" value={form.course} onChange={e => setForm(p => ({ ...p, course: e.target.value }))} />
        </label>
        <label className="block text-sm">
          <span>Academic Year</span>
          <input className="mt-1 w-full rounded border px-3 py-2" placeholder="e.g. 2nd Year" value={form.academicYear} onChange={e => setForm(p => ({ ...p, academicYear: e.target.value }))} />
        </label>
      </div>

      {drive.positions?.length > 0 && (
        <fieldset className="in-filter">
          <legend>Preferred positions</legend>
          <div className="in-controls">
            {drive.positions.map(pos => (
              <label key={pos.key || pos.title} className="in-choice">
                <input
                  type="checkbox"
                  checked={form.preferredPositions.includes(pos.title)}
                  onChange={() => togglePosition(pos.title)}
                />
                <span className="in-control">{pos.title}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <label className="block text-sm">
        <span>Relevant skills (comma-separated)</span>
        <input className="mt-1 w-full rounded border px-3 py-2" placeholder="React, Python, Event Coordination" value={form.skillsText} onChange={e => setForm(p => ({ ...p, skillsText: e.target.value }))} />
      </label>

      <label className="block text-sm">
        <span>Relevant experience &amp; motivation</span>
        <textarea className="mt-1 w-full rounded border px-3 py-2" rows={3} value={form.motivation} onChange={e => setForm(p => ({ ...p, motivation: e.target.value }))} />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span>GitHub profile (optional)</span>
          <input className="mt-1 w-full rounded border px-3 py-2" type="url" placeholder="https://github.com/..." value={form.githubUrl} onChange={e => setForm(p => ({ ...p, githubUrl: e.target.value }))} />
        </label>
        <label className="block text-sm">
          <span>LinkedIn profile (optional)</span>
          <input className="mt-1 w-full rounded border px-3 py-2" type="url" placeholder="https://linkedin.com/in/..." value={form.linkedinUrl} onChange={e => setForm(p => ({ ...p, linkedinUrl: e.target.value }))} />
        </label>
      </div>

      {(drive.formFields ?? []).map(field => {
        const val = customAnswers[field.key] ?? (field.type === 'multi_select' ? [] : field.type === 'checkbox' ? false : '');
        const updateAns = (nextVal) => setCustomAnswers(prev => ({ ...prev, [field.key]: nextVal }));

        return (
          <div key={field.key} className="block text-sm">
            <label className="font-medium">
              {field.label}{field.required ? ' *' : ''}
            </label>
            {field.helpText && <p className="text-xs opacity-75">{field.helpText}</p>}

            {(field.type === 'short_text' || field.type === 'url') && (
              <input
                className="mt-1 w-full rounded border px-3 py-2"
                type={field.type === 'url' ? 'url' : 'text'}
                required={field.required}
                value={val}
                onChange={e => updateAns(e.target.value)}
              />
            )}
            {field.type === 'long_text' && (
              <textarea
                className="mt-1 w-full rounded border px-3 py-2"
                rows={3}
                required={field.required}
                value={val}
                onChange={e => updateAns(e.target.value)}
              />
            )}
            {field.type === 'number' && (
              <input
                className="mt-1 w-full rounded border px-3 py-2"
                type="number"
                required={field.required}
                value={val}
                onChange={e => updateAns(e.target.value)}
              />
            )}
            {(field.type === 'dropdown' || field.type === 'single_select') && (
              <select
                className="mt-1 w-full rounded border px-3 py-2"
                required={field.required}
                value={val}
                onChange={e => updateAns(e.target.value)}
              >
                <option value="">Select…</option>
                {(field.options ?? []).map(opt => <option key={opt} value={opt}>{opt}</option>)}
              </select>
            )}
            {field.type === 'multi_select' && (
              <div className="mt-1 flex flex-wrap gap-2">
                {(field.options ?? []).map(opt => (
                  <label key={opt} className="inline-flex items-center gap-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={Array.isArray(val) && val.includes(opt)}
                      onChange={() => {
                        const arr = Array.isArray(val) ? val : [];
                        updateAns(arr.includes(opt) ? arr.filter(x => x !== opt) : [...arr, opt]);
                      }}
                    />
                    {opt}
                  </label>
                ))}
              </div>
            )}
            {field.type === 'checkbox' && (
              <label className="mt-1 inline-flex items-center gap-2">
                <input type="checkbox" checked={Boolean(val)} onChange={e => updateAns(e.target.checked)} />
                <span>Yes</span>
              </label>
            )}
          </div>
        );
      })}

      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={form.consentAcknowledged}
          onChange={e => setForm(p => ({ ...p, consentAcknowledged: e.target.checked }))}
          className="mt-1"
        />
        <span>I acknowledge that my application information will be reviewed by authorized BBS Coding Club coordinators in accordance with the club Privacy Charter.</span>
      </label>

      <div className="in-actions">
        <button type="submit" className="membership-link" disabled={submitMutation.isPending}>
          {submitMutation.isPending ? 'Submitting…' : 'Submit application'}
        </button>
      </div>
    </form>
  );
}
