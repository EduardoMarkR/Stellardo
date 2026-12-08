(() => {
  const root = window.stellardoCloudUrl || '';
  const key = 'stellardo.cloud.session';
  let session = '';
  if (root) {
    try { session = localStorage.getItem(key) || ''; } catch { /* The current session remains in memory. */ }
  }
  function set(value) {
    session = value || '';
    try {
      if (session) localStorage.setItem(key, session);
      else localStorage.removeItem(key);
    } catch { /* The current session remains in memory. */ }
  }
  window.stellardoCloud = {
    enabled: Boolean(root),
    fetch(path, options = {}, game = false) {
      if (!root) return fetch(path, options);
      const headers = new Headers(options.headers);
      const gameToken = headers.get('Authorization');
      if (gameToken) headers.set('X-Stellardo-Authorization', gameToken);
      if (session) headers.set(game ? 'X-Stellardo-Session' : 'X-Stellardo-Authorization', 'Bearer ' + session);
      const gateway = window.stellardoCloudGateway;
      headers.set('Authorization', 'Bearer ' + gateway);
      headers.set('Apikey', gateway);
      return fetch(root + path, { ...options, headers, credentials: 'omit', redirect: 'error' });
    },
    set
  };
})();
