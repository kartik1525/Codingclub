import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { InlineAlert, LoadingSkeleton } from '../../components/feedback/Feedback.jsx';
import { useToast } from '../../components/feedback/ToastProvider.jsx';
import { FormField, useUnsavedChangesWarning } from '../../components/forms/FormField.jsx';
import { PageHeader } from '../../components/data-display/PageHeader.jsx';
import { Card, Input, Textarea } from '../../components/ui/Primitives.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { useCmsDetail, useCmsMutations } from '../../hooks/useCmsResource.js';
import { can } from '../../lib/permissions.js';
import { ContentEditorShell } from '../content/ContentEditorShell.jsx';
import { RevisionHistory } from '../content/RevisionHistory.jsx';
import { VersionConflictDialog } from '../content/VersionConflictDialog.jsx';
import { MediaPicker } from '../media/MediaPicker.jsx';

const TABS = [
  { id: 'general', label: 'General' },
  { id: 'contact', label: 'Contact & Social' },
  { id: 'branding', label: 'Branding' },
  { id: 'seo', label: 'Website & SEO' },
  { id: 'policies', label: 'Policies' },
  { id: 'membership', label: 'Membership' },
];

function cloneSettings(doc) {
  return {
    clubName: doc?.clubName || '',
    institutionalAffiliation: doc?.institutionalAffiliation || '',
    tagline: doc?.tagline || '',
    description: doc?.description || '',
    establishmentYear: doc?.establishmentYear ?? '',
    officialEmail: doc?.officialEmail || '',
    whatsappUrl: doc?.whatsappUrl || '',
    institutionWebsite: doc?.institutionWebsite || '',
    socialLinks: {
      github: doc?.socialLinks?.github || '',
      linkedin: doc?.socialLinks?.linkedin || '',
      instagram: doc?.socialLinks?.instagram || '',
      twitter: doc?.socialLinks?.twitter || '',
      youtube: doc?.socialLinks?.youtube || '',
    },
    clubLogo: doc?.clubLogo ?? null,
    institutionLogo: doc?.institutionLogo ?? null,
    defaultSeo: {
      title: doc?.defaultSeo?.title || '',
      description: doc?.defaultSeo?.description || '',
    },
    footer: {
      copyrightText: doc?.footer?.copyrightText || '',
      disclaimer: doc?.footer?.disclaimer || '',
    },
    privacyCharter: doc?.privacyCharter || '',
    codeOfConduct: doc?.codeOfConduct || '',
    membership: {
      applicationsOpen: Boolean(doc?.membership?.applicationsOpen),
      statusMessage: doc?.membership?.statusMessage || '',
      unavailableNotice: doc?.membership?.unavailableNotice || '',
    },
  };
}

