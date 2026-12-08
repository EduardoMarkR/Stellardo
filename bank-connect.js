(() => {
  const status = document.getElementById('status');
  let parentOrigin;
  try {
    parentOrigin = new URL(new URLSearchParams(location.hash.slice(1)).get('from')).origin;
    if (!window.opener || parentOrigin === location.origin || !/^https?:\/\//.test(parentOrigin)) throw new Error();
  } catch {
    status.textContent = 'Abra a janela a partir da Carteira do Stellardo.';
    return;
  }
  const send = message => window.opener?.postMessage(message, parentOrigin);
  let started = false;
  window.addEventListener('message', event => {
    if (event.origin !== parentOrigin || event.source !== window.opener || event.data?.type !== 'stellardo-connect' || started) return;
    started = true;
    const { connectToken, connectorIds, sandbox } = event.data;
    const script = document.createElement('script');
    script.src = 'https://cdn.pluggy.ai/pluggy-connect/v2.8.2/pluggy-connect.js';
    script.onerror = () => {
      status.textContent = 'Não foi possível carregar a janela da Pluggy.';
      send({ type: 'stellardo-bank-error' });
    };
    script.onload = () => {
      try {
        const modal = new window.PluggyConnect({
          connectToken, connectorIds, includeSandbox: sandbox, language: 'pt', products: ['ACCOUNTS', 'TRANSACTIONS'],
          onSuccess: ({ item }) => send({ type: 'stellardo-bank-success', id: item.id }),
          onError: () => send({ type: 'stellardo-bank-error' }),
          onClose: () => send({ type: 'stellardo-bank-close' })
        });
        modal.init();
      } catch {
        send({ type: 'stellardo-bank-error' });
        status.textContent = 'Não foi possível abrir a janela da Pluggy.';
      }
    };
    document.head.append(script);
  });
  send({ type: 'stellardo-bank-ready' });
})();
