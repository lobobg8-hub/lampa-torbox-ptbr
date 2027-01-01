(function () {
  'use strict';
  var SCALE = 0.72;
  function apply() {
    var id = 'zoom-menor-ronaldo';
    var old = document.getElementById(id);
    if (old) old.remove();
    var st = document.createElement('style');
    st.id = id;
    st.textContent =
      'body{zoom:' + SCALE + ' !important;}' +
      '.items-line__title,.items-line__head{white-space:normal !important;line-height:1.15 !important;}';
    document.head.appendChild(st);
  }
  if (window.Lampa && Lampa.Listener) {
    Lampa.Listener.follow('app', function (e) { if (e.type === 'ready') apply(); });
  }
  if (document.readyState !== 'loading') apply();
  else document.addEventListener('DOMContentLoaded', apply);
  setTimeout(apply, 1500);
})();
