
(() => {
  const SELECTORS = [
    '[data-message-author-role="assistant"]',
    '.font-claude-response',
    '.font-claude-message',
    '[data-testid="chat-message-content"]'
  ];

  const REMOVE =
    'pre,code,button,svg,style,script,textarea,input,[aria-hidden="true"]';

  let enabled = true;
  let activeNode = null;
  let previousText = '';
  let pendingText = '';

  const knownNodes = new WeakSet();
  let scanTimer = null;

  const clean = node => {
    const copy = node.cloneNode(true);
    copy.querySelectorAll(REMOVE).forEach(el => el.remove());

    return (copy.innerText || copy.textContent || '')
      .replace(/\u00a0/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  };

  function assistantNodes() {
    // ChatGPT's current response structure.
    // Each response has a DilRenderer inside its message container.
    if (
      location.hostname === 'chatgpt.com' ||
      location.hostname === 'chat.openai.com'
    ) {
      const containers = [
        ...document.querySelectorAll('main div.block-BQZwFn')
      ].filter(node =>
        node.querySelector('[class*="DilRenderer"]')
      );

      if (containers.length) return containers;

      // Fallback: locate the renderer and walk up to its message container.
      const renderers = [
        ...document.querySelectorAll('main [class*="DilRenderer"]')
      ];

      const found = renderers
        .map(renderer => renderer.closest('div.block-BQZwFn'))
        .filter(Boolean);

      if (found.length) return [...new Set(found)];
    }

    // Claude and other supported layouts.
    for (const selector of SELECTORS) {
      const found = [...document.querySelectorAll(selector)];
      if (found.length) return found;
    }

    return [];
  }

  function isStreaming() {
    return !!document.querySelector(
      [
        '[data-is-streaming="true"]',
        '[data-testid*="streaming"]',
        'button[aria-label*="Stop generating"]',
        'button[data-testid="stop-button"]'
      ].join(',')
    );
  }

  function send(text) {
    const value = text.trim();
    if (!value) return;

    console.info(
      '[Web TTS] Sending assistant text to local API:',
      value.slice(0, 100)
    );

    chrome.runtime.sendMessage(
      { type: 'SPEAK', text: value },
      response => {
        if (chrome.runtime.lastError) {
          console.error(
            '[Web TTS] Extension message failed:',
            chrome.runtime.lastError.message
          );
        } else if (!response || !response.ok) {
          console.error(
            '[Web TTS] Local API request failed:',
            response?.error || 'No response'
          );
        } else {
          console.info(
            '[Web TTS] Local API accepted text:',
            response.message || response
          );
        }
      }
    );
  }

  function scan() {
    if (!enabled) return;

    const nodes = assistantNodes();

    if (!nodes.length) {
      console.debug(
        '[Web TTS] No assistant nodes matched. URL:',
        location.href
      );
      return;
    }

    const node = nodes[nodes.length - 1];

    if (!knownNodes.has(node)) {
      knownNodes.add(node);
      activeNode = node;
      previousText = '';
      pendingText = '';

      console.info(
        '[Web TTS] Detected a new assistant response node.'
      );
    } else if (node !== activeNode) {
      return;
    }

    const currentText = clean(node);

    if (!currentText || currentText === previousText) return;

    if (!currentText.startsWith(previousText)) {
      previousText = currentText;
      pendingText = '';

      console.debug(
        '[Web TTS] Response text was replaced; resetting text tracker.'
      );

      return;
    }

    pendingText += currentText.slice(previousText.length);
    previousText = currentText;

    if (!isStreaming()) {
      send(pendingText);
      pendingText = '';
      return;
    }

    const boundary = Math.max(
      pendingText.lastIndexOf('. '),
      pendingText.lastIndexOf('? '),
      pendingText.lastIndexOf('! '),
      pendingText.lastIndexOf('\n')
    );

    if (boundary >= 0) {
      send(pendingText.slice(0, boundary + 1));
      pendingText = pendingText.slice(boundary + 1);
    }
  }

  function scheduleScan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scan, 180);
  }

  // Baseline existing conversation so old messages aren't read again.
  const initialNodes = assistantNodes();

  initialNodes.forEach(node => knownNodes.add(node));

  if (initialNodes.length) {
    activeNode = initialNodes[initialNodes.length - 1];
    previousText = clean(activeNode);
  }

  console.info(
    '[Web TTS] Content script loaded; watching for new assistant responses.'
  );

  console.info(
    '[Web TTS] Initial assistant nodes:',
    initialNodes.length,
    'baseline text length:',
    previousText.length
  );

  const observer = new MutationObserver(scheduleScan);

  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    characterData: true
  });

  chrome.storage.local.get({ enabled: true }, result => {
    enabled = result.enabled;

    console.info('[Web TTS] Reading enabled:', enabled);
  });

  chrome.runtime.onMessage.addListener(message => {
    if (message.type === 'TOGGLE') {
      enabled = message.enabled;

      if (!enabled) pendingText = '';

      console.info('[Web TTS] Reading toggled:', enabled);
    }
  });
})();

