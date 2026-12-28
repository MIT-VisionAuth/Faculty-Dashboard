/* Runs before first paint to explain the file:// limitation. */
(function () {
  if (location.protocol === 'file:') {
    addEventListener('DOMContentLoaded', function () {
      document.body.innerHTML = '<p style="font:16px system-ui;padding:32px;max-width:520px">This portal must be served over HTTP. In VS Code, right-click <b>index.html</b> and choose <b>Open with Live Server</b>, or run <code>python -m http.server</code> in this folder.</p>';
    });
  }
})();
