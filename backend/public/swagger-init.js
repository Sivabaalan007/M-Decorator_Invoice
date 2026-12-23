(function () {
  var root = document.getElementById('swagger');
  function showError(message) {
    if (!root) return;
    root.textContent = '';
    var box = document.createElement('div');
    box.className = 'api-status api-status--error';
    box.textContent = message;
    root.appendChild(box);
  }
  if (typeof window.SwaggerUIBundle !== 'function') {
    showError('Could not load Swagger UI assets. Open the raw OpenAPI JSON link above instead.');
    return;
  }
  var specUrl = (root && root.getAttribute('data-spec-url')) || '/api-docs.json';
  window.ui = window.SwaggerUIBundle({
    url: specUrl,
    dom_id: '#swagger',
    deepLinking: true,
    docExpansion: 'list',
    defaultModelsExpandDepth: 1,
    defaultModelExpandDepth: 2,
    filter: true,
    persistAuthorization: false,
    displayRequestDuration: true,
    tryItOutEnabled: true,
    showCommonExtensions: true,
    syntaxHighlight: {
      activate: true,
      theme: 'agate',
    },
    onFailure: function () {
      showError('Could not load the OpenAPI specification. Try refreshing or open the raw JSON link.');
    },
  });
})();
