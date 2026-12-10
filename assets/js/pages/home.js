/* Home page: image sliders (hero + heritage), crossfade every 5 seconds. */
(function () {
  'use strict';
  Array.prototype.forEach.call(document.querySelectorAll('[data-hero-slider]'), startSlider);
})();
function startSlider(slider) {
  'use strict';
  var slides = slider.querySelectorAll('.vw-hero-slide');
  var dots = slider.querySelectorAll('.vw-hero-dots span');
  if (slides.length < 2) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var current = 0;
  setInterval(function () {
    if (document.hidden) return;
    slides[current].classList.remove('is-active');
    if (dots[current]) dots[current].classList.remove('is-active');
    current = (current + 1) % slides.length;
    slides[current].classList.add('is-active');
    if (dots[current]) dots[current].classList.add('is-active');
  }, 5000);
}

/* Home page: Curated Edit grid (first 8 sarees, filter chips). */
(function () { 'use strict'; window.VW.mountCatalog({ limit: 8 }); })();
