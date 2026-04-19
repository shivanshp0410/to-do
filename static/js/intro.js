/**
 * intro.js — Cool Dynamic Classic Boot Sequence
 */

(function () {
  'use strict';

  const overlay = document.getElementById('intro-overlay');
  const centerEl = document.getElementById('intro-classic-center');
  const icon = centerEl ? centerEl.querySelector('.classic-logo-icon') : null;
  const title = centerEl ? centerEl.querySelector('.classic-title') : null;
  const sidebar = document.querySelector('.sidebar');
  const mainWrap = document.querySelector('.main-wrapper');
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isCompactViewport = window.matchMedia('(max-width: 768px)').matches;

  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  const scaleForViewport = (scale) => {
    const viewportFactor = isCompactViewport ? 0.94 : 1;
    return (scale * viewportFactor).toFixed(3);
  };

  function setCenterState({
    opacity,
    scale,
    y = 0,
    centerDuration = '900ms',
    centerEase = 'cubic-bezier(0.22, 1, 0.36, 1)',
    iconRotate = 0,
    iconScale = 1,
    iconDuration = '700ms',
    iconGlow = 'drop-shadow(0 0 18px rgba(124, 58, 237, 0.45))',
    letterSpacing = '0.16rem',
    titleDuration = '900ms',
    titleGlow = 'drop-shadow(0 0 18px rgba(167, 139, 250, 0.18))',
  }) {
    if (!centerEl || !icon || !title) return;

    centerEl.style.transition = `opacity ${centerDuration} ease, transform ${centerDuration} ${centerEase}`;
    centerEl.style.opacity = String(opacity);
    centerEl.style.transform = `translateY(${y}px) scale(${scaleForViewport(scale)})`;

    icon.style.transition = `transform ${iconDuration} ease, filter ${iconDuration} ease`;
    icon.style.transform = `rotate(${iconRotate}deg) scale(${iconScale})`;
    icon.style.filter = iconGlow;

    title.style.transition = `letter-spacing ${titleDuration} ease, filter ${titleDuration} ease, transform ${titleDuration} ease`;
    title.style.letterSpacing = letterSpacing;
    title.style.filter = titleGlow;
  }

  function finalizeIntro() {
    document.body.classList.remove('app-loading');
    overlay.style.display = 'none';
    overlay.classList.remove('phase-out');
    if (sidebar) sidebar.classList.remove('intro-enter');
    if (mainWrap) {
      mainWrap.classList.remove('intro-enter');
      mainWrap.style.animationDelay = '';
    }
  }

  async function runIntro() {
    if (!overlay || !sidebar || !mainWrap) return;

    if (prefersReducedMotion) {
      finalizeIntro();
      return;
    }

    try {
      if (centerEl && icon && title) {
        requestAnimationFrame(() => {
          setCenterState({
            opacity: 1,
            scale: 1.1,
            y: 0,
            centerDuration: '820ms',
            centerEase: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
            iconRotate: 14,
            iconScale: 1.08,
            iconDuration: '720ms',
            iconGlow: 'drop-shadow(0 0 28px rgba(249, 115, 22, 0.95))',
            letterSpacing: isCompactViewport ? '0.16rem' : '0.28rem',
            titleDuration: '1000ms',
            titleGlow: 'drop-shadow(0 0 20px rgba(255, 255, 255, 0.26))',
          });
        });

        await wait(900);

        setCenterState({
          opacity: 1,
          scale: 1,
          y: -4,
          centerDuration: '1100ms',
          centerEase: 'cubic-bezier(0.22, 1, 0.36, 1)',
          iconRotate: 0,
          iconScale: 1,
          iconDuration: '900ms',
          iconGlow: 'drop-shadow(0 0 34px rgba(124, 58, 237, 0.85))',
          letterSpacing: isCompactViewport ? '0.11rem' : '0.2rem',
          titleDuration: '1100ms',
          titleGlow: 'drop-shadow(0 0 18px rgba(167, 139, 250, 0.3))',
        });

        await wait(1200);

        setCenterState({
          opacity: 0,
          scale: 0.92,
          y: -18,
          centerDuration: '420ms',
          centerEase: 'cubic-bezier(0.36, 0, 0.66, -0.56)',
          iconRotate: -6,
          iconScale: 0.96,
          iconDuration: '420ms',
          iconGlow: 'drop-shadow(0 0 10px rgba(124, 58, 237, 0.3))',
          letterSpacing: '0.08rem',
          titleDuration: '420ms',
          titleGlow: 'drop-shadow(0 0 10px rgba(124, 58, 237, 0.16))',
        });

        await wait(360);
      }

      overlay.classList.add('phase-out');
      sidebar.classList.add('intro-enter');
      mainWrap.style.animationDelay = '0.08s';
      mainWrap.classList.add('intro-enter');

      requestAnimationFrame(() => {
        document.body.classList.remove('app-loading');
      });

      const cleanup = () => finalizeIntro();
      sidebar.addEventListener('animationend', () => sidebar.classList.remove('intro-enter'), { once: true });
      mainWrap.addEventListener('animationend', () => {
        mainWrap.classList.remove('intro-enter');
        mainWrap.style.animationDelay = '';
      }, { once: true });

      setTimeout(cleanup, 900);
    } catch (error) {
      console.error('Intro animation failed', error);
      finalizeIntro();
    }
  }

  window.addEventListener('DOMContentLoaded', runIntro);
}());
