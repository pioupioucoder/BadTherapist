// journal.js – le livre du tiroir : un livre ouvert où l'on écrit directement.
//
// Le texte est gardé dans le navigateur (localStorage, clé "bt_journal") à chaque frappe.
// Il fait partie de la sauvegarde globale : Settings > EXPORT / IMPORT (voir save-data.js).
//
// UN CARNET = UN IDENTIFIANT. L'identifiant dit seulement QUEL carnet (où il est sauvegardé), pas à qui il appartient :
//     createJournal({ id: 'player' })    le carnet du tiroir de la chambre
//     createJournal({ id: 'evelyn' })    le carnet de la maison d'Evelyn
// Tout le monde peut écrire dans un carnet : toi au clavier, Evelyn par programme (j.write('...')).
// La lecture seule n'existe que si tu la demandes : createJournal({ id: 'evelyn', readOnly: true }).
// Nouveau carnet ? Ajoute une ligne dans JOURNALS ci-dessous ET sa clé dans KEYS de save-data.js
// (sinon il marche, mais n'est ni exporté ni séparé entre profil joueur / admin).
// (ancien nom « owner » toujours accepté)
// Evelyn écrit par programme avec les mêmes règles de sauvegarde que toi :
//     j.write('texte')                  ajoute à la suite (nouvelle page quand la page est pleine) — sauvegardé tout de suite
//     j.erase('un mot ou une phrase')   efface cette phrase (la première trouvée, ou toutes avec {all:true}) — sauvegardé
//     j.replace('ancien', 'nouveau')    remplace — sauvegardé
//     j.setPage(i, 'texte') / j.getPages() / j.reload()

const KEY = 'bt_journal';

// identifiant du carnet -> clé de sauvegarde, nom, couleurs de couverture
// (les clés 'bt_journal' et 'bt_evelyn_journal' sont celles de save-data.js : tes carnets actuels ne sont pas perdus)
const JOURNALS = {
    player: { key: 'bt_journal',         label: 'Journal',                  cover: null },
    evelyn: { key: 'bt_evelyn_journal',  label: "Carnet intime d'Evelyn",   cover: ['#2c5a63', '#17363e', '#0b1d23'] }
};
export function journalKey(owner) { return (JOURNALS[owner] && JOURNALS[owner].key) || 'bt_journal_' + owner; }
const MAX_PAGES = 400;     // nombre de pages maximum
const MAX_CHARS = 3000;    // caractères maximum par page

