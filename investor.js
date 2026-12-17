(() => {
  'use strict';
  const dialog = document.getElementById('inquiry');
  const form = document.getElementById('mForm');
  const submit = document.getElementById('mBtn');
  const error = document.getElementById('mError');
  const success = document.getElementById('mSuccess');
  const live = ['https://www.otchive.com', 'https://otchive.com'].includes(location.origin);
  const fields = [...form.querySelectorAll('input, select, textarea')];
  let pending = null;

  document.getElementById('remoteNotice').hidden = !live;
  document.getElementById('localNotice').hidden = live;

  function setSending(busy) {
    for (const field of fields) field.disabled = busy || !live;
    form.setAttribute('aria-busy', String(busy));
    submit.disabled = busy || !live;
    submit.firstElementChild.hidden = busy;
    submit.lastElementChild.hidden = !busy;
  }

  setSending(false);
  dialog.addEventListener('close', () => {
    pending?.abort();
    pending = null;
    form.reset();
    form.hidden = false;
    success.hidden = error.hidden = true;
    setSending(false);
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!live || pending || !dialog.open || form.hidden || !form.reportValidity()) return;
    const name = document.getElementById('fName').value.trim();
    const email = document.getElementById('fEmail').value.trim();
    const payload = {
      name, email,
      investment_amount: document.getElementById('fAmount').value || 'Не указано',
      message: document.getElementById('fMsg').value.trim() || '—',
      _subject: '🐝 OTCHive: Новая заявка инвестора от ' + name,
      _replyto: email
    };
    const request = new AbortController();
    pending = request;
    error.hidden = true;
    setSending(true);
    const timeout = setTimeout(() => request.abort(), 15000);
    try {
      const response = await fetch('https://formspree.io/f/xjgjvogn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload),
        signal: request.signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer'
      });
      const data = await response.json();
      if (pending !== request || !dialog.open) return;
      if (!response.ok || !(data?.ok === true || data?.next)) throw new Error();
      form.hidden = true;
      success.hidden = false;
      success.focus();
    } catch {
      if (pending !== request || !dialog.open) return;
      error.hidden = false;
      error.focus();
    } finally {
      clearTimeout(timeout);
      if (pending === request) {
        pending = null;
        setSending(false);
      }
    }
  });
})();
