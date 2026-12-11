import { useEffect, useId, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';

export default function MobileNavigation({ children }) {
  const dialogRef = useRef(null);
  const triggerRef = useRef(null);
  const closeRef = useRef(null);
  const dialogId = useId();
  const { key: locationKey } = useLocation();
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    dialogRef.current.close();
  }, [locationKey]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 64rem)');
    const closeOnDesktop = (event) => {
      if (event.matches && dialogRef.current.open) {
        dialogRef.current.close();
        triggerRef.current.closest('header').querySelector('.site-brand').focus();
      }
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  const openMenu = () => {
    dialogRef.current.showModal();
    closeRef.current.focus();
    setIsOpen(true);
  };

  const closeOnNavigate = (event) => {
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      dialogRef.current.close();
    }
  };

  const wrapTabFocus = (event) => {
    if (event.key !== 'Tab') return;

    const controls = event.currentTarget.querySelectorAll('a[href], button:not(:disabled)');
    const first = controls[0];
    const last = controls[controls.length - 1];
    const boundary = event.shiftKey ? first : last;
    if (document.activeElement === boundary) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="shell-control lg:hidden"
        aria-label="Open navigation menu"
        aria-haspopup="dialog"
        aria-controls={dialogId}
        aria-expanded={isOpen}
        onClick={openMenu}
      >
        <Menu size={20} aria-hidden="true" />
        <span className="hidden min-[25rem]:inline">Menu</span>
      </button>
      <dialog
        ref={dialogRef}
        id={dialogId}
        className="mobile-navigation"
        aria-labelledby={`${dialogId}-title`}
        onClose={() => setIsOpen(dialogRef.current.open)}
        onKeyDown={wrapTabFocus}
        data-lenis-prevent
      >
        <div className="mobile-navigation__content">
          <div className="mobile-navigation__header">
            <h2 id={`${dialogId}-title`}>Menu</h2>
            <button
              ref={closeRef}
              type="button"
              className="shell-control"
              aria-label="Close navigation menu"
              onClick={() => dialogRef.current.close()}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          {children(closeOnNavigate)}
        </div>
      </dialog>
    </>
  );
}