const CSS = `
.btj{position:fixed;left:0;top:0;width:100%;height:100%;z-index:200;display:none;align-items:center;justify-content:center;
  background:rgba(6,4,4,.84);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);opacity:0;transition:opacity .3s;
  user-select:text;-webkit-user-select:text;touch-action:manipulation;font-family:Georgia,serif}
.btj.on{display:flex}
.btj.show{opacity:1}
.btj-stage{position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center}
.btj-book{position:relative;display:flex;perspective:1800px;
  width:min(94vw,calc(var(--vh,1vh)*86*1.45),1000px);aspect-ratio:1.45/1;
  transform:translateX(-25%) scale(.9);transition:transform 1s cubic-bezier(.45,0,.2,1)}
.btj-book.is-open{transform:translateX(0) scale(1)}
.btj-page{position:relative;width:50%;height:100%;padding:6% 6.5% 8%;box-sizing:border-box;
  background:linear-gradient(100deg,#e6d7b6,#efe3c6 40%,#e4d4af);box-shadow:0 22px 50px rgba(0,0,0,.6)}
.btj-left{border-radius:6px 0 0 6px;opacity:0;box-shadow:0 22px 50px rgba(0,0,0,.6),inset -22px 0 26px -16px rgba(60,35,10,.45)}
.btj-right{border-radius:0 6px 6px 0;box-shadow:0 22px 50px rgba(0,0,0,.6),inset 22px 0 26px -16px rgba(60,35,10,.45)}
.btj-book.is-flipped .btj-left{opacity:1;transition:opacity .35s}
.btj-book.turning .btj-page .btj-ta{opacity:0}
.btj-ta{display:block;width:100%;height:100%;box-sizing:border-box;border:0;outline:0;resize:none;margin:0;padding:0;
  background:transparent;color:#2a1d12;caret-color:#7a1f2e;overflow:hidden;
  font-family:'Segoe Print','Bradley Hand','Noteworthy','Chalkboard SE','Comic Sans MS',cursive;
  font-size:clamp(13px,calc(var(--vh,1vh)*2.5),21px);line-height:1.9em;
  background-image:repeating-linear-gradient(to bottom,transparent 0,transparent calc(1.9em - 1px),rgba(90,60,30,.28) calc(1.9em - 1px),rgba(90,60,30,.28) 1.9em);
  background-attachment:local;user-select:text;-webkit-user-select:text;transition:opacity .12s}
.btj-num{position:absolute;left:0;right:0;bottom:3.2%;text-align:center;font-size:12px;color:rgba(60,40,20,.55);pointer-events:none}
.btj-cover{position:absolute;left:50%;top:0;width:50%;height:100%;transform-origin:left center;transform-style:preserve-3d;
  transition:transform 1s cubic-bezier(.45,0,.2,1);pointer-events:none}
.btj-book.is-open .btj-cover{transform:rotateY(-180deg)}
.btj-book.is-flipped .btj-cover{visibility:hidden}
.btj-cover>div{position:absolute;left:0;top:0;width:100%;height:100%;backface-visibility:hidden;-webkit-backface-visibility:hidden}
.btj-cover-front{border-radius:0 6px 6px 0;background:radial-gradient(120% 90% at 30% 20%,var(--btj-c1,#7c2431) 0%,var(--btj-c2,#521320) 55%,var(--btj-c3,#2e0a12) 100%);
  box-shadow:inset 0 0 40px rgba(0,0,0,.55),0 22px 50px rgba(0,0,0,.6)}
.btj-cover-front::before{content:'';position:absolute;left:8%;top:6%;right:8%;bottom:6%;border:2px solid rgba(214,174,92,.8);border-radius:3px}
.btj-cover-front::after{content:'';position:absolute;left:50%;top:50%;width:15%;aspect-ratio:1;transform:translate(-50%,-50%) rotate(45deg);
  border:2px solid rgba(214,174,92,.85)}
.btj-cover-back{transform:rotateY(180deg);border-radius:6px 0 0 6px;background:linear-gradient(100deg,#e6d7b6,#efe3c6 40%,#e4d4af)}
.btj-nav{position:absolute;bottom:2.5%;width:40px;height:40px;border-radius:50%;border:1px solid rgba(60,40,20,.35);
  background:rgba(240,228,200,.75);color:#3a2616;font:24px/1 Georgia,serif;cursor:pointer;padding:0;z-index:2;
  -webkit-tap-highlight-color:transparent}
.btj-nav:disabled{opacity:.25;cursor:default}
.btj-prev{left:1.5%}
.btj-next{right:1.5%}
.btj-close{position:absolute;top:max(14px,env(safe-area-inset-top));right:16px;width:44px;height:44px;border-radius:50%;
  border:1px solid rgba(214,174,92,.5);background:rgba(20,10,10,.7);color:#e8d6a8;font:20px/1 Arial,sans-serif;cursor:pointer;padding:0}
.btj-saved{position:absolute;top:max(24px,env(safe-area-inset-top));left:22px;color:#d6ae5c;font-size:16px;opacity:0;transition:opacity .4s;pointer-events:none}
.btj-saved.on{opacity:.9}
.btj-book[data-mode="1"]{width:min(94vw,calc(var(--vh,1vh)*88*.74),520px);aspect-ratio:.74/1;opacity:0;
  transform:scale(.85);transition:transform .5s,opacity .5s}
.btj-book[data-mode="1"].is-open{opacity:1;transform:scale(1)}
.btj-book[data-mode="1"] .btj-right,.btj-book[data-mode="1"] .btj-cover{display:none}
.btj-book[data-mode="1"] .btj-left{width:100%;border-radius:6px;opacity:1;box-shadow:0 22px 50px rgba(0,0,0,.6)}
`;

