const API = 'http://127.0.0.1:8765';

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message.type === 'SPEAK') {
    console.info('[Web TTS] Forwarding text to local API.');
    fetch(API + '/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: message.text })
    })
      .then(async response => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.detail || response.status);
        reply({ ok: true, message: body.message });
      })
      .catch(error => {
        console.error('[Web TTS] Local API error:', error);
        reply({ ok: false, error: String(error) });
      });
    return true;
  }

  if (message.type === 'STATUS') {
    fetch(API + '/status')
      .then(response => response.json())
      .then(reply)
      .catch(error => reply({ ok: false, error: String(error) }));
    return true;
  }
});
