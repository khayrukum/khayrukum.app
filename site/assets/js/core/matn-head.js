// MTN-10, HUB-16 (one name per thing): matn/index.html names the Tuhfa, whose page `matn/` is. With «?m=<another poem>»
// the page must not call itself by the Tuhfa's name while the list of poems is on its way (or if it never comes): this
// classic script, in the <head>, leaves only the first word of the static title and heading — «متن» — until matn.js
// writes «متن <the poem's title>». The heading keeps its line (no layout shift). `matn/` and `?m=tuhfa` are untouched.
(function () {
  var m = new URLSearchParams(location.search).get('m');
  if (!m || m === 'tuhfa') return;
  var first = function (t) { return t.split(' ')[0]; };
  document.title = first(document.title);
  // the heading is not parsed yet: shorten it the moment it is, before it is painted
  new MutationObserver(function (_, o) {
    var h = document.getElementById('title');
    if (h) { h.textContent = first(h.textContent); o.disconnect(); }
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
