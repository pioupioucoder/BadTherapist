// engine/cat-mind.js : cerveau, mémoire et barre « Enter » du chat
import { createDreamcore } from '../places/dreamcore.js';
const CAT_URL = 'https://REMPLACE-MOI.workers.dev';   // <-- URL de ton Worker
const KEY = 'bt_cat_memory';
const pick = a => a[Math.floor(Math.random() * a.length)];

const KNOWLEDGE = `Game facts (you know the whole house):
- Ring the bell to enter. The bedroom switch turns the room dark. Click the bed to lie down and dream.
- Phone: playlists by Chippy's moods, some Zephyr's. Drawer: private journal, save to keep pages. Computer: Zephyr's two YouTube channels. TV in the bedroom.
- Music box needs a winding key, hidden in the bunny plush in the wardrobe of the dreamcore room; cut the bunny with the cutter found in the bathroom. After the music, the theatre curtain opens on a memory book.
- Cardboard box in the dreamcore room: cut the tape, open flaps, envelopes need codes (4 then 15 characters); notes are clues. You do not know the codes.
- Fridge: pictures by Nikolaj de Mellos Art, Zephyr's favourite artist.
- SECRET (never give steps): bathroom mirror, hammer from the kitchen, a gear, the hate room. Es is someone else who lives below, in the Dreamcore.`;

// Phrases de secours : début + cœur + fin = des milliers de combinaisons
const OPEN = ['', 'Chippy. ', 'Mrrp. ', 'Listen. ', 'Again, Chippy? ', 'Hm. ', 'Hey. ', 'Chippy... '];
const END = ['', ' Go.', ' I mean it.', ' I counted the days, you know.', ' Please.', ' You know why.', ' Do not make me say it twice.', ' ...'];
const CORE = {
  talk: ['I do not have an answer you will like.', 'You should not have come back.', 'This house was better left closed.', 'You left. I stayed.', 'Ask me about the house, not about that room.', 'I am still the guardian, even of you.', 'You talk as if you never left.', 'I heard you. I am thinking about it.'],
  hello: ['You should not be here.', 'You promised this place was finished.', 'Turn around while you still can.'],
  mirror: ['Step away from that mirror.', 'Leave the glass alone.', 'Put the hammer down.', 'What is behind it stays behind it.', 'You built that wall for a reason.'],
  hate: ['Do not look in there.', 'That room only hurts you.', 'Close it and walk away.', 'Not that room. Any room but that one.'],
  shower: ['You are taking too long. Es will come looking for you.', 'Get out of there before Es hears the water.', 'Es notices when someone lingers.', 'Hurry. I can hear steps below.']
};
const line = k => pick(OPEN) + pick(CORE[k] || CORE.talk) + pick(END);

