import { useEffect } from 'react';

export default function SmoothScroll({ children }) {
  useEffect(() => {
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let cancelled = false;
    let stopScrolling;

    const applyMotionPreference = async () => {
      stopScrolling?.();
      stopScrolling = undefined;
      if (motionPreference.matches) return;

      const [{ default: Lenis }] = await Promise.all([
        import('lenis'),
        import('lenis/dist/lenis.css'),
      ]);
      if (cancelled || motionPreference.matches) return;

      const lenis = new Lenis({
        duration: 1.1,
        wheelMultiplier: 0.95,
        touchMultiplier: 1.5,
        stopInertiaOnNavigate: true,
      });

      let rafId = 0;
      const tick = (time) => {
        lenis.raf(time);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);

      stopScrolling = () => {
        cancelAnimationFrame(rafId);
        lenis.destroy();
      };
    };

    applyMotionPreference();
    motionPreference.addEventListener('change', applyMotionPreference);
    return () => {
      cancelled = true;
      motionPreference.removeEventListener('change', applyMotionPreference);
      stopScrolling?.();
    };
  }, []);

  return children;
}
