(() => {
  'use strict';

  // Mobile carousel rebuild (2026-08-23, later same day). Replaces the
  // prior plain `.building-frame` list (native overflow-x scroll, no
  // active/center concept) with a real looping carousel: one active
  // (centered) building, its neighbors peeking at the viewport edges,
  // prev/next arrows, 7 pagination dots, and drag/swipe paging.
  //
  // Modal wiring is an explicitly deferred follow-up for this pass:
  // tapping the active (already-centered) building is a no-op; tapping
  // a side building re-centers the carousel on it instead of opening
  // anything. `window.SectionModal` is intentionally not touched here.

  const REAL_COUNT = 7; // persona, banker, global-connections, global-dream, glonari-ancillary, glonari-news, pulse

  // Kept in sync with `.building-frame { flex-basis }` in styles.css —
  // this is slot SIZE, unrelated to the spacing overlap below.
  const SLOT_WIDTH = 230;

  // Kept in sync with `.building-frame { margin-right }` in styles.css.
  // Slots overlap by this much (pulling neighbors closer without
  // touching SLOT_WIDTH), so the actual per-position translateX distance
  // is SLOT_WIDTH - OVERLAP, not SLOT_WIDTH itself. 70 fully closed the
  // gap (neighbors touching/overlapping, no visible sky between them) —
  // reduced to 30, which keeps a clearly visible gap while still pulling
  // neighbors noticeably closer than the pre-overlap (OVERLAP 0) spacing;
  // checked against all 7 buildings as both left and right neighbor —
  // see the styles.css comment for detail.
  const OVERLAP = 30;
  const STEP = SLOT_WIDTH - OVERLAP;

  const track = document.getElementById('carousel-track');
  const dotsContainer = document.getElementById('carousel-dots');
  if (!track) return;

  const viewportEl = track.parentElement;
  const prevBtn = document.querySelector('.carousel-arrow--prev');
  const nextBtn = document.querySelector('.carousel-arrow--next');

  // DOM order: [clone-of-last, ...7 real slides in source order, clone-of-first]
  const frames = Array.from(track.children);
  const dots = dotsContainer ? Array.from(dotsContainer.children) : [];

  let viewportWidth = viewportEl.clientWidth;
  let centerOffset = (viewportWidth - SLOT_WIDTH) / 2;

  // Slide positions run 0..8: 0 and 8 are the wrap-clones, 1..7 map to
  // real buildings 0..6. Start centered on the first real building
  // (Signature Persona Pavilion), matching the reference mockup.
  let position = 1;
  let isAnimating = false;

  function realIndexFromPosition(pos) {
    if (pos <= 0) return REAL_COUNT - 1;
    if (pos >= REAL_COUNT + 1) return 0;
    return pos - 1;
  }

  function render(pos, animate) {
    track.classList.toggle('no-anim', !animate);
    const tx = centerOffset - pos * STEP;
    track.style.transform = `translateX(${tx}px)`;

    frames.forEach((frame, i) => {
      frame.classList.toggle('is-active', i === pos);
      // Distinguishes which side of the active slide a peeking neighbor
      // sits on, so styles.css can mirror the ¾-angled face on only one
      // side (see the .building-face--angled comment there) — the same
      // angled render is otherwise reused unmirrored on both sides.
      frame.classList.toggle('is-prev', i === pos - 1);
      frame.classList.toggle('is-next', i === pos + 1);
    });

    const activeReal = realIndexFromPosition(pos);
    dots.forEach((dot, i) => dot.classList.toggle('is-active', i === activeReal));
  }

  function goTo(nextPosition, animate) {
    // Same-position requests (e.g. clicking the already-active dot) never
    // change track.style.transform, so `transitionend` below would never
    // fire to reset isAnimating — bail out before touching any state.
    if (nextPosition === position) return;
    if (isAnimating) return;
    isAnimating = true;
    position = nextPosition;
    render(position, animate !== false);
  }

  // Seamless loop: once the animated move to a clone slide finishes,
  // jump instantly (no transition) to the matching real slide at the
  // opposite end — visually identical, so the jump is imperceptible.
  track.addEventListener('transitionend', (event) => {
    if (event.target !== track || event.propertyName !== 'transform') return;
    if (position === 0) {
      position = REAL_COUNT;
      render(position, false);
    } else if (position === REAL_COUNT + 1) {
      position = 1;
      render(position, false);
    }
    isAnimating = false;
  });

  function next() { goTo(position + 1, true); }
  function prev() { goTo(position - 1, true); }

  if (prevBtn) prevBtn.addEventListener('click', prev);
  if (nextBtn) nextBtn.addEventListener('click', next);

  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => goTo(i + 1, true));
  });

  frames.forEach((frame, i) => {
    if (frame.dataset.clone === 'true') return; // wrap-clones aren't interactive

    const activate = () => {
      if (isAnimating) return;
      if (i === position) return; // active building: modal wiring deferred, no-op for now
      goTo(i, true);
    };

    frame.addEventListener('click', activate);
    frame.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
      event.preventDefault(); // Space must not also scroll the page
      activate();
    });
  });

  // ---- drag / swipe paging (real carousel transition, not inertial scroll) ----
  let dragging = false;
  let dragStartX = 0;
  let dragDeltaX = 0;
  let dragBaseTx = 0;

  function onPointerDown(event) {
    if (isAnimating || event.pointerType === 'mouse' && event.button !== 0) return;
    dragging = true;
    dragStartX = event.clientX;
    dragDeltaX = 0;
    dragBaseTx = centerOffset - position * STEP;
    track.classList.add('no-anim');
    if (viewportEl.setPointerCapture) viewportEl.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event) {
    if (!dragging) return;
    dragDeltaX = event.clientX - dragStartX;
    track.style.transform = `translateX(${dragBaseTx + dragDeltaX}px)`;
  }

  function onPointerUp() {
    if (!dragging) return;
    dragging = false;
    track.classList.remove('no-anim');

    const threshold = STEP * 0.18;
    if (dragDeltaX <= -threshold) {
      goTo(position + 1, true);
    } else if (dragDeltaX >= threshold) {
      goTo(position - 1, true);
    } else if (dragDeltaX !== 0) {
      // A real (sub-threshold) drag moved track.style.transform away from
      // its resting value — animate back to it, relying on transitionend
      // to reset isAnimating once that snap-back transition completes.
      isAnimating = true;
      render(position, true); // snap back to the current slide
    }
    // dragDeltaX === 0: a plain tap/click with no movement at all — the
    // transform was never touched, so render(position, true) here would
    // set it to the exact value it already has. That produces no style
    // change, so transitionend never fires and isAnimating would be
    // stuck true forever, freezing all future navigation. Leave it alone
    // and let the subsequent native `click` (handled elsewhere) proceed.
  }

  viewportEl.addEventListener('pointerdown', onPointerDown);
  viewportEl.addEventListener('pointermove', onPointerMove);
  viewportEl.addEventListener('pointerup', onPointerUp);
  viewportEl.addEventListener('pointercancel', onPointerUp);
  viewportEl.addEventListener('pointerleave', () => { if (dragging) onPointerUp(); });

  window.addEventListener('resize', () => {
    viewportWidth = viewportEl.clientWidth;
    centerOffset = (viewportWidth - SLOT_WIDTH) / 2;
    render(position, false);
  });

  render(position, false);
})();
