import { useState, useEffect, useLayoutEffect, useId, useRef } from 'react';
import { X, ChevronLeft, ChevronRight, Calendar, Camera } from 'lucide-react';

/**
 * EventGalleryModal - Editorial Light-Theme-First Event Photo Gallery
 * 
 * Features:
 * - Light editorial/technical design system matching BBS Coding Club aesthetic.
 * - Controlled content width (max-w-5xl / 6xl) with balanced whitespace.
 * - Structured compact header with title, category, date, counter, and CLOSE GALLERY button.
 * - Large centered primary image with clean proportional aspect ratio & comfortable padding.
 * - Previous/Next controls aligned with the image stage rather than screen edges.
 * - Clean horizontal thumbnail rail with smooth auto-scroll to active index.
 * - Keyboard navigation (ArrowLeft, ArrowRight, Escape) and touch swipe gestures.
 * - Supports both light and dark modes with light mode as the primary experience.
 */
export default function EventGalleryModal({ onClose, event, returnFocusTo, initialIndex = 0 }) {
  const gallery = event.gallery ?? [];
  const total = gallery.length;
  const [currentIndex, setCurrentIndex] = useState(() => Math.max(0, Math.min(initialIndex, total - 1)));
  const [direction, setDirection] = useState('next');
  const [failedImage, setFailedImage] = useState(null);
  const touchStartRef = useRef(null);
  const thumbnailRailRef = useRef(null);
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const titleId = useId();

  // Auto-scroll active thumbnail into view
  useEffect(() => {
    const rail = thumbnailRailRef.current;
    const activeThumb = rail?.children[currentIndex];
    if (!activeThumb) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const left = rail.scrollLeft + activeThumb.getBoundingClientRect().left - rail.getBoundingClientRect().left
      - (rail.clientWidth - activeThumb.offsetWidth) / 2;
    rail.scrollTo({ left, behavior: reducedMotion ? 'instant' : 'smooth' });
  }, [currentIndex]);

  // Next / Prev navigation handlers
  function handleNext() {
    if (total <= 1) return;
    setDirection('next');
    setCurrentIndex((prev) => (prev + 1) % total);
  }

  function handlePrev() {
    if (total <= 1) return;
    setDirection('prev');
    setCurrentIndex((prev) => (prev - 1 + total) % total);
  }

  function goToIndex(index) {
    if (index === currentIndex) return;
    setDirection(index > currentIndex ? 'next' : 'prev');
    setCurrentIndex(index);
  }

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const trigger = returnFocusTo ?? document.activeElement;
    dialog.showModal();
    closeButtonRef.current.focus();
    return () => {
      dialog.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [returnFocusTo]);

  const handleKeyDown = (event) => {
    if (total > 1 && !event.altKey && !event.ctrlKey && !event.metaKey && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
      event.preventDefault();
      if (event.key === 'ArrowRight') handleNext();
      else handlePrev();
    }
  };

  // Touch handlers for mobile swipe navigation
  const handleTouchStart = (e) => {
    touchStartRef.current = e.touches.length === 1 && !e.target.closest('button') ? e.touches[0] : null;
  };

  const handleTouchEnd = (e) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = e.changedTouches[0];
    if (!start || !touch) return;
    const diffX = touch.clientX - start.clientX;
    const diffY = touch.clientY - start.clientY;

    // Minimum swipe threshold of 45px and predominantly horizontal
    if (Math.abs(diffX) > 45 && Math.abs(diffX) > Math.abs(diffY)) {
      if (diffX < 0) {
        handleNext();
      } else {
        handlePrev();
      }
    }
  };

  const currentImage = gallery[currentIndex];
  const formattedCurrent = String(currentIndex + 1).padStart(2, '0');
  const formattedTotal = String(total).padStart(2, '0');

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="event-gallery-dialog fixed inset-0 bg-bbs-bg/80 dark:bg-black/85 m-0 h-dvh w-full max-h-none max-w-none overflow-y-auto open:flex items-center justify-center p-3 sm:p-6 lg:p-8 text-bbs-text"
      data-lenis-prevent
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onKeyDown={handleKeyDown}
      onClick={(e) => {
        // Clicking outer backdrop directly closes the gallery
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => { touchStartRef.current = null; }}
    >
      {/* Editorial Gallery Card Container */}
      <div 
        className="w-full max-w-5xl xl:max-w-6xl bg-bbs-surface border border-bbs-border rounded-xl shadow-2xl overflow-hidden flex flex-col my-auto transition-colors duration-200"
      >
        {/* 1. Compact Structured Editorial Header */}
        <header className="w-full px-4 sm:px-6 py-3.5 sm:py-4 border-b border-bbs-border bg-bbs-surface flex items-center justify-between gap-4 flex-wrap sm:flex-nowrap">
          {/* Left: Category Badge & Title Metadata */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <span className="shrink-0 px-2.5 py-0.5 rounded text-xs font-semibold text-bbs-accent bg-bbs-raised border border-bbs-border uppercase tracking-wide">
              {event.category}
            </span>
            <div className="flex items-center gap-2 min-w-0">
              <h2 id={titleId} className="font-display font-semibold text-base sm:text-lg lg:text-xl text-bbs-text break-words">
                {event.title}<span className="sr-only"> photo gallery</span>
              </h2>
              {event.formattedDate && (
                <span className="hidden md:inline-flex items-center gap-1 text-xs font-medium text-bbs-muted shrink-0">
                  <span aria-hidden="true">·</span>
                  <Calendar className="w-3.5 h-3.5 text-bbs-dim" aria-hidden="true" />
                  <span>{event.formattedDate}</span>
                </span>
              )}
            </div>
          </div>

          {/* Right: Counter & Close Action */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0 ml-auto sm:ml-0">
            {/* Technical Image Counter */}
            {total > 0 && <div aria-hidden="true" className="flex items-center gap-1.5 text-xs font-semibold text-bbs-accent px-3 py-1 rounded bg-bbs-raised border border-bbs-border shadow-xs">
              <Camera className="w-3.5 h-3.5 text-bbs-accent" />
              <span>{formattedCurrent}</span>
              <span className="text-bbs-dim">/</span>
              <span>{formattedTotal}</span>
            </div>}

            {/* Clear CLOSE GALLERY Action */}
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close gallery"
              aria-keyshortcuts="Escape"
              className="inline-flex min-h-11 items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold text-bbs-muted hover:text-bbs-text bg-bbs-raised hover:bg-bbs-hover border border-bbs-border hover:border-bbs-accent transition-all cursor-pointer group"
            >
              <span aria-hidden="true" className="hidden sm:inline text-bbs-dim group-hover:text-bbs-text transition-colors">[ESC]</span>
              <span>CLOSE</span>
              <X className="w-4 h-4 text-bbs-muted group-hover:text-bbs-text transition-colors" aria-hidden="true" />
            </button>
          </div>
        </header>

        {total === 0 ? <p className="p-6 sm:p-8 text-bbs-muted">Verified photos are currently unavailable for this event.</p> : <>
        {/* 2. Centered Primary Image Stage with Aligned Controls */}
        <div className="relative w-full bg-bbs-raised/30 dark:bg-bbs-raised/20 border-b border-bbs-border flex items-center justify-center p-4 sm:p-6 lg:p-8 min-h-[340px] sm:min-h-[440px] lg:min-h-[500px]">
          {/* Previous Button (Aligned directly inside stage) */}
          {total > 1 && (
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous image (Left Arrow)"
              className="absolute left-3 sm:left-6 z-20 w-11 h-11 rounded-full bg-bbs-surface hover:bg-bbs-accent border border-bbs-border hover:border-bbs-accent text-bbs-text hover:text-bbs-on-accent flex items-center justify-center transition-all shadow-md active:scale-95 cursor-pointer group"
            >
              <ChevronLeft className="w-5 h-5 group-hover:-translate-x-0.5 transition-transform" aria-hidden="true" />
            </button>
          )}

          {/* Centered Image with Clean Proportional Aspect Ratio */}
          <div className="relative flex items-center justify-center w-full max-h-[50vh] sm:max-h-[56vh] xl:max-h-[60vh]">
            {failedImage === currentImage ? <p role="status" className="px-14 text-center text-bbs-muted">This photo could not be loaded.</p> : <img
              key={`${event.id}-${currentIndex}`}
              src={currentImage}
              alt={event.galleryAlt?.[currentIndex] || `${event.title} - Photo ${currentIndex + 1} of ${total}`}
              className={`max-h-[50vh] sm:max-h-[56vh] xl:max-h-[60vh] max-w-full w-auto object-contain rounded-lg border border-bbs-border shadow-lg bg-bbs-surface ${
                direction === 'next' ? 'gallery-anim-next' : 'gallery-anim-prev'
              }`}
              draggable={false}
              onError={() => setFailedImage(currentImage)}
            />}
          </div>

          {/* Next Button (Aligned directly inside stage) */}
          {total > 1 && (
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next image (Right Arrow)"
              className="absolute right-3 sm:right-6 z-20 w-11 h-11 rounded-full bg-bbs-surface hover:bg-bbs-accent border border-bbs-border hover:border-bbs-accent text-bbs-text hover:text-bbs-on-accent flex items-center justify-center transition-all shadow-md active:scale-95 cursor-pointer group"
            >
              <ChevronRight className="w-5 h-5 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* 3. Clean Horizontal Thumbnail Rail */}
        {total > 1 && (
          <div className="w-full px-4 sm:px-6 py-3.5 bg-bbs-surface border-b border-bbs-border/60">
            <div
              ref={thumbnailRailRef}
              className="w-full flex items-center justify-start sm:justify-center gap-2 sm:gap-2.5 overflow-x-auto scrollbar-none py-1 px-1 snap-x"
            >
              {gallery.map((imgSrc, idx) => {
                const isActive = idx === currentIndex;
                return (
                  <button
                    key={imgSrc}
                    type="button"
                    onClick={() => goToIndex(idx)}
                    aria-label={`Jump to photo ${idx + 1}`}
                    aria-current={isActive ? 'true' : undefined}
                    className={`relative shrink-0 w-14 h-11 sm:w-18 sm:h-13 rounded-md overflow-hidden border transition-all cursor-pointer snap-center bg-bbs-raised ${
                      isActive
                        ? 'border-bbs-accent ring-2 ring-bbs-accent/40 shadow-sm scale-105 opacity-100'
                        : 'border-bbs-border opacity-45 hover:opacity-90 hover:border-bbs-border-focus'
                    }`}
                  >
                    <img
                      src={imgSrc}
                      alt=""
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. Compact Editorial Footer with Shortcuts & Context */}
        <footer className="w-full px-4 sm:px-6 py-2.5 bg-bbs-raised/40 flex items-center justify-between text-bbs-dim text-xs font-medium">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-bbs-accent inline-block" aria-hidden="true" />
            <span className="text-bbs-text font-semibold" role="status">PHOTO {formattedCurrent} OF {formattedTotal}</span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline">Use ← / → to navigate</span>
            <span className="hidden sm:inline text-bbs-border">•</span>
            <span className="hidden sm:inline">ESC to close</span>
            <span className="sm:hidden">Swipe to navigate</span>
          </div>
        </footer>
        </>}
      </div>
    </dialog>
  );
}
