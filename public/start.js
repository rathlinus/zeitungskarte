// Runs before the page is drawn: sets the colour scheme and hides the plain text version until the app takes over.
(function (wurzel) {
  var wahl = null;
  try { wahl = localStorage.getItem('farbschema'); } catch (e) { /* private mode */ }
  if (wahl === 'dunkel' || (wahl !== 'hell' && matchMedia('(prefers-color-scheme: dark)').matches)) wurzel.dataset.farbschema = 'dunkel';
  wurzel.classList.add('laedt');
  setTimeout(function () { wurzel.classList.remove('laedt'); }, 5000);
})(document.documentElement);
