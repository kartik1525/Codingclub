import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { CLUB_INFO } from '../data/clubInfo.js';

function PolicyDialog({ isOpen, onClose, id, title, closeLabel, children }) {
  const dialogRef = useRef(null);
  const headingRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (isOpen && !dialog.open) {
      dialog.showModal();
      headingRef.current.focus();
    }
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      className="policy-dialog"
      aria-labelledby={id}
      onClose={onClose}
      data-lenis-prevent
    >
      <div className="mb-5 flex items-start justify-between gap-3">
        <h2 id={id} ref={headingRef} tabIndex={-1} className="text-xl font-semibold leading-tight sm:text-2xl">{title}</h2>
        <button
          type="button"
          className="shell-control"
          aria-label="Close dialog"
          onClick={() => dialogRef.current.close()}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="space-y-3 text-sm leading-relaxed text-bbs-muted">{children}</div>
      <div className="mt-6 border-t border-bbs-border pt-4 text-right">
        <button type="button" className="shell-control" onClick={() => dialogRef.current.close()}>
          {closeLabel}
        </button>
      </div>
    </dialog>
  );
}

export function PrivacyModal({ isOpen, onClose }) {
  return (
    <PolicyDialog isOpen={isOpen} onClose={onClose} id="privacy-title" title="Privacy Charter" closeLabel="Close charter">
      <h3 className="font-semibold text-bbs-text">Applications and site interactions</h3>
      <p>Online organizing-team applications are unavailable. The website collects and stores no application records. Contribution choices, filters and terminal history stay in the current page session and reset when you reload.</p>
      <h3 className="font-semibold text-bbs-text">Theme preference</h3>
      <p>The site saves your light or dark theme choice in this browser’s local storage. The choice stays on this browser until you change it or clear the site’s stored data. The site itself sets no cookies and includes no analytics or tracking scripts.</p>
      <h3 className="font-semibold text-bbs-text">External services</h3>
      <p>WhatsApp, linked social accounts and any active external event registration form are separate services. Their privacy practices apply when you follow a link or share information there. The website does not receive or retain submissions from those forms.</p>
      <p>For questions, email <a className="underline break-words" href={`mailto:${CLUB_INFO.socials.email}`}>{CLUB_INFO.socials.email}</a>.</p>
    </PolicyDialog>
  );
}

export function TermsModal({ isOpen, onClose }) {
  return (
    <PolicyDialog isOpen={isOpen} onClose={onClose} id="terms-title" title="Code of Conduct" closeLabel="Close code of conduct">
      <p>Treat fellow students with respect. Welcome people of all backgrounds, identities and skill levels, and keep club spaces free of harassment.</p>
      <h3 className="font-semibold text-bbs-text">Technical integrity</h3>
      <p>Submit your own work in contests and hackathons. Credit others’ work and follow open-source licenses when you reuse it.</p>
      <h3 className="font-semibold text-bbs-text">Working together</h3>
      <p>Give constructive feedback, share what you learn and help newcomers participate.</p>
    </PolicyDialog>
  );
}
