// Non-blocking replacement for window.alert(): a self-dismissing toast (click to close).
const isError = (m) => /fail|error|cannot|expired|please|invalid|unable|outside/i.test(m);

export const notify = (message, type) => {
  if (typeof document === 'undefined') return;
  const text = String(message ?? '');
  const kind = type || (isError(text) ? 'error' : 'success');

  let host = document.getElementById('app-toast-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'app-toast-host';
    host.setAttribute('aria-live', 'polite');
    host.style.cssText =
      'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:10000;display:flex;flex-direction:column;gap:8px;width:calc(100% - 32px);max-width:420px;pointer-events:none;';
    document.body.appendChild(host);
  }

  const toast = document.createElement('div');
  toast.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  toast.textContent = text;
  toast.style.cssText =
    'pointer-events:auto;cursor:pointer;padding:12px 16px;border-radius:12px;font:600 13px/1.4 sans-serif;color:#fff;box-shadow:0 10px 25px rgba(0,0,0,.25);word-break:break-word;' +
    `background:${kind === 'error' ? '#dc2626' : '#059669'};`;
  const close = () => toast.remove();
  toast.onclick = close;
  host.appendChild(toast);
  setTimeout(close, kind === 'error' ? 6000 : 4000);
};
