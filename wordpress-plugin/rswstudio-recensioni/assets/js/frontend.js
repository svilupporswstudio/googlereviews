/**
 * Script leggero vanilla JS (zero dipendenze) per espansione testo recensioni.
 */
(function () {
  'use strict';

  document.addEventListener('click', function (event) {
    var btn = event.target.closest('.rsw-review-toggle');
    if (!btn) return;

    var blockquote = btn.closest('.rsw-review-body');
    if (!blockquote) return;

    var excerpt = blockquote.querySelector('.rsw-review-excerpt');
    var full = blockquote.querySelector('.rsw-review-full');
    if (!excerpt || !full) return;

    var isExpanded = !full.hasAttribute('hidden');
    if (isExpanded) {
      full.setAttribute('hidden', '');
      excerpt.removeAttribute('hidden');
      btn.textContent = btn.getAttribute('data-more') || 'Leggi tutto';
    } else {
      excerpt.setAttribute('hidden', '');
      full.removeAttribute('hidden');
      btn.textContent = btn.getAttribute('data-less') || 'Mostra meno';
    }
  });

  // Gestione scorrimento carosello con bullet (v1.4)
  function initCarousels() {
    var sliders = document.querySelectorAll('.rsw-layout-slider');
    sliders.forEach(function (sliderWrap) {
      var collection = sliderWrap.querySelector('.rsw-reviews-collection');
      var dots = sliderWrap.querySelectorAll('.rsw-carousel-dot');
      var cards = sliderWrap.querySelectorAll('.rsw-review-card');

      if (!collection || !dots.length || !cards.length) return;

      dots.forEach(function (dot) {
        dot.addEventListener('click', function () {
          var index = parseInt(dot.getAttribute('data-slide-index'), 10);
          if (isNaN(index) || !cards[index]) return;

          cards[index].scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
            inline: 'start'
          });

          updateActiveDot(dots, index);
        });
      });

      var ticking = false;
      collection.addEventListener('scroll', function () {
        if (!ticking) {
          window.requestAnimationFrame(function () {
            var scrollLeft = collection.scrollLeft;
            var closestIdx = 0;
            var minDiff = Infinity;

            cards.forEach(function (card, idx) {
              var diff = Math.abs(card.offsetLeft - collection.offsetLeft - scrollLeft);
              if (diff < minDiff) {
                minDiff = diff;
                closestIdx = idx;
              }
            });

            updateActiveDot(dots, closestIdx);
            ticking = false;
          });
          ticking = true;
        }
      }, { passive: true });
    });
  }

  function updateActiveDot(dots, activeIdx) {
    dots.forEach(function (dot, idx) {
      if (idx === activeIdx) {
        dot.classList.add('active');
        dot.setAttribute('aria-selected', 'true');
      } else {
        dot.classList.remove('active');
        dot.setAttribute('aria-selected', 'false');
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCarousels);
  } else {
    initCarousels();
  }
})();