export function createJournal(opts) {
    opts = opts || {};
    const owner = opts.id || opts.owner || 'player';   // identifiant de CE carnet
    const O = JOURNALS[owner] || { key: journalKey(owner), label: 'Journal (' + owner + ')', cover: null };
    const KEY_ = opts.key || O.key;               // clé de sauvegarde de CE carnet (opts.key = ancienne façon, toujours acceptée)
    const readOnly = !!opts.readOnly;             // lecture seule : seulement si demandé (par défaut tout le monde écrit)
    const LABEL = opts.label || O.label;
    const COVER = opts.cover || O.cover;
    // ─── DONNÉES ─────────────────────────────────────────────────
    function normalize(d) {
        const pages = (d && Array.isArray(d.pages) ? d.pages : [])
            .slice(0, MAX_PAGES)
            .map(function(t) { return typeof t === 'string' ? t.slice(0, MAX_CHARS) : ''; });
        while (pages.length < 2 || pages.length % 2) pages.push('');
        return {
            version: 1,
            pages: pages,
            pos: d && Number.isInteger(d.pos) && d.pos >= 0 && d.pos < pages.length ? d.pos : 0,
            updated: d && Number.isFinite(d.updated) ? d.updated : 0
        };
    }

    function hasText(d) {
        return d.pages.some(function(t) { return t.trim() !== ''; });
    }

    function readLocal() {
        try {
            const raw = localStorage.getItem(KEY_);
            if (raw) return normalize(JSON.parse(raw));
        } catch (e) {
            console.warn('[journal] lecture impossible :', e);
        }
        return normalize(null);
    }

    function writeLocal() {
        try {
            localStorage.setItem(KEY_, JSON.stringify(data));
        } catch (e) {
            console.warn('[journal] sauvegarde navigateur impossible :', e);
        }
    }

    let data = readLocal();

    // Demande au navigateur de ne pas effacer ces données tout seul (une seule fois)
    let persistAsked = false;
    function askPersist() {
        if (persistAsked) return;
        persistAsked = true;
        try {
            if (navigator.storage && navigator.storage.persist) {
                const p = navigator.storage.persist();
                if (p && p.catch) p.catch(function() {});
            }
        } catch (e) {}
    }

    // ─── SAUVEGARDE ──────────────────────────────────────────────
    let saveTimer = null;
    let savedTimer = null;

    function showSaved() {
        if (!el.saved) return;
        el.saved.classList.add('on');
        clearTimeout(savedTimer);
        savedTimer = setTimeout(function() { el.saved.classList.remove('on'); }, 900);
    }

    function saveNow() {
        clearTimeout(saveTimer);
        saveTimer = null;
        writeLocal();
        if (hasText(data)) askPersist();
        showSaved();
    }

    function saveSoon() {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(saveNow, 350);
    }

    function flushOnLeave() {
        if (saveTimer) saveNow();
    }
    window.addEventListener('pagehide', flushOnLeave);
    document.addEventListener('visibilitychange', function() { if (document.hidden) flushOnLeave(); });

    // ─── INTERFACE ───────────────────────────────────────────────
    let root = null;
    let el = {};
    let isOpen = false;
    let perView = 2;        // 2 pages côte à côte, ou 1 seule sur petit écran portrait
    let p = 0;              // index de la page de gauche affichée
    let timers = [];

    function later(fn, ms) {
        const t = setTimeout(fn, ms);
        timers.push(t);
        return t;
    }

    function clearTimers() {
        timers.forEach(clearTimeout);
        timers = [];
    }

    function build() {
        if (root) return;
        if (!document.getElementById('btj-style')) {
            const st = document.createElement('style');
            st.id = 'btj-style';
            st.textContent = CSS;
            document.head.appendChild(st);
        }

        root = document.createElement('div');
        root.className = 'btj';
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-label', LABEL);
        if (COVER && COVER.length >= 3) {
            root.style.setProperty('--btj-c1', COVER[0]);
            root.style.setProperty('--btj-c2', COVER[1]);
            root.style.setProperty('--btj-c3', COVER[2]);
        }
        const ta = '<textarea class="btj-ta" spellcheck="false" autocomplete="off"';
        root.innerHTML =
            '<div class="btj-stage">' +
              '<div class="btj-book" data-mode="2">' +
                '<section class="btj-page btj-left">' + ta + ' aria-label="Page de gauche"></textarea><span class="btj-num"></span></section>' +
                '<section class="btj-page btj-right">' + ta + ' aria-label="Page de droite"></textarea><span class="btj-num"></span></section>' +
                '<div class="btj-cover"><div class="btj-cover-front"></div><div class="btj-cover-back"></div></div>' +
                '<button class="btj-nav btj-prev" type="button" aria-label="Page précédente">&#8249;</button>' +
                '<button class="btj-nav btj-next" type="button" aria-label="Page suivante">&#8250;</button>' +
              '</div>' +
              '<button class="btj-close" type="button" aria-label="Fermer">&#10005;</button>' +
              '<span class="btj-saved">&#10003;</span>' +
            '</div>';
        document.body.appendChild(root);

        el.stage = root.querySelector('.btj-stage');
        el.book = root.querySelector('.btj-book');
        el.ta = root.querySelectorAll('.btj-ta');
        el.num = root.querySelectorAll('.btj-num');
        el.prev = root.querySelector('.btj-prev');
        el.next = root.querySelector('.btj-next');
        el.close = root.querySelector('.btj-close');
        el.saved = root.querySelector('.btj-saved');

        if (readOnly) { el.ta[0].readOnly = true; el.ta[1].readOnly = true; }

        // Les touches tapées dans le livre ne doivent pas faire marcher le joueur (WASD, espace, E...)
        root.addEventListener('keydown', function(e) {
            e.stopPropagation();
            if (e.key === 'Escape') { e.preventDefault(); close(); }
        });

        [0, 1].forEach(function(i) {
            el.ta[i].addEventListener('input', function() {
                const idx = p + i;
                if (idx >= data.pages.length) return;
                data.pages[idx] = el.ta[i].value;
                data.updated = Date.now();
                flow(idx, el.ta[i].selectionStart);      // page pleine : la suite part sur la page d'après
                el.ta[i].scrollTop = 0;
                updateNav();
                saveSoon();
            });
        });

        el.prev.addEventListener('click', function() { turn(-1); });
        el.next.addEventListener('click', function() { turn(1); });
        el.close.addEventListener('click', close);

        // Clic dans le noir autour du livre = fermer (sans fermer quand on finit une sélection de texte dehors)
        let downOnBackdrop = false;
        root.addEventListener('pointerdown', function(e) {
            downOnBackdrop = (e.target === root || e.target === el.stage);
        });
        root.addEventListener('click', function(e) {
            if (downOnBackdrop && (e.target === root || e.target === el.stage)) close();
            downOnBackdrop = false;
        });
    }

    // ─── PAGE PLEINE : jamais de défilement, le texte continue sur la page suivante ───
    // Nombre de caractères qui tiennent sur une page (mesuré dans une zone invisible de la même taille)
    function fitLength(text) {
        const t = el.ta[0];
        if (!el.probe) {
            el.probe = t.cloneNode();
            el.probe.removeAttribute('aria-label');
            el.probe.setAttribute('aria-hidden', 'true');
            el.probe.tabIndex = -1;
            el.probe.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;pointer-events:none';
            t.parentNode.appendChild(el.probe);
        }
        const pr = el.probe;
        pr.style.width = t.offsetWidth + 'px';
        pr.style.height = t.offsetHeight + 'px';
        function fits(n) { pr.value = text.slice(0, n); return pr.scrollHeight <= pr.clientHeight + 1; }
        if (text.length <= MAX_CHARS && fits(text.length)) return text.length;
        let lo = 1, hi = Math.min(text.length, MAX_CHARS);
        while (lo < hi) {
            const m = Math.ceil((lo + hi) / 2);
            if (fits(m)) lo = m; else hi = m - 1;
        }
        // on coupe entre deux mots, pas au milieu d'un mot
        const cut = Math.max(text.lastIndexOf(' ', lo - 1), text.lastIndexOf('\n', lo - 1)) + 1;
        return cut > lo / 2 ? cut : lo;
    }

    // Fait passer ce qui dépasse de la page idx sur les pages suivantes. caret = position du curseur (ou null).
    function flow(idx, caret) {
        if (!el.ta || !el.ta[0].offsetHeight) return false;     // livre pas affiché : on ne peut pas mesurer
        let changed = false, target = null;
        for (let i = idx; i < data.pages.length; i++) {
            const text = data.pages[i];
            const k = text ? fitLength(text) : 0;
            if (k >= text.length) break;
            if (i + 1 >= data.pages.length) {
                if (data.pages.length + 2 > MAX_PAGES) break;    // carnet plein
                data.pages.push('', '');
            }
            let head = text.slice(0, k);
            let rest = text.slice(k);
            if (/\n$/.test(head)) head = head.slice(0, -1);
            else if (rest.charAt(0) === '\n') rest = rest.slice(1);
            const next = data.pages[i + 1];
            data.pages[i] = head;
            if (rest) data.pages[i + 1] = rest + (next && !/\s$/.test(rest) ? '\n' : '') + next;
            if (i === idx && caret !== null && caret > head.length) target = { i: i + 1, c: Math.max(0, caret - k) };
            changed = true;
        }
        if (!changed) return false;
        const shown = target ? target.i : null;
        if (shown !== null && shown >= p + perView) p = perView === 2 ? shown - shown % 2 : shown;   // on tourne la page
        data.pos = p;
        showPages();
        if (target) {
            const t = el.ta[target.i - p];
            t.focus({ preventScroll: true });
            t.setSelectionRange(target.c, target.c);
            flow(target.i, target.c);
        }
        return true;
    }

    function fit() {
        const vv = window.visualViewport;
        const h = vv ? vv.height : window.innerHeight;
        root.style.height = h + 'px';
        root.style.top = (vv ? vv.offsetTop : 0) + 'px';
        root.style.setProperty('--vh', (h / 100) + 'px');
    }

    function currentMode() {
        return window.innerWidth < 720 ? 1 : 2;
    }

    function updateNav() {
        const last = p + perView >= data.pages.length;
        const visibleHasText = data.pages.slice(p, p + perView).some(function(t) { return t.trim() !== ''; });
        el.prev.disabled = p === 0;
        el.next.disabled = readOnly ? last : (last && !visibleHasText);
    }

    function render() {
        // texte trop long (ancienne sauvegarde, texte écrit par Evelyn, écran plus petit) : on le répartit
        let moved = false;
        for (let i = 0; i < data.pages.length; i++) {
            if (data.pages[i] && flow(i, null)) moved = true;
        }
        if (moved) writeLocal();
        showPages();
    }

    function showPages() {
        el.ta[0].value = data.pages[p] || '';
        el.ta[1].value = data.pages[p + 1] || '';
        el.num[0].textContent = String(p + 1);
        el.num[1].textContent = String(p + 2);
        updateNav();
    }

    function turn(dir) {
        if (el.book.classList.contains('turning')) return;
        let np = p + dir * perView;
        if (dir > 0 && np >= data.pages.length) {
            if (readOnly) return;
            // à la fin : une nouvelle double page apparaît seulement si on a écrit sur celle-ci
            if (!data.pages.slice(p, p + perView).some(function(t) { return t.trim() !== ''; })) return;
            if (data.pages.length + 2 > MAX_PAGES) return;
            data.pages.push('', '');
        }
        if (np < 0) np = 0;
        if (np === p) return;
        el.book.classList.add('turning');
        later(function() {
            p = np;
            data.pos = p;
            render();
            writeLocal();
            el.book.classList.remove('turning');
        }, 130);
    }

    function onResize() {
        if (!isOpen) return;
        fit();
        const m = currentMode();
        if (m !== perView) {
            perView = m;
            if (perView === 2) p -= p % 2;
            el.book.dataset.mode = String(perView);
            el.book.classList.add('is-open', 'is-flipped');
            render();
        }
    }

    function trapKeys(e) {
        // Focus hors du livre (ex. clic sur le fond) : on bloque quand même les touches du jeu
        if (root.contains(e.target)) return;
        e.stopPropagation();
        if (e.key === 'Escape') close();
    }

    function open() {
        if (isOpen) return;
        build();
        isOpen = true;
        clearTimers();

        perView = currentMode();
        p = Math.min(data.pos, data.pages.length - 1);
        if (perView === 2) p -= p % 2;

        el.book.dataset.mode = String(perView);
        el.book.classList.remove('is-open', 'is-flipped', 'turning');
        render();
        fit();

        root.classList.add('on');
        render();                              // le livre a maintenant sa taille : on répartit le texte
        void root.offsetWidth;                 // force l'état de départ avant l'animation
        root.classList.add('show');
        later(function() { el.book.classList.add('is-open'); }, 120);

        if (perView === 2) {
            later(function() { el.book.classList.add('is-flipped'); focusWriting(); }, 1180);   // la couverture est retombée à gauche
        } else {
            el.book.classList.add('is-flipped');
            later(focusWriting, 600);
        }

        window.addEventListener('keydown', trapKeys, true);
        window.addEventListener('resize', onResize);
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', onResize);
            window.visualViewport.addEventListener('scroll', fit);
        }
    }

    function focusWriting() {
        if (readOnly) return;
        // Sur tablette / téléphone on n'ouvre pas le clavier tout seul : il cacherait le livre
        if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return;
        let i = 0;
        if (perView === 2 && (data.pages[p] || '').trim() !== '' && (data.pages[p + 1] || '') === '') i = 1;
        const t = el.ta[i];
        try {
            t.focus({ preventScroll: true });
            t.setSelectionRange(t.value.length, t.value.length);
        } catch (e) {}
    }

    function close() {
        if (!isOpen) return;
        isOpen = false;
        clearTimers();
        if (saveTimer) saveNow();
        window.removeEventListener('keydown', trapKeys, true);
        window.removeEventListener('resize', onResize);
        if (window.visualViewport) {
            window.visualViewport.removeEventListener('resize', onResize);
            window.visualViewport.removeEventListener('scroll', fit);
        }
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        root.classList.remove('show');
        later(function() {
            root.classList.remove('on');
            el.book.classList.remove('is-open', 'is-flipped', 'turning');
        }, 320);
        if (typeof opts.onClose === 'function') opts.onClose();
    }

    // ─── ÉCRITURE PAR PROGRAMME (Evelyn) : mêmes règles de sauvegarde que la frappe au clavier ───
    function touched() {
        data.updated = Date.now();
        saveNow();                                  // écrit dans le navigateur tout de suite (comme quand tu tapes)
        if (isOpen) render();
        try { window.dispatchEvent(new CustomEvent('illusion:journal-change', { detail: { key: KEY_ } })); } catch (e) {}
    }

    function lastUsedPage() {
        for (let i = data.pages.length - 1; i >= 0; i--) if (data.pages[i].trim() !== '') return i;
        return 0;
    }

    function write(text, o) {
        text = String(text == null ? '' : text);
        if (!text.trim()) return false;
        o = o || {};
        let i = lastUsedPage();
        if (o.newPage && data.pages[i].trim() !== '') i++;
        let rest = text;
        while (rest.length) {
            while (i >= data.pages.length) {
                if (data.pages.length + 2 > MAX_PAGES) return false;       // carnet plein
                data.pages.push('', '');
            }
            const cur = data.pages[i];
            const sep = cur && !/\n$/.test(cur) ? '\n' : '';
            const room = MAX_CHARS - cur.length - sep.length;
            if (room <= 0) { i++; continue; }
            data.pages[i] = cur + sep + rest.slice(0, room);
            rest = rest.slice(room);
            if (rest.length) i++;
        }
        while (data.pages.length < 2 || data.pages.length % 2) data.pages.push('');
        touched();
        return true;
    }

    function replace(oldText, newText, o) {
        oldText = String(oldText == null ? '' : oldText);
        if (!oldText) return false;
        newText = String(newText == null ? '' : newText);
        o = o || {};
        let done = false;
        for (let i = 0; i < data.pages.length; i++) {
            if (data.pages[i].indexOf(oldText) === -1) continue;
            data.pages[i] = (o.all ? data.pages[i].split(oldText).join(newText) : data.pages[i].replace(oldText, function() { return newText; })).slice(0, MAX_CHARS);
            done = true;
            if (!o.all) break;
        }
        if (done) touched();
        return done;
    }

    function erase(text, o) { return replace(text, '', o); }

    function setPage(i, text) {
        if (!Number.isInteger(i) || i < 0 || i >= MAX_PAGES) return false;
        while (i >= data.pages.length) data.pages.push('');
        while (data.pages.length % 2) data.pages.push('');
        data.pages[i] = String(text == null ? '' : text).slice(0, MAX_CHARS);
        touched();
        return true;
    }

    // Relit le navigateur (si un autre onglet / un import a changé le carnet)
    function reload() {
        data = readLocal();
        if (isOpen) render();
    }

    return {
        id: owner,
        open: open,
        close: close,
        isOpen: function() { return isOpen; },
        write: write,
        erase: erase,
        replace: replace,
        setPage: setPage,
        getPages: function() { return data.pages.slice(); },
        reload: reload,
        // Pour l'export / import JSON du jeu
        exportData: function() { return { version: data.version, pages: data.pages.slice(), updated: data.updated }; },
        importData: function(d) {
            if (!d || !Array.isArray(d.pages)) return;
            data = normalize(d);
            data.updated = Date.now();
            writeLocal();
            if (isOpen) render();
        }
    };
}
