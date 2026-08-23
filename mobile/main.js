(() => {
  'use strict';

  // Mobile Stage 14 (decided 2026-08-21): no parallax, no hover — just
  // tap targets opening the same section modal desktop's main.js uses,
  // via the shared section-modal.js. The tap targets are now the visible
  // .building-frame elements from the 2026-08-23 layered rebuild (see
  // index.html/styles.css) rather than invisible pixel-coordinate
  // .tap-zone overlays on a flattened image — same data-building lookup
  // key, same open/close behavior.
  if (!window.SectionModal) return;

  const sectionModal = window.SectionModal.create({
    overlay: document.getElementById('modal-overlay'),
    card: document.getElementById('modal-card'),
    title: document.getElementById('modal-title'),
    desc: document.getElementById('modal-desc'),
    closeBtn: document.getElementById('modal-close'),
  });
  if (!sectionModal) return;

  const tapZones = document.querySelectorAll('.building-frame');

  for (const zone of tapZones) {
    const key = zone.dataset.building;

    zone.addEventListener('click', () => {
      if (sectionModal.isOpen()) return;
      sectionModal.open(key, zone);
    });

    zone.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
      event.preventDefault(); // Space must not also scroll the page
      if (sectionModal.isOpen()) return;
      sectionModal.open(key, zone);
    });
  }
})();
