(function () {
  var params = new URLSearchParams(window.location.search);
  if (!params.has('alternative')) {
    window.location.replace('wireframe-dashboard.html');
  }
})();
