/* Voice for Ask: speak a question (microphone) and hear the answer read aloud, in English, Kannada or Hindi.
   Default provider: the browser's own speech (free, no key, works offline for some languages).
     - Listening: Web Speech recognition (Chrome, Edge, Android). Hidden where the browser doesn't support it.
     - Speaking: speechSynthesis with a voice for the answer's language. If the device has no voice for that
       language (often Kannada), it says so instead of reading it in the wrong accent.
   ElevenLabs (or any hosted voice) later: set MS.VOICE.ttsEndpoint to a URL on OUR server that takes
     POST { text, lang } and returns audio (audio/mpeg). That server holds the ElevenLabs API key and calls their
     text-to-speech API. Never put an API key in this browser code: anyone could copy it from the demo. */
window.MS = window.MS || {};
(function () {
  const U = MS.ui, esc = U.esc;
  MS.VOICE = Object.assign({ ttsEndpoint: null }, MS.VOICE || {});   // KNOB: e.g. '/api/tts' once the backend exists
  const LOCALE = { en: 'en-IN', kn: 'kn-IN', hi: 'hi-IN' };
  const NAMES = { en: 'English', kn: 'ಕನ್ನಡ', hi: 'हिन्दी' };
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  // Hide the mic where the page may not use it (for example inside the published demo's frame)
  const micAllowed = (() => { try { const pp = document.permissionsPolicy || document.featurePolicy; return pp ? pp.allowsFeature('microphone') : true; } catch (e) { return true; } })();
  const synth = window.speechSynthesis;
  let on = false, rec = null, audio = null;
  try { on = localStorage.getItem('mysociety-demo:voice') === '1'; } catch (e) { /* storage off */ }

  const voiceFor = (lang) => {
    if (!synth) return null;
    const loc = LOCALE[lang] || 'en-IN', vs = synth.getVoices();
    return vs.find(v => v.lang === loc) || vs.find(v => v.lang && v.lang.toLowerCase().startsWith(lang)) || null;
  };
  if (synth && synth.onvoiceschanged !== undefined) synth.onvoiceschanged = () => {};   // voices load late in Chrome

  // Plain text to read: the answer without the small "how it was worked out" notes, tidied for speech
  const speakable = (html) => {
    const d = document.createElement('div'); d.innerHTML = html;
    d.querySelectorAll('.how, .ask-acts, small').forEach(n => n.remove());
    d.querySelectorAll('td').forEach(td => td.append(' '));
    d.querySelectorAll('tr, li, p').forEach(n => n.append('. '));
    return d.textContent.replace(/\s+/g, ' ').replace(/([:.!?।])\s*\.(\s|$)/g, '$1 ').replace(/(\. ){2,}/g, '. ')
      .replace(/×/g, ' times ').replace(/÷/g, ' divided by ').trim().slice(0, 900);
  };
  const note = (msg) => { const l = document.getElementById('ask-log'); if (!l) return; const p = document.createElement('p'); p.className = 'voice-note'; p.textContent = msg; l.appendChild(p); l.scrollTop = l.scrollHeight; };

  function stop() { if (synth) synth.cancel(); if (audio) { audio.pause(); audio = null; } }
  function speak(html, lang) {
    stop();
    const text = speakable(html); if (!text) return;
    if (MS.VOICE.ttsEndpoint) {   // hosted voice (ElevenLabs through our own server)
      fetch(MS.VOICE.ttsEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, lang }) })
        .then(r => r.ok ? r.blob() : Promise.reject(r.status)).then(b => { audio = new Audio(URL.createObjectURL(b)); return audio.play(); })
        .catch(() => note('The voice service did not answer. Showing the text only.'));
      return;
    }
    if (!synth) return;
    const v = voiceFor(lang);
    if (!v && lang !== 'en') { note('This device has no ' + NAMES[lang] + ' voice, so the answer is shown as text only.'); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LOCALE[lang] || 'en-IN'; if (v) u.voice = v; u.rate = 0.95;
    synth.speak(u);
  }

  function listen(btn) {
    if (!Rec) return;
    if (rec) { rec.stop(); return; }
    const lang = MS.lang || 'en';
    rec = new Rec(); rec.lang = LOCALE[lang]; rec.interimResults = true; rec.maxAlternatives = 1;
    const input = document.getElementById('chat-in');
    btn.classList.add('listening'); btn.setAttribute('aria-pressed', 'true');
    rec.onresult = (e) => { const r = e.results[e.results.length - 1]; if (input) input.value = r[0].transcript; if (r.isFinal && input && input.form) { input.form.requestSubmit(); } };
    rec.onerror = (e) => { if (e.error === 'not-allowed') note('Microphone permission was refused. You can type the question instead.'); };
    rec.onend = () => { rec = null; btn.classList.remove('listening'); btn.setAttribute('aria-pressed', 'false'); };
    rec.start();
  }

  MS.voice = {
    canListen: !!Rec && micAllowed, canSpeak: !!synth || !!MS.VOICE.ttsEndpoint,
    get on() { return on; },
    // markup for the Ask sheet: mic button (if supported) and the read-aloud switch
    micButton: () => Rec && micAllowed ? '<button type="button" class="btn btn-ghost voice-mic" data-voice="mic" aria-pressed="false" aria-label="Speak your question (' + esc(NAMES[MS.lang] || 'English') + ')">' + U.icon('mic') + '</button>' : '',
    speakToggle: () => (synth || MS.VOICE.ttsEndpoint) ? '<button type="button" class="voice-toggle" data-voice="speak" aria-pressed="' + on + '">' + U.icon(on ? 'volume' : 'mute') + '<span>' + (on ? 'Reading answers aloud' : 'Read answers aloud') + '</span></button>' : '',
    // called by the app after each answer
    onAnswer(a, lang) { if (on && a && a.html) speak(a.html, lang || MS.lang || 'en'); },
    stop
  };

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-voice]'); if (!b) return;
    if (b.dataset.voice === 'mic') listen(b);
    if (b.dataset.voice === 'speak') {
      on = !on; try { localStorage.setItem('mysociety-demo:voice', on ? '1' : '0'); } catch (x) { /* storage off */ }
      if (!on) stop();
      b.setAttribute('aria-pressed', String(on)); b.innerHTML = U.icon(on ? 'volume' : 'mute') + '<span>' + (on ? 'Reading answers aloud' : 'Read answers aloud') + '</span>';
    }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') stop(); });
})();
