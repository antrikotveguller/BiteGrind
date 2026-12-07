(function () {
  var bgMap = {
    espresso: '#171614',
    walnut: '#332922',
    moss: '#151916',
    slate: '#1A1D21',
    sand: '#E9E1D6',
  };
  var theme = 'espresso';
  try {
    var saved = localStorage.getItem('bitegrind_theme');
    if (saved && Object.prototype.hasOwnProperty.call(bgMap, saved)) {
      theme = saved;
    }
  } catch (e) {}
  document.documentElement.dataset.theme = theme;
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', bgMap[theme] || '#171614');
})();