export default function SiteSettingsPage() {
  const toast = useToast();
  const { data: auth } = useCurrentAdmin();
  const permissions = auth?.permissions ?? [];
  const canGeneral = can(permissions, 'settings:update');
  const canSensitive = can(permissions, 'settings:manage');
  const canPublish = can(permissions, 'settings:manage');

  const { data: doc, isLoading, isError, error, refetch } = useCmsDetail('settings', 'site-settings', true);
  const { update, lifecycle } = useCmsMutations('settings');

  const [tab, setTab] = useState('general');
  const [form, setForm] = useState(() => cloneSettings(null));
  const [isDirty, setIsDirty] = useState(false);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [apiError, setApiError] = useState(null);

  useUnsavedChangesWarning(isDirty);

  useEffect(() => {
    if (!doc) return;
    setForm(cloneSettings(doc));
    setIsDirty(false);
  }, [doc]);

  const setField = (key, value) => {
    setForm(prev => ({ ...prev, [key]: value }));
    setIsDirty(true);
  };

  const onSave = async () => {
    setApiError(null);
    const generalPayload = {
      tagline: form.tagline.trim() || null,
      description: form.description.trim() || null,
      establishmentYear: form.establishmentYear ? Number(form.establishmentYear) : null,
      whatsappUrl: form.whatsappUrl.trim() || null,
      socialLinks: {
        github: form.socialLinks.github.trim() || null,
        linkedin: form.socialLinks.linkedin.trim() || null,
        instagram: form.socialLinks.instagram.trim() || null,
        twitter: form.socialLinks.twitter.trim() || null,
        youtube: form.socialLinks.youtube.trim() || null,
      },
      defaultSeo: {
        title: form.defaultSeo.title.trim() || null,
        description: form.defaultSeo.description.trim() || null,
      },
      footer: {
        copyrightText: form.footer.copyrightText.trim() || null,
        disclaimer: form.footer.disclaimer.trim() || null,
      },
      membership: {
        applicationsOpen: Boolean(form.membership.applicationsOpen),
        statusMessage: form.membership.statusMessage.trim() || null,
        unavailableNotice: form.membership.unavailableNotice.trim() || null,
      },
      version: doc.__v,
    };

    const sensitivePayload = canSensitive ? {
      clubName: form.clubName.trim(),
      institutionalAffiliation: form.institutionalAffiliation.trim(),
      officialEmail: form.officialEmail.trim(),
      institutionWebsite: form.institutionWebsite.trim() || null,
      clubLogo: form.clubLogo?._id ?? form.clubLogo ?? null,
      institutionLogo: form.institutionLogo?._id ?? form.institutionLogo ?? null,
      privacyCharter: form.privacyCharter.trim() || null,
      codeOfConduct: form.codeOfConduct.trim() || null,
    } : {};

    try {
      await update.mutateAsync({ id: 'site-settings', body: { ...generalPayload, ...sensitivePayload } });
      setIsDirty(false);
      toast?.pushToast({ title: 'Settings draft saved', tone: 'success' });
    } catch (err) {
      if (err.isConflict) setConflictOpen(true);
      else setApiError(err.message);
    }
  };

  const onPublish = async () => {
    setApiError(null);
    try {
      await lifecycle.mutateAsync({ id: 'site-settings', action: 'publish', body: { version: doc.__v } });
      toast?.pushToast({ title: 'Site settings published', tone: 'success' });
    } catch (err) {
      if (err.isConflict) setConflictOpen(true);
      else setApiError(err.message);
    }
  };

  if (isLoading) return <LoadingSkeleton lines={5} />;
  if (isError) return <InlineAlert tone="error" title="Could not load settings">{error?.message}</InlineAlert>;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Site Settings"
        description="Manage institutional identity, verified destinations, default SEO, policies, and membership availability."
        breadcrumbs={[{ label: 'Website Management' }, { label: 'Site Settings' }]}
      />

      {!canSensitive && (
        <InlineAlert tone="info" title="Sensitive institutional fields are read-only">
          <span className="inline-flex items-center gap-1.5">
            <Lock size={14} /> Changing club identity, official email, logos, or legal policies requires Super Admin (`settings:manage`) permission.
          </span>
        </InlineAlert>
      )}

      <div className="flex flex-wrap gap-1.5 border-b border-border pb-2" role="tablist">
        {TABS.map(item => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
              tab === item.id
                ? 'bg-navy text-white dark:bg-gold dark:text-navy'
                : 'text-muted hover:bg-surface-muted hover:text-ink'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <ContentEditorShell
        doc={doc}
        isDirty={isDirty}
        isSaving={update.isPending}
        isPublishing={lifecycle.isPending}
        canEdit={canGeneral || canSensitive}
        canPublish={canPublish}
        errorMessage={apiError}
        onSaveDraft={onSave}
        onDiscard={() => {
          setForm(cloneSettings(doc));
          setIsDirty(false);
        }}
        onPublish={onPublish}
      >
        {tab === 'general' && (
          <Card className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="set-club-name" label="Club Name (Super Admin)">
                <Input id="set-club-name" value={form.clubName} disabled={!canSensitive} onChange={e => setField('clubName', e.target.value)} />
              </FormField>
              <FormField id="set-year" label="Establishment Year">
                <Input id="set-year" type="number" value={form.establishmentYear} disabled={!canGeneral} onChange={e => setField('establishmentYear', e.target.value)} />
              </FormField>
            </div>
            <FormField id="set-affiliation" label="Institutional Affiliation (Super Admin)">
              <Input id="set-affiliation" value={form.institutionalAffiliation} disabled={!canSensitive} onChange={e => setField('institutionalAffiliation', e.target.value)} />
            </FormField>
            <FormField id="set-tagline" label="Tagline">
              <Input id="set-tagline" value={form.tagline} disabled={!canGeneral} onChange={e => setField('tagline', e.target.value)} />
            </FormField>
            <FormField id="set-desc" label="Club Description">
              <Textarea id="set-desc" rows={3} value={form.description} disabled={!canGeneral} onChange={e => setField('description', e.target.value)} />
            </FormField>
          </Card>
        )}

        {tab === 'contact' && (
          <Card className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="set-email" label="Official Email (Super Admin)">
                <Input id="set-email" type="email" value={form.officialEmail} disabled={!canSensitive} onChange={e => setField('officialEmail', e.target.value)} />
              </FormField>
              <FormField id="set-whatsapp" label="WhatsApp Community URL">
                <Input id="set-whatsapp" type="url" value={form.whatsappUrl} disabled={!canGeneral} onChange={e => setField('whatsappUrl', e.target.value)} />
              </FormField>
            </div>
            <FormField id="set-inst-web" label="Institution Website URL (Super Admin)">
              <Input id="set-inst-web" type="url" value={form.institutionWebsite} disabled={!canSensitive} onChange={e => setField('institutionWebsite', e.target.value)} />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              {['github', 'linkedin', 'instagram', 'twitter', 'youtube'].map(network => (
                <FormField key={network} id={`set-social-${network}`} label={`${network[0].toUpperCase()}${network.slice(1)} URL`}>
                  <Input
                    id={`set-social-${network}`}
                    type="url"
                    value={form.socialLinks[network]}
                    disabled={!canGeneral}
                    onChange={e => {
                      setForm(prev => ({ ...prev, socialLinks: { ...prev.socialLinks, [network]: e.target.value } }));
                      setIsDirty(true);
                    }}
                  />
                </FormField>
              ))}
            </div>
          </Card>
        )}

        {tab === 'branding' && (
          <Card className="space-y-6">
            <MediaPicker
              label="Club Logo (Super Admin)"
              category="institutional"
              value={form.clubLogo}
              disabled={!canSensitive}
              onChange={val => setField('clubLogo', val)}
            />
            <MediaPicker
              label="Institution Logo (Super Admin)"
              category="institutional"
              value={form.institutionLogo}
              disabled={!canSensitive}
              onChange={val => setField('institutionLogo', val)}
            />
          </Card>
        )}

        {tab === 'seo' && (
          <Card className="space-y-4">
            <FormField id="set-seo-title" label="Default SEO Title">
              <Input
                id="set-seo-title"
                value={form.defaultSeo.title}
                disabled={!canGeneral}
                onChange={e => {
                  setForm(prev => ({ ...prev, defaultSeo: { ...prev.defaultSeo, title: e.target.value } }));
                  setIsDirty(true);
                }}
              />
            </FormField>
            <FormField id="set-seo-desc" label="Default SEO Description">
              <Textarea
                id="set-seo-desc"
                rows={3}
                value={form.defaultSeo.description}
                disabled={!canGeneral}
                onChange={e => {
                  setForm(prev => ({ ...prev, defaultSeo: { ...prev.defaultSeo, description: e.target.value } }));
                  setIsDirty(true);
                }}
              />
            </FormField>
            <FormField id="set-footer-copy" label="Footer Copyright Text">
              <Input
                id="set-footer-copy"
                value={form.footer.copyrightText}
                disabled={!canGeneral}
                onChange={e => {
                  setForm(prev => ({ ...prev, footer: { ...prev.footer, copyrightText: e.target.value } }));
                  setIsDirty(true);
                }}
              />
            </FormField>
            <FormField id="set-footer-disc" label="Footer Disclaimer">
              <Textarea
                id="set-footer-disc"
                rows={2}
                value={form.footer.disclaimer}
                disabled={!canGeneral}
                onChange={e => {
                  setForm(prev => ({ ...prev, footer: { ...prev.footer, disclaimer: e.target.value } }));
                  setIsDirty(true);
                }}
              />
            </FormField>
          </Card>
        )}

        {tab === 'policies' && (
          <Card className="space-y-4">
            <FormField id="set-privacy" label="Privacy Charter (Super Admin)">
              <Textarea id="set-privacy" rows={5} value={form.privacyCharter} disabled={!canSensitive} onChange={e => setField('privacyCharter', e.target.value)} />
            </FormField>
            <FormField id="set-conduct" label="Code of Conduct (Super Admin)">
              <Textarea id="set-conduct" rows={5} value={form.codeOfConduct} disabled={!canSensitive} onChange={e => setField('codeOfConduct', e.target.value)} />
            </FormField>
          </Card>
        )}

        {tab === 'membership' && (
          <Card className="space-y-4">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-ink">
              <input
                type="checkbox"
                checked={form.membership.applicationsOpen}
                disabled={!canGeneral}
                onChange={e => {
                  setForm(prev => ({ ...prev, membership: { ...prev.membership, applicationsOpen: e.target.checked } }));
                  setIsDirty(true);
                }}
              />
              Membership applications open (Batch 15 intake)
            </label>
            <FormField id="set-mem-msg" label="Membership Status Message">
              <Input
                id="set-mem-msg"
                value={form.membership.statusMessage}
                disabled={!canGeneral}
                onChange={e => {
                  setForm(prev => ({ ...prev, membership: { ...prev.membership, statusMessage: e.target.value } }));
                  setIsDirty(true);
                }}
              />
            </FormField>
            <FormField id="set-mem-unavail" label="Unavailable Notice">
              <Textarea
                id="set-mem-unavail"
                rows={3}
                value={form.membership.unavailableNotice}
                disabled={!canGeneral}
                onChange={e => {
                  setForm(prev => ({ ...prev, membership: { ...prev.membership, unavailableNotice: e.target.value } }));
                  setIsDirty(true);
                }}
              />
            </FormField>
          </Card>
        )}

        <RevisionHistory
          resource="settings"
          idOrPage="site-settings"
          currentPublishedRevision={doc?.publishedRevision}
          canRollback={canSensitive}
          version={doc?.__v}
          onRollbackSuccess={() => refetch()}
        />
      </ContentEditorShell>

      <VersionConflictDialog
        open={conflictOpen}
        onClose={() => setConflictOpen(false)}
        onReload={() => {
          setConflictOpen(false);
          refetch();
        }}
      />
    </div>
  );
}
