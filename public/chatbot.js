(function(){
  const STYLE_HREF = '/chatbot.css';
  const WELCOME = `Hi, I'm an AI assistant with access to documentation and other content.`;

  function ensureStyle(){
    if ([...document.styleSheets].some(s => s.href && s.href.includes(STYLE_HREF))) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = STYLE_HREF;
    document.head.appendChild(link);
  }

  function el(tag, props = {}, children = []){
    const node = document.createElement(tag);
    Object.assign(node, props);
    children.forEach(c => node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
    return node;
  }

  function createUI(){
    // Skip on login pages
    const path = (location.pathname || '').toLowerCase();
    if (path === '/login' || path.startsWith('/login') || path.includes('/auth/login')) return;
    ensureStyle();
    const button = el('button', { className: 'tb-chatbot-button', title: 'Chat with Assistant', ariaLabel: 'Open chat' }, [ '✦' ]);
    const panel = el('div', { className: 'tb-chatbot-panel', role: 'dialog', ariaLabel: 'Assistant' });
    const header = el('div', { className: 'tb-chatbot-header' }, [
      el('span', {}, [ '✨ Assistant' ]),
      el('button', { onclick: () => toggle(false), title: 'Close' }, [ '✕' ])
    ]);
    const body = el('div', { className: 'tb-chatbot-body' });
    const inputWrap = el('div', { className: 'tb-chatbot-input' });
    const input = el('input', { placeholder: 'Ask about the docs…' });
    const sendBtn = el('button', { innerText: 'Send' });
    inputWrap.append(input, sendBtn);
    panel.append(header, body, inputWrap);

    function toggle(open){
      panel.style.display = open ? 'flex' : 'none';
    }

    function addMessage(text, from){
      const wrap = el('div', { className: 'tb-msg ' + (from === 'user' ? 'tb-msg-user' : 'tb-msg-bot') });
      const bubble = el('div', { className: 'tb-bubble ' + (from === 'user' ? 'tb-bubble-user' : 'tb-bubble-bot') }, [ text ]);
      wrap.append(bubble);
      body.append(wrap);
      body.scrollTop = body.scrollHeight;
    }

    async function onSend(){
      const q = input.value.trim();
      if (!q) return;
      addMessage(q, 'user');
      input.value = '';
      const streamingWrap = el('div', { className: 'tb-msg tb-msg-bot' });
      const streamingBubble = el('div', { className: 'tb-bubble tb-bubble-bot' });
      streamingWrap.append(streamingBubble);
      body.append(streamingWrap);
      body.scrollTop = body.scrollHeight;

      try {
        await answerQuestionStream(q, (chunk) => {
          streamingBubble.textContent += chunk;
          body.scrollTop = body.scrollHeight;
        }, () => {
          // done
        });
      } catch (e) {
        streamingBubble.textContent = 'Sorry, something went wrong.';
        console.error(e);
      }
    }

    sendBtn.addEventListener('click', onSend);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') onSend(); });
    button.addEventListener('click', () => toggle(panel.style.display !== 'flex'));

    document.body.append(button, panel);
    addMessage(WELCOME, 'bot');
  }

  function getAllDocText(){
    try {
      const main = document.querySelector('main') || document.body;
      return main.innerText.replace(/\s+/g, ' ').trim();
    } catch { return document.body.innerText || ''; }
  }

  async function answerWithOpenAIStream(query, context, onChunk, onDone){
    const apiKey = window.TB_CHATBOT_OPENAI_KEY || localStorage.getItem('TB_CHATBOT_OPENAI_KEY');
    const model = window.TB_CHATBOT_OPENAI_MODEL || 'gpt-4o-mini';
    if (!apiKey) throw new Error('Missing OpenAI API key');
    const sys = 'You are a helpful documentation assistant. Answer succinctly using the provided context. If unsure, say you do not know. Always cite relevant headings if possible.';
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + apiKey
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: sys },
          { role: 'user', content: `Context: ${context}\n\nQuestion: ${query}` }
        ],
        temperature: 0.2,
        stream: true
      })
    });
    if (!res.ok || !res.body) {
      const text = await res.text().catch(()=> '');
      throw new Error(text || 'OpenAI response error');
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\n/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data:')) continue;
        const data = trimmed.slice(5).trim();
        if (data === '[DONE]') { if (onDone) onDone(); return; }
        try {
          const json = JSON.parse(data);
          const delta = json.choices?.[0]?.delta?.content || '';
          if (delta) onChunk(delta);
        } catch { /* ignore parse errors */ }
      }
    }
    if (onDone) onDone();
  }

  function localHeuristicAnswer(query, context){
    const q = query.toLowerCase();
    const sentences = context.split(/(?<=[.!?])\s+/g).slice(0, 400);
    const scored = sentences.map(s => ({ s, score: (s.toLowerCase().includes(q) ? 2 : 0) + (s.length > 200 ? 0 : 1) }));
    const top = scored.sort((a,b)=>b.score-a.score).slice(0,3).map(x=>x.s).join(' ');
    if (!top) return 'I could not find this in the current page. Try rephrasing or provide more detail.';
    return top;
  }

  async function answerQuestionStream(query, onChunk, onDone){
    const context = getAllDocText();
    try {
      if (window.TB_CHATBOT_PROVIDER === 'openai') {
        return await answerWithOpenAIStream(query, context, onChunk, onDone);
      }
    } catch (e) {
      console.warn('OpenAI failed, falling back to local heuristic', e);
    }
    // Fallback: stream out the heuristic answer character-by-character
    const answer = localHeuristicAnswer(query, context);
    for (const ch of answer) {
      onChunk(ch);
      await new Promise(r => setTimeout(r, 5));
    }
    if (onDone) onDone();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', createUI);
  } else {
    createUI();
  }
})();


