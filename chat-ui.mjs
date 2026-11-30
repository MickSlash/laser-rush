export function createChat({ send, getPlayerId, clearInput }) {
  const root = document.querySelector('#roomChat'),
    log = document.querySelector('#chatMessages'),
    form = document.querySelector('#chatForm'),
    input = document.querySelector('#chatInput'),
    button = form.querySelector('button'),
    status = document.querySelector('#chatStatus'),
    summary = root.querySelector('summary');
  let code = null,
    connected = false,
    messages = [],
    unread = 0,
    pending = false,
    lastError = '';
  function render() {
    const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 45;
    const nodes = messages.map((m) => {
      const row = document.createElement('div'),
        name = document.createElement('strong'),
        body = document.createElement('span');
      name.textContent = m.name + (m.spectator ? ' · spettatore' : '') + ': ';
      name.style.color = m.color;
      body.textContent = m.text;
      row.append(name, body);
      return row;
    });
    if (!nodes.length) {
      const empty = document.createElement('p');
      empty.textContent = 'Scrivi ai giocatori e agli spettatori della stanza.';
      nodes.push(empty);
    }
    log.replaceChildren(...nodes);
    if (atBottom) log.scrollTop = log.scrollHeight;
    summary.textContent = 'Chat della stanza · INVIO' + (unread ? ` · ${unread} nuovi` : '');
  }
  function controls() {
    input.disabled = !connected;
    button.disabled = !connected || pending;
    status.textContent = connected
      ? lastError || 'Solo questa stanza · 240 caratteri'
      : code
        ? 'Chat in riconnessione…'
        : '';
  }
  input.addEventListener('focus', clearInput);
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      input.blur();
      root.open = false;
    }
  });
  root.addEventListener('toggle', () => {
    if (root.open) {
      unread = 0;
      render();
    }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearInput();
    if (!connected || pending || !input.value.trim()) return;
    pending = true;
    lastError = '';
    controls();
    if (!send({ type: 'chat', text: input.value })) {
      pending = false;
      controls();
      status.textContent = 'Connessione non disponibile. Riprova.';
    }
  });
  return {
    setRoom(next, isConnected) {
      if (next !== code) {
        code = next;
        messages = [];
        unread = 0;
        pending = false;
        lastError = '';
        input.value = '';
        render();
      }
      connected = !!next && isConnected;
      root.hidden = !next;
      if (!connected) pending = false;
      controls();
    },
    focus() {
      if (code && connected) {
        clearInput();
        root.open = true;
        input.focus();
      }
    },
    receive(packet) {
      if (packet.type === 'chat-history') {
        messages = packet.messages.slice(-50);
        unread = 0;
        render();
      }
      if (packet.type === 'chat') {
        if (messages.some((m) => m.id === packet.message.id)) return;
        messages.push(packet.message);
        messages = messages.slice(-50);
        if (packet.message.playerId === getPlayerId()) {
          pending = false;
          input.value = '';
          controls();
        } else if (!root.open) unread++;
        render();
      }
      if (packet.type === 'chat-error') {
        pending = false;
        controls();
        lastError = packet.error;
        status.textContent = packet.error;
      }
    },
  };
}