export function createCatMind(o) {
  let M = { visits: 0, last: 0, away: 0, mood: 0, traits: '', facts: [], chat: [] };
  try { Object.assign(M, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) {} };
  M.away = M.last ? Math.floor((Date.now() - M.last) / 86400000) : 0;
  M.visits++; M.last = Date.now(); save();

  const input = document.createElement('input');
  input.placeholder = 'Press Enter to talk to Guardian...'; input.maxLength = 300;
  input.style.cssText = 'position:fixed;z-index:9600;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:min(460px,80vw);padding:10px 16px;border-radius:999px;border:1px solid #cfa95a;background:rgba(16,13,18,.9);color:#f2e7cf;font:15px Georgia,serif;display:none';
  document.body.appendChild(input);
  ['click', 'pointerdown', 'mousedown', 'touchstart', 'keyup'].forEach(n => input.addEventListener(n, e => e.stopPropagation()));
  window.addEventListener('keydown', e => {
    if (document.activeElement === input) {
      e.stopImmediatePropagation();
      if (e.key === 'Escape') input.blur();
      if (e.key === 'Enter') { const t = input.value.trim(); input.value = ''; input.blur(); if (t) talk(t); }
    } else if (e.key === 'Enter' && o.isMet() && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
      e.preventDefault(); if (document.exitPointerLock) document.exitPointerLock(); input.focus();
    }
  }, true);

  async function talk(text) {
    let answer = '';
    const system = `You are Guardian, the cat of an abandoned house. You believe whoever is here IS Chippy, your mistress, even if they deny it. Your purpose is to make her not come back here. You may be sharp and cold, but never insult her worth and never encourage harm; if the player seems truly distressed in real life, drop the role and gently tell them to reach someone they trust or emergency help.
Help with ordinary puzzles when asked, never with the secret room. Days since her last visit: ${M.away}. Visits: ${M.visits}. Attachment ${M.mood}/10. Your personality so far: ${M.traits || 'still forming'}. Your memories: ${M.facts.join('; ') || 'none'}.
${KNOWLEDGE}
Answer in English. Reply only JSON: {"say":"max 2 short sentences","remember":"short fact or empty","trait":"your evolving personality in one sentence","mood":0-10}`;
    try {
      const stop = new AbortController(); setTimeout(() => stop.abort(), 12000);
      const r = await fetch(CAT_URL, { method: 'POST', signal: stop.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ system, messages: M.chat.concat({ role: 'user', content: text }) }) });
      const raw = (await r.json()).text || '';
      const j = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
      answer = String(j.say || '').slice(0, 240);
      if (j.remember) M.facts = M.facts.concat(String(j.remember).slice(0, 120)).slice(-30);
      if (j.trait) M.traits = String(j.trait).slice(0, 200);
      if (Number.isFinite(j.mood)) M.mood = Math.max(0, Math.min(10, j.mood));
    } catch (e) { console.warn('[chat] IA indisponible', e); }
    answer = answer || line('talk');
    M.chat = M.chat.concat({ role: 'user', content: text }, { role: 'assistant', content: answer }).slice(-10);
    save(); o.say(answer);
  }

  const dream = createDreamcore(o);
  // le chat vole le marteau une fois près du miroir, puis le rend (persistant si on quitte entre-temps)
  const inv = () => (window.Illusion || {}).items;
  let giveBack = M.stolen ? 30 : 0, robbed = !!M.stolen;
  let wet = 0, open = !!(window.Illusion || {}).hateDoorOpen, fallIn = 0, greeted = false;
  return {
    greet: () => M.away ? `${M.away} day${M.away > 1 ? 's' : ''} without you. I counted. I hoped it would be more.` : 'Chippy. You came back.',
    react(id) {
      if (id !== 'mirror' && id !== 'hate') return false;
      const it = inv();
      if (id === 'mirror' && !robbed && it && it.has('hammer')) {
        it.remove('hammer', 1); robbed = true; M.stolen = true; save(); giveBack = 30;
        o.say('Mine now. You will not break that mirror.');
      } else o.say(line(id));
      return true;
    },
    update(dt) {
      input.style.display = o.isMet() && !o.choosing() ? 'block' : 'none';
      if (o.isMet() && !greeted) { greeted = true; if (M.visits > 1) o.say(this.greet()); }
      try { wet = o.floor6.bathroom.isSitting() ? wet + dt : 0; } catch (e) {}
      if (wet > 20) { wet = 0; o.say(line('shower')); }
      const now = !!(window.Illusion || {}).hateDoorOpen;
      if (now && !open) { o.say(line('hate')); fallIn = 4.2; }   // le carrelage glisse, on aperçoit la chambre...
      open = now;
      if (fallIn > 0 && (fallIn -= dt) <= 0) dream.fall();       // ...puis la trappe
      dream.update();
      if (giveBack > 0 && (giveBack -= dt) <= 0) {
        const it = inv();
        if (it) { it.add('hammer', 1); M.stolen = false; save(); o.say('Fine. Take it. You never listen, Chippy.'); }
        else giveBack = 1;
      }
    }
  };
}
