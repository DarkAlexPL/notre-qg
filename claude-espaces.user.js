// ==UserScript==
// @name         Claude Espaces – by Zante
// @namespace    Zante Alex
// @version      3.48
// @description  Accueil en espaces et sous-projets pour claude.ai : tuiles animées, symboles, descriptions, artéfacts, et choix du projet pour chaque nouvelle discussion. Ne supprime rien.
// @author       Alex – ZANTE
// @match        https://claude.ai/*
// @run-at       document-idle
// @grant        none
// @updateURL    https://darkalexpl.github.io/notre-qg/claude-espaces.user.js
// @downloadURL  https://darkalexpl.github.io/notre-qg/claude-espaces.user.js
// ==/UserScript==

(function () {
  'use strict';
  // Un seul exemplaire à la fois (ce script peut aussi être chargé par « QG – Sync projets »)
  if (document.documentElement.hasAttribute('data-claude-espaces')) return;
  document.documentElement.setAttribute('data-claude-espaces', '3.17');
  // Notre QG indique qui clique (#qui=alex|lena) : retenu pour cet onglet, avant que l'adresse soit nettoyée
  { const q = location.hash.match(/[#&]qui=(alex|lena)\b/); if (q) { try { sessionStorage.setItem('qgSync.meSession', q[1]); } catch (e) {} } }

  const KEY = 'unProjet.actif';      // uuid du projet actif, ou 'ALL'
  const SEP = ' / ';                 // séparateur des sous-projets : "Euridis / Cours"

  // ===== Symboles et couleurs (modifiables) =====
  // [mot présent dans le nom du projet, symbole, couleur]
  const STYLES = [
    ['Espace - Alex',   '🫅', '#2786b8'],
    ['Archives',        '🗄️', '#8d99ae'],
    ['Hors agent',      '🧰', '#adb5bd'],
    ['Salle',           '🏋️', '#ef476f'],
    ['Alimentation',    '🍽️', '#f4a261'],
    ['Vinted',          '🛍️', '#2a9d8f'],
    ['Bonne Santé',     '🥗', '#52b788'],
    ['Santé',           '🩺', '#52b788'],
    ['Comment utiliser','💡', '#e9c46a'],
    ['CV',              '💼', '#4895ef'],
    ['LinkedIn',        '🔗', '#0a66c2'],
    ['Espace - Léna',   '👸', '#8b5cf6'],
    ['Euridis',         '🎓', '#3f51b5'],
    ['Grand Oral',      '🎤', '#0082c3'],
    ['TNI',             '🧠', '#7b2cbf'],
    ['Alternance',      '🏢', '#3a86ff'],
    ['Inetum',          '💻', '#3a86ff'],
    ['Vie pratique',    '🏠', '#c08552'],
    ['Quotidien',       '🏠', '#c08552'],
    ['Tech & outils',   '🛠️', '#4cc9f0'],
    ['Projets',         '🚀', '#d97757'],
    ['Voyage',          '✈️', '#00b4d8'],
    ['À trier',         '❓', '#adb5bd'],
    ['Autre',           '📦', '#8d99ae'],
  ];
  // Symbole d'un dossier ou projet précis (chemin exact)
  const EXACT = {
    'Voyage / Léna & Alex': ['❤️', '#e63946'],
    'Voyage / Alex': ['🗺️', '#0096c7'],
    'Voyage / Léna': ['🧭', '#c77dff'],
    'Espace - Alex / Projets': ['🚀', '#d97757'],
    'Espace - Alex / Projets / Pro': ['💻', '#264653'],
    'Espace - Alex / Projets / Pro / ZANTE': ['🌐', '#1a3fd8'],
    'Espace - Alex / CV + LinkedIn': ['💼', '#4895ef'],
    'Espace - Alex / CV + LinkedIn / CV': ['📄', '#4895ef'],
    'Espace - Alex / Alternance': ['📈', '#3a86ff'],
    'Espace - Léna / Inetum': ['🏢', '#3a86ff'],
    'Espace - Léna / Autre': ['🗂️', '#8d99ae'],
    'Espace - Alex / Projets / Pro / Clients': ['🤝', '#e9a23b'],
    'Espace - Alex / Projets / Perso': ['😊', '#e76f51'],
    'Applications - Léna & Alex / Notre QG': ['⭐', '#5b6ee1'],
    'Applications - Léna & Alex / Budget': ['💰', '#2d6a4f'],
    'Applications - Léna & Alex / Collections': ['🎴', '#f2b705'],
    'Applications - Léna & Alex / Bonne Santé': ['🥗', '#52b788'],
  };
  // Nom personnalisé de la tuile « Général » d'un dossier
  const GENERAL = {
    'Agent IA Vinted - Léna & Alex': { label: 'Agent IA', icon: '🤖', sub: 'dis « Salut » pour lancer l\'agent' },
    'Applications - Léna & Alex': { hide: true }, // plus de discussions dans le projet principal : tout est dans les sous-projets
    'Applications - Léna & Alex / Bonne Santé': { hide: true }, // masqué, mais gardé dans Claude (pesée du samedi, journal, recettes)
  };

  // Description des dossiers qui ne sont pas des projets Claude
  const FOLDER_DESC = {
    'Espace - Alex': 'Tout ce qui concerne Alex : études, CV, projets, quotidien et tech.',
    'Espace - Léna': 'Tout ce qui concerne Léna : Euridis, Inetum, santé et le reste.',
    'Voyage': 'Tous les voyages : ceux d\'Alex, ceux de Léna et ceux à deux.',
    'Voyage / Léna': 'Voyages perso de Léna.',
    'Voyage / Léna & Alex': 'Voyages à deux.',
    'Espace - Alex / CV + LinkedIn': 'CV et profil LinkedIn d\'Alex.',
    'Espace - Alex / Projets': 'Projets pro (ZANTE et clients) et projets perso d\'Alex.',
    'Espace - Alex / Projets / Pro': 'Micro-entreprise ZANTE et clients.',
    'Applications - Léna & Alex / Notre QG': 'Le QG : to-do, courses, ménage, cinéma, appartement.',
    'Applications - Léna & Alex / Budget': 'Budget d\'Alex : mois, dettes, épargne.',
    'Applications - Léna & Alex / Collections': 'Collection Pokémon et autres collections.',
    'Applications - Léna & Alex / Bonne Santé': 'Alimentation et salle d\'Alex et Léna.',
  };

  // Dossiers d'artéfacts rattachés à un espace (tuile 🎨 dans le dossier + filtre de la barre latérale)
  const ARTIFACT_FOLDERS = {
    'Espace - Alex': '60918fcd-727d-4b9c-86dc-5ae9bda6fdf4',
    'Espace - Léna': '46d45b96-2178-4444-bf71-d2ce3187ab80',
    'Applications - Léna & Alex / Bonne Santé': '0a83bd9f-d6f9-4a0a-b6d2-8ad5e55086cb',
    'Voyage': '284ef0d8-a646-411b-b435-aed9c7a51954',
  };

  // Discussions toujours visibles dans la barre latérale, quel que soit le projet choisi
  const KEEP = ['To-do List', 'Organisation Claude', 'Organisation QG'];

  // Projets à ne pas afficher sur l'accueil (ils restent dans Claude)
  const HIDE = ['Comment utiliser Claude'];
  // Un seul projet « Archives » ; les anciens « … / Archives » sont repris dedans puis masqués
  const ARCH_NOM = 'Archives';
  const estArch = (p) => { const n = (p.name || '').trim(); return n === ARCH_NOM || /\/\s*Archives$/i.test(n); };

  // Voyages pas pour tout de suite : projets rangés dans Voyage mais cachés tant qu'on ne part pas.
  // Une tuile « Je pars en voyage » (dossier Voyage) les affiche ou les recache.
  const PAYS_CACHES = ['Japon', 'Thaïlande'];
  const PAYS_KEY = 'claude-espaces-pays';
  const paysVisibles = () => localStorage.getItem(PAYS_KEY) === '1';
  const estPaysCache = (name) => {
    const n = name.trim().toLowerCase();
    return PAYS_CACHES.some((c) => n.startsWith('voyage' + SEP.toLowerCase()) && n.endsWith(SEP.toLowerCase() + c.toLowerCase()));
  };

  // Ordre voulu des sous-projets d'un dossier (les autres suivent par ordre alphabétique)
  const ORDER = { 'Applications - Léna & Alex': ['Notre QG', 'Budget', 'Collections', 'Bonne Santé'] };
  const orderIdx = (parent, name) => { const i = (ORDER[parent] || []).indexOf(name); return i === -1 ? 99 : i; };

  // Toujours rangés en dernier
  const LAST = ['autre', 'autres', 'à trier', 'archives'];
  const rank = (name) => {
    const n = name.toLowerCase();
    const i = LAST.findIndex((k) => n === k || n.startsWith(k + ' '));
    return i === -1 ? -1 : i;
  };
  const find = (name) => {
    const n = name.toLowerCase();
    const s = STYLES.find(([k]) => n.includes(k.toLowerCase()));
    return s && { icon: s[1], color: s[2] };
  };

  // ===== Drapeaux des pays et des villes (voyages) =====
  // Un sous-projet nommé comme un pays ou une ville reçoit le drapeau du pays.
  const COUNTRIES = {
    fr: 'france', jp: 'japon japan', gb: 'royaume-uni angleterre ecosse uk', us: 'etats-unis usa amerique',
    es: 'espagne', it: 'italie', de: 'allemagne', pt: 'portugal', be: 'belgique', ch: 'suisse',
    nl: 'pays-bas hollande', at: 'autriche', ie: 'irlande', gr: 'grece', hr: 'croatie', cz: 'tchequie',
    pl: 'pologne', hu: 'hongrie', se: 'suede', no: 'norvege', dk: 'danemark', fi: 'finlande', is: 'islande',
    tr: 'turquie', ma: 'maroc', tn: 'tunisie', dz: 'algerie', eg: 'egypte', sn: 'senegal', cm: 'cameroun',
    ci: "cote d'ivoire", za: 'afrique du sud', ke: 'kenya', tz: 'tanzanie', mu: 'maurice', mg: 'madagascar',
    re: 'reunion', ca: 'canada', mx: 'mexique', br: 'bresil', ar: 'argentine', pe: 'perou', cl: 'chili',
    co: 'colombie', cu: 'cuba', do: 'republique dominicaine', cn: 'chine', kr: 'coree du sud coree',
    th: 'thailande', vn: 'vietnam', id: 'indonesie bali', ph: 'philippines', my: 'malaisie', sg: 'singapour',
    in: 'inde', lk: 'sri lanka', mv: 'maldives', ae: 'emirats arabes unis emirats', qa: 'qatar',
    au: 'australie', nz: 'nouvelle-zelande', ru: 'russie', ua: 'ukraine', ro: 'roumanie', bg: 'bulgarie',
    mt: 'malte', cy: 'chypre', lu: 'luxembourg', mc: 'monaco', hk: 'hong kong', tw: 'taiwan',
  };
  const CITIES = {
    fr: 'paris strasbourg metz lyon marseille nice bordeaux lille toulouse nantes colmar mulhouse',
    jp: 'tokyo kyoto osaka hiroshima nara sapporo okinawa',
    gb: 'londres london edimbourg manchester liverpool', us: 'new york los angeles miami las vegas san francisco chicago',
    es: 'barcelone madrid seville valence malaga', it: 'rome milan venise florence naples',
    de: 'berlin munich francfort hambourg cologne', pt: 'lisbonne porto', be: 'bruxelles bruges anvers',
    ch: 'geneve zurich bale lausanne', nl: 'amsterdam rotterdam', at: 'vienne salzbourg', ie: 'dublin',
    gr: 'athenes santorin mykonos', hr: 'dubrovnik split zagreb', cz: 'prague', pl: 'cracovie varsovie',
    hu: 'budapest', se: 'stockholm', no: 'oslo', dk: 'copenhague', tr: 'istanbul', ma: 'marrakech casablanca',
    eg: 'le caire', ca: 'montreal quebec toronto vancouver', br: 'rio', cn: 'pekin shanghai', kr: 'seoul',
    th: 'bangkok phuket', vn: 'hanoi', ae: 'dubai abu dhabi', au: 'sydney melbourne', ru: 'moscou',
  };
  const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’]/g, "'");
  const PLACES = [];
  for (const src of [COUNTRIES, CITIES]) {
    for (const [code, names] of Object.entries(src)) {
      for (const n of splitNames(names)) PLACES.push([n, code]);
    }
  }
  function splitNames(names) {
    const multi = ['afrique du sud', 'republique dominicaine', 'coree du sud', 'emirats arabes unis', 'sri lanka',
      'hong kong', 'new york', 'los angeles', 'las vegas', 'san francisco', 'le caire', 'abu dhabi', "cote d'ivoire"];
    let rest = ' ' + names + ' ';
    const out = [];
    for (const m of multi) if (rest.includes(' ' + m + ' ')) { out.push(m); rest = rest.replace(' ' + m + ' ', ' '); }
    return out.concat(rest.split(' ').filter(Boolean));
  }
  PLACES.sort((a, b) => b[0].length - a[0].length); // noms les plus longs d'abord
  function flagOf(text) {
    const t = ' ' + norm(text).replace(/[^a-z0-9' -]/g, ' ') + ' ';
    for (const [n, code] of PLACES) {
      if (new RegExp('[ -]' + n.replace(/[-']/g, '\\$&') + '[ -]').test(t)) return code;
    }
    return null;
  }
  // Couleur d'un pays ou d'une ville = couleur dominante de son drapeau
  const FLAG_COL = { jp: '#bc002d', gb: '#c8102e', th: '#2e3192', vn: '#da251d', it: '#009246', fr: '#0055a4', es: '#f1bf00',
    us: '#3c3b6e', de: '#dd0000', pt: '#006600', be: '#fdda24', ch: '#d52b1e', nl: '#ae1c28', ie: '#169b62', gr: '#0d5eaf',
    ma: '#c1272d', tr: '#e30a17', ca: '#d80621', kr: '#003478', cn: '#de2910', id: '#e70011', mx: '#006847', br: '#009c3b',
    ae: '#00732f', au: '#00247d', cm: '#007a5e', sn: '#00853f' };
  const emojiFlag = (code) => code.toUpperCase().replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));

  // Le symbole vient d'abord du dernier niveau ("Santé"), sinon du chemin complet
  // Couleurs des personnes (comme dans Notre QG) : Alex = bleu, Léna = violet.
  // L'espace prend la couleur de base, ses sous-projets des nuances de la même famille.
  const FAMILLES = {
    'Espace - Alex': ['#2786b8', ['#3d9bd0', '#1f6fa0', '#18b2d8', '#4fb3d9', '#2a6fdb', '#1a93a8', '#5aa9e6', '#3a7bd5']],
    'Espace - Léna': ['#8b5cf6', ['#a78bfa', '#7c3aed', '#c084fc', '#9b6ee1', '#b57bee', '#6d4bd8', '#d19bff', '#8e7cf0']],
  };
  function famille(path) {
    const racine = path.split(SEP)[0];
    const f = FAMILLES[racine];
    if (!f) return null;
    return path === racine ? f[0] : null;   // sous-projets : couleur liée au thème du projet
  }
  function look(path) {
    const r = look0(path);
    const c = famille(path);
    return c ? { icon: r.icon, color: c } : r;
  }
  function look0(path) {
    if (EXACT[path]) return { icon: EXACT[path][0], color: EXACT[path][1] };
    const parts = path.split(SEP);
    const last = parts[parts.length - 1];
    const fl = flagOf(last);
    if (fl) return { icon: 'flag:' + fl, color: FLAG_COL[fl] || '#00b4d8' };
    const st = find(last) || find(path);
    if (st) return st;
    let h = 0;
    for (const ch of path) h = (h * 31 + ch.charCodeAt(0)) % 360;
    return { icon: '📁', color: `hsl(${h}, 55%, 60%)` };
  }
  let orgId = null;
  let projects = [];
  let allowed = new Set();           // discussions du projet actif
  let active = localStorage.getItem(KEY);
  let lastFetch = 0;
  let newMode = false;               // accueil ouvert pour ranger une nouvelle discussion
  const unknown = new Set();

  // ---------- API claude.ai (mêmes cookies que la page) ----------
  const api = async (path) => {
    const r = await fetch('/api' + path, { credentials: 'include' });
    if (!r.ok) throw new Error(r.status + ' ' + path);
    return r.json();
  };
  const list = (x) => (Array.isArray(x) ? x : x && Array.isArray(x.data) ? x.data : []);

  async function loadOrg() {
    if (orgId) return;
    const orgs = list(await api('/organizations'));
    const org = orgs.find((o) => (o.capabilities || []).includes('chat')) || orgs[0];
    orgId = org && org.uuid;
  }

  async function loadProjects() {
    await loadOrg();
    projects = list(await api(`/organizations/${orgId}/projects`))
      .filter((p) => !p.archived_at)
      .filter((p) => !HIDE.some((h) => p.name.trim().toLowerCase() === h.toLowerCase()) && !estArch(p))
      .filter((p) => paysVisibles() || !estPaysCache(p.name))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }

  async function loadAllowed() {
    lastFetch = Date.now();
    unknown.clear();
    if (!active || active === 'ALL') { allowed = new Set(); return; }
    let convs;
    try {
      convs = list(await api(`/organizations/${orgId}/projects/${active}/conversations`));
    } catch (e) {
      convs = list(await api(`/organizations/${orgId}/chat_conversations`)).filter(
        (c) => c.project_uuid === active || (c.project && c.project.uuid === active)
      );
    }
    allowed = new Set(convs.map((c) => c.uuid));
  }

  // ---------- Masquage (affichage seulement) ----------
  const idFrom = (href, kind) => {
    const m = href && href.match(new RegExp('/' + kind + '/([0-9a-f-]{36})'));
    return m && m[1];
  };
  const filtering = () => active && active !== 'ALL';
  // Ligne complète d'une discussion : <li> dans la barre latérale, sinon la ligne de la bibliothèque
  // (titre + miniatures d'artéfacts), pour ne pas laisser de cases vides quand on masque.
  const ROW_STOP = 'main, body, table, ul, ol, nav, section, [role="table"], [role="list"], [role="rowgroup"]';
  const rowOf = (a) => {
    const li = a.closest('li');
    if (li) return li;
    let el = a;
    for (let i = 0; i < 5; i++) {
      const p = el.parentElement;
      if (!p || p.matches(ROW_STOP) || p.querySelectorAll('a[href*="/chat/"]').length > 1 || p.querySelector('input, [role="tab"], h1, h2, nav')) break;
      el = p;
    }
    return el;
  };

  function apply() {
    const on = filtering();
    document.querySelectorAll('a[href*="/chat/"]').forEach((a) => {
      if (a.closest('#up-home')) return;
      const id = idFrom(a.getAttribute('href'), 'chat');
      if (!id) return;
      const title = (a.textContent || '').trim();
      const keep = KEEP.some((k) => title.startsWith(k));
      const hide = on && !keep && !allowed.has(id);
      rowOf(a).style.display = hide ? 'none' : '';
      if (hide && !unknown.has(id)) { unknown.add(id); maybeRefresh(); }
    });
    const activeName = ((projects.find((x) => x.uuid === active) || {}).name || '');
    document.querySelectorAll('a[href*="/artifacts?folder="]').forEach((a) => {
      if (a.closest('#up-home')) return;
      const m = (a.getAttribute('href') || '').match(/folder=([0-9a-f-]{36})/);
      if (!m) return;
      const key = Object.keys(ARTIFACT_FOLDERS).find((k) => ARTIFACT_FOLDERS[k] === m[1]);
      const show = !on || !key || activeName === key || activeName.startsWith(key + SEP);
      (a.closest('li') || a).style.display = show ? '' : 'none';
    });
    document.querySelectorAll('a[href*="/project/"]').forEach((a) => {
      if (a.closest('#up-home')) return;
      const id = idFrom(a.getAttribute('href'), 'project');
      if (!id) return;
      (a.closest('li') || a).style.display = on && id !== active ? 'none' : '';
    });
    updateButton();
    embellir();
  }

  // Une nouvelle discussion apparaît : on recharge la liste (max toutes les 8 s)
  function maybeRefresh() {
    if (Date.now() - lastFetch < 8000) return;
    loadAllowed().then(apply).catch(() => {});
  }

  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; apply(); decorateTasks(); decorateArtifacts(); });
  }


  // ---------- Tâches planifiées : cartes avec symbole ----------
  // Le symbole = le premier emoji du nom de la tâche. Couleur choisie ci-dessous (sinon gris).
  const TASK_COLORS = { '🃏': '#e63946', '⚖️': '#2a9d8f', '🗂️': '#7b2cbf', '📅': '#3a86ff', '💰': '#2d6a4f', '✈️': '#0077b6' };
  const EMOJI_RE = /^\s*((?:\p{Extended_Pictographic}|\p{Regional_Indicator}{2})️?(?:‍\p{Extended_Pictographic}️?)*)\s*/u;
  function stripLead(root, emo) {
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) {
      if (!n.nodeValue.trim()) continue;
      const m = n.nodeValue.match(EMOJI_RE);
      if (m && m[1].replace(/️/g, '') === emo.replace(/️/g, '')) n.nodeValue = n.nodeValue.slice(m[0].length);
      return;
    }
  }
  function decorateTasks() {
    if (!location.pathname.startsWith('/scheduled-task')) return;
    document.querySelectorAll('a[href*="/scheduled-task/trig_"]').forEach((a) => {
      let card = a.parentElement;
      while (card && card !== document.body && !/Chaque|Tous les|Une fois|Actif|En pause/.test(card.textContent.replace(a.textContent, ''))) card = card.parentElement;
      if (!card || card === document.body || card.offsetHeight > 400) return;
      let emo = card.dataset.upEmo;
      if (!emo) {
        const m = a.textContent.match(EMOJI_RE);
        if (!m) return;
        emo = m[1];
        card.dataset.upEmo = emo;
        const color = TASK_COLORS[emo] || TASK_COLORS[emo.replace(/️/g, '')] || '#8d99ae';
        card.classList.add('up-task');
        card.style.setProperty('--up-c', color);
        const ic = document.createElement('div');
        ic.className = 'up-task-ic';
        ic.textContent = emo;
        ic.setAttribute('aria-hidden', 'true');
        card.prepend(ic);
      }
      // Retire le symbole en double au début du titre et de la description
      stripLead(a, emo);
      [...card.children].forEach((c) => { if (!c.classList.contains('up-task-ic') && !c.contains(a)) stripLead(c, emo); });
      card.querySelectorAll('div,p,span').forEach((d) => { if (!d.contains(a) && !d.classList.contains('up-task-ic') && d.children.length === 0) stripLead(d, emo); });
    });
  }


  // ---------- Page Artéfacts : dossiers avec symbole, rangement par dossier ----------
  // [nom du dossier, symbole, couleur]  (flag-jp = drapeau japonais en image)
  const ART_FOLDERS = {
    'Artéfacts Alex': ['🫅', '#2786b8'],
    'Artéfacts Léna': ['👸', '#8b5cf6'],
    'Artéfacts Voyage': ['✈️', '#00b4d8'],
    'Artéfacts Salle & repas': ['🥗', '#52b788'],
    'Artéfacts Applications': ['📱', '#ec5fa6'],
    'Archives': ['📦', '#8d99ae'],
    'Cours': ['🎓', '#9b5de5'],
    'Pro': ['💻', '#2a9d8f'],
    'Autre': ['🗂️', '#8d99ae'],
    'Inetum': ['🏢', '#0077b6'],
    'Londres': ['flag-gb', '#c1121f'],
    'Thaïlande': ['flag-th', '#2d3a8c'],
  };
  // Drapeaux en image (Windows n'affiche pas les emojis de drapeaux : il montre « GB », « TH »)
  const FLAG_SVG = {
    'flag-gb': '<svg viewBox="0 0 60 40" width="22" height="15" style="border-radius:2px;box-shadow:0 1px 2px #0006"><rect width="60" height="40" fill="#012169"/><path d="M0 0L60 40M60 0L0 40" stroke="#fff" stroke-width="8"/><path d="M0 0L60 40M60 0L0 40" stroke="#c8102e" stroke-width="3"/><path d="M30 0V40M0 20H60" stroke="#fff" stroke-width="13"/><path d="M30 0V40M0 20H60" stroke="#c8102e" stroke-width="8"/></svg>',
    'flag-th': '<svg viewBox="0 0 30 20" width="22" height="15" style="border-radius:2px;box-shadow:0 1px 2px #0006"><rect width="30" height="20" fill="#a51931"/><rect y="3.3" width="30" height="13.4" fill="#f4f5f8"/><rect y="6.7" width="30" height="6.6" fill="#2d2a4a"/></svg>',
  };
  const flagSvg = (icon, w, h) => (FLAG_SVG[icon] || '').replace('width="22" height="15"', 'width="' + w + '" height="' + h + '"');
  const JP_SVG = '<svg viewBox="0 0 30 20" width="22" height="15" style="border-radius:2px;box-shadow:0 1px 2px #0006"><rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="6" fill="#bc002d"/></svg>';
  function decorateArtifacts() {
    if (location.pathname !== '/artifacts') return;
    const atRoot = !/[?&]folder=/.test(location.search);
    // seule la zone de recherche compte (les boutons radio Grille/Liste ont aussi une valeur)
    const searching = [...document.querySelectorAll('main input[type="search"], main input[type="text"], main input:not([type])')].some((i) => i.value && i.value.trim());
    document.querySelectorAll('main a[aria-label]').forEach((a) => {
      const label = a.getAttribute('aria-label');
      if (/accéder au dossier$/.test(label)) return; // petit lien « dans X » sous le titre
      let row = a.parentElement;
      while (row && row.tagName !== 'MAIN' && !row.querySelector('button[aria-label^="Plus d"]')) row = row.parentElement;
      if (!row || row.tagName === 'MAIN') return;
      // À la racine : on ne montre que les dossiers principaux et les artéfacts pas encore rangés
      const nested = /, dans /.test(label);
      const hide = atRoot && !searching && nested;
      // La case entière de la liste ou de la grille (pour ne pas laisser de trou)
      let cell = row;
      while (cell.parentElement && cell.parentElement.tagName !== 'MAIN' && cell.parentElement.children.length < 2) cell = cell.parentElement;
      cell.classList.toggle('up-af-hide', hide);
      const fm = label.match(/^(.*), dossier(?:, dans .*)?$/);
      if (!fm) { row.classList.add('up-af-item'); return; }
      const [icon, color] = ART_FOLDERS[fm[1]] || ['📁', '#e9c46a'];
      row.classList.add('up-af');
      row.style.setProperty('--up-c', color);
      const grid = row.offsetHeight > 110;
      row.classList.toggle('up-af-grid', grid);
      // L'icône du dossier à côté du nom (claude.ai : [data-artifact-folder-icon])
      // (les miniatures d'aperçu sont dans un bloc aria-hidden ; l'icône à côté du nom est la dernière de la carte)
      const icons = [...row.querySelectorAll('[data-artifact-folder-icon]')];
      let holder = icons.filter((m) => !m.closest('[aria-hidden="true"]')).pop() || icons.pop();
      if (!holder) {
        // secours : l'élément vide juste avant le nom du dossier
        const name = [...row.querySelectorAll('*')].find((x) => x.children.length === 0 && x.textContent.trim() === fm[1] && x.offsetParent !== null);
        for (let n = name, i = 0; !holder && n && n !== row && i < 5; i++, n = n.parentElement) {
          const prev = n.previousElementSibling;
          if (prev && !prev.textContent.trim() && prev.offsetWidth >= 14 && prev.offsetWidth <= 80) holder = prev;
        }
      }
      if (!holder) {
        // nouvelle page « Votre bibliothèque » : pas d'icône à côté du nom → grande tuile au centre de l'aperçu
        const cover = row.querySelector('.aspect-video');
        if (!cover || cover.querySelector('.up-af-ic')) return;
        const c = document.createElement('span');
        c.className = 'up-af-ic up-af-cover';
        c.setAttribute('aria-hidden', 'true');
        if (icon === 'flag-jp') c.innerHTML = JP_SVG.replace('width="22" height="15"', 'width="40" height="27"'); else if (FLAG_SVG[icon]) c.innerHTML = flagSvg(icon, 40, 27); else c.textContent = icon;
        if (getComputedStyle(cover).position === 'static') cover.style.position = 'relative';
        [...cover.children].forEach((k) => { k.style.opacity = '.18'; });
        cover.appendChild(c);
        return;
      }
      if (holder.querySelector('.up-af-ic')) return; // déjà fait (on refait si claude.ai a redessiné la carte)
      const t = document.createElement('span');
      t.className = 'up-af-ic';
      t.setAttribute('aria-hidden', 'true');
      if (icon === 'flag-jp') t.innerHTML = JP_SVG; else if (FLAG_SVG[icon]) t.innerHTML = flagSvg(icon, 22, 15); else t.textContent = icon;
      const hs = Math.max(holder.offsetWidth, holder.offsetHeight);
      if (hs) { t.style.width = t.style.height = Math.max(hs, 28) + 'px'; t.style.fontSize = Math.round(Math.max(hs, 28) * 0.58) + 'px'; t.style.borderRadius = '28%'; }
      if (/^(svg|img)$/i.test(holder.tagName)) {
        // icône sans conteneur : on la cache et on pose la tuile par-dessus
        const box = holder.parentElement;
        if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
        holder.style.visibility = 'hidden';
        t.style.left = (holder.offsetLeft + holder.offsetWidth / 2) + 'px';
        t.style.top = (holder.offsetTop + holder.offsetHeight / 2) + 'px';
        box.appendChild(t);
      } else {
        if (getComputedStyle(holder).position === 'static') holder.style.position = 'relative';
        holder.style.overflow = 'visible';
        holder.style.background = 'transparent';
        [...holder.children].forEach((c) => { c.style.visibility = 'hidden'; });
        holder.appendChild(t);
      }
    });
  }

  // ---------- Bouton flottant ----------
  function addButton() {
    if (document.getElementById('up-btn')) return;
    const b = document.createElement('button');
    b.id = 'up-btn';
    b.onclick = () => openHome();
    Object.assign(b.style, {
      position: 'fixed', right: '12px', bottom: '96px', zIndex: 99998,
      maxWidth: '55vw', padding: '8px 12px', borderRadius: '999px',
      border: '1px solid #555', background: '#2a2a2a', color: '#fff',
      font: '600 13px system-ui, sans-serif', overflow: 'hidden',
      whiteSpace: 'nowrap', textOverflow: 'ellipsis', boxShadow: '0 2px 10px #0006',
    });
    document.body.appendChild(b);
    updateButton();
    placeButton();
    setInterval(placeButton, 400);
    setInterval(hidePaysNatifs, 800);
    window.addEventListener('resize', placeButton);
  }

  // Masque aussi les pays dans la liste native des projets et la barre latérale
  function hidePaysNatifs() {
    const show = paysVisibles();
    document.querySelectorAll('a[href*="/project/"]').forEach((a) => {
      const t = (a.getAttribute('aria-label') || a.textContent || '').trim();
      if (!estPaysCache(t.replace(/\s+(Classique|Personnel)$/i, '').split('\n')[0].trim()) && !PAYS_CACHES.some((c) => t.toLowerCase().startsWith('voyage' + SEP.toLowerCase()) && t.toLowerCase().includes(SEP.toLowerCase() + c.toLowerCase()))) return;
      const box = a.closest('li') || a.parentElement;
      if (box) box.style.display = show ? '' : 'none';
    });
  }

  // Le bouton se pose au-dessus de la zone de saisie (elle grandit quand on écrit) pour ne jamais la cacher
  function placeButton() {
    const b = document.getElementById('up-btn');
    if (!b) return;
    const ed = document.querySelector('div[contenteditable="true"], textarea');
    let box = ed;
    for (let i = 0; box && i < 6; i++) {
      const r = box.getBoundingClientRect();
      if (r.width > window.innerWidth * 0.6 && r.height > 60) break;
      box = box.parentElement;
    }
    const r = box && box.getBoundingClientRect();
    const ok = r && r.height > 40 && r.top > 40 && r.top < window.innerHeight;
    b.style.bottom = (ok ? Math.round(window.innerHeight - r.top + 8) : 96) + 'px';
  }

  function updateButton() {
    const b = document.getElementById('up-btn');
    if (!b) return;
    const p = projects.find((x) => x.uuid === active);
    b.textContent = '📁 ' + (p ? p.name : 'Tous les projets');
  }

  // ---------- Écran d'accueil ----------
  // Arbre des projets : "Espace - Léna / Euridis / Cours" → 3 niveaux
  function tree() {
    const root = { name: '', path: [], project: null, children: new Map() };
    for (const p of projects) {
      let node = root;
      for (const part of p.name.split(SEP).map((s) => s.trim()).filter(Boolean)) {
        if (!node.children.has(part)) {
          node.children.set(part, { name: part, path: [...node.path, part], project: null, children: new Map() });
        }
        node = node.children.get(part);
      }
      node.project = p;
    }
    // Le dossier des voyages à deux reste visible même quand ses pays sont cachés
    if (!paysVisibles() && !projects.some((p) => /^voyage \/ léna & alex\b/i.test(p.name.trim()))) {
      let node = root;
      for (const part of ['Voyage', 'Léna & Alex']) {
        if (!node.children.has(part)) node.children.set(part, { name: part, path: [...node.path, part], project: null, children: new Map() });
        node = node.children.get(part);
      }
      node.keep = true;
    }
    return root;
  }
  const countProjects = (n) => (n.project ? 1 : 0) + [...n.children.values()].reduce((s, c) => s + countProjects(c), 0);
  const hasActive = (n) => (n.project && n.project.uuid === active) || [...n.children.values()].some(hasActive);

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---------- Animations ----------
  function addStyle() {
    if (document.getElementById('up-style')) return;
    const css = `


      .up-af { border-left: 4px solid var(--up-c) !important; border-radius: 12px; background: linear-gradient(90deg, color-mix(in srgb, var(--up-c) 14%, transparent), transparent 60%) !important; transition: transform .2s cubic-bezier(.3,1.4,.5,1), box-shadow .2s; animation: upPop .4s cubic-bezier(.2,.9,.25,1.15) backwards; }
      .up-af:hover { transform: translateX(4px) scale(1.01); box-shadow: 0 8px 22px -14px var(--up-c); }
      .up-af-ic { position: absolute; left: 50%; top: 50%; transform: translate(-50%,-50%); width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; font-size: 19px; line-height: 1;
        background: color-mix(in srgb, var(--up-c) 25%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--up-c) 50%, transparent); transition: transform .25s cubic-bezier(.3,1.6,.5,1); pointer-events: none; }
      .up-af:hover .up-af-ic { transform: translate(-50%,-50%) rotate(-8deg) scale(1.12); }
      .up-af.up-af-grid { border-left: 0 !important; border-top: 4px solid var(--up-c) !important; border-radius: 16px; background: linear-gradient(180deg, transparent 55%, color-mix(in srgb, var(--up-c) 16%, transparent)) !important; }
      .up-af.up-af-grid:hover { transform: translateY(-4px) scale(1.015); }
      .up-af-grid .up-af-ic { width: 44px; height: 44px; font-size: 24px; border-radius: 13px; }
      .up-af-cover { width: 64px !important; height: 64px !important; font-size: 36px !important; border-radius: 18px !important; z-index: 3; }
      .up-af-hide { display: none !important; }
      .up-af-item { transition: transform .2s; border-radius: 12px; }
      .up-af-item:hover { transform: translateX(4px); }
      .up-task { position: relative; padding-left: 78px !important; border-left: 4px solid var(--up-c) !important; transition: transform .2s cubic-bezier(.3,1.4,.5,1), box-shadow .2s; animation: upPop .45s cubic-bezier(.2,.9,.25,1.15) backwards; }
      .up-task:hover { transform: translateY(-3px) scale(1.015); box-shadow: 0 10px 26px -12px var(--up-c); }
      .up-task-ic { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); width: 48px; height: 48px; border-radius: 14px; display: grid; place-items: center; font-size: 26px; line-height: 1;
        background: color-mix(in srgb, var(--up-c) 22%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--up-c) 45%, transparent); transition: transform .25s cubic-bezier(.3,1.6,.5,1); pointer-events: none; }
      .up-task:hover .up-task-ic { transform: translateY(-50%) rotate(-8deg) scale(1.12); }
      #up-home { animation: upFade .22s ease-out backwards; }
      #up-home.up-out { animation: upFadeOut .18s ease-in forwards; pointer-events: none; }
      @keyframes upFade { from { opacity: 0; } }
      @keyframes upFadeOut { to { opacity: 0; transform: scale(1.02); } }

      .up-view { animation: upIn .34s cubic-bezier(.2,.8,.2,1) backwards; }
      .up-view.from-right { --dx: 46px; --dy: 0px; }
      .up-view.from-left  { --dx: -46px; --dy: 0px; }
      @keyframes upIn { from { opacity: 0; transform: translate(var(--dx, 0px), var(--dy, 10px)); } }
      .up-view.up-leave { animation: upLeave .14s ease-in forwards; }
      @keyframes upLeave { to { opacity: 0; transform: translateX(var(--lx, 0px)); } }

      .up-tile {
        animation: upPop .45s cubic-bezier(.2,.9,.25,1.15) backwards;
        transition: transform .2s cubic-bezier(.2,.8,.2,1), box-shadow .2s, background .2s;
        will-change: transform;
      }
      @keyframes upPop { from { opacity: 0; transform: translateY(18px) scale(.94); } }
      .up-tile:hover { transform: translateY(-5px); box-shadow: 0 14px 30px -14px var(--c); background: #2a2a2a !important; }
      .up-tile:active { transform: translateY(-1px) scale(.96); transition-duration: .08s; }
      .up-tile .up-ic { transition: transform .3s cubic-bezier(.3,1.6,.5,1); }
      .up-tile:hover .up-ic { transform: scale(1.15) rotate(-6deg); }
      .up-tile.up-picked { animation: upPick .22s ease-out forwards; }
      @keyframes upPick { 40% { transform: scale(1.06); } 100% { transform: scale(1.1); opacity: 0; } }

      .up-small { transition: transform .15s, background .15s; }
      .up-small:hover { background: #2e2e2e !important; }
      .up-small:active { transform: scale(.9); }
      .up-crumb { transition: opacity .15s; }
      .up-crumb:hover { opacity: 1 !important; }

      #up-btn { animation: upBtn .45s cubic-bezier(.2,.9,.25,1.2) backwards; transition: transform .18s, box-shadow .18s; }
      #up-btn:hover { transform: translateY(-2px) scale(1.04); box-shadow: 0 6px 18px #0009; }
      #up-btn:active { transform: scale(.94); }
      @keyframes upBtn { from { opacity: 0; transform: translateY(24px); } }

      @media (prefers-reduced-motion: reduce) {
        #up-home, #up-home *, #up-btn { animation: none !important; transition: none !important; }
      }`;
    const st = document.createElement('style');
    st.id = 'up-style';
    st.textContent = css;
    document.head.appendChild(st);
  }

  function toast(msg, ms) {
    const t = el('div', {
      position: 'fixed', left: '50%', bottom: '30px', transform: 'translateX(-50%)', zIndex: 100000,
      background: '#333', color: '#fff', padding: '12px 16px', borderRadius: '12px',
      font: '14px system-ui', maxWidth: '90vw', boxShadow: '0 4px 16px #0008', whiteSpace: 'pre-line',
    }, msg);
    document.body.appendChild(t);
    setTimeout(() => t.remove(), ms || 6000);
  }

  function el(tag, style, text) {
    const e = document.createElement(tag);
    if (style) Object.assign(e.style, style);
    if (text != null) e.textContent = text;
    return e;
  }

  const cardStyle = {
    display: 'block', width: '100%', textAlign: 'left', padding: '16px',
    margin: '0 0 10px', borderRadius: '14px', border: '1px solid #444',
    background: '#232323', color: '#fff', font: '600 16px system-ui, sans-serif',
    cursor: 'pointer',
  };

  function card(title, st, isActive, sub, desc) {
    const c = el('button', {
      ...cardStyle, margin: 0, position: 'relative',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      gap: '12px', minHeight: '150px', textAlign: 'center',
      borderTop: `5px solid ${st.color}`,
      ...(isActive ? { borderColor: st.color, borderWidth: '2px', borderTopWidth: '5px' } : {}),
    });
    c.className = 'up-tile';
    c.style.setProperty('--c', st.color);
    const ic = el('div', {
      width: '56px', height: '56px', borderRadius: '16px',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: '30px', background: st.color + '33',
    }, st.icon === 'flag-jp' || st.icon.startsWith('flag:') ? null : st.icon);
    if (st.icon.startsWith('flag:')) {
      // image du drapeau (Windows n'affiche pas les drapeaux emoji), sinon emoji
      const code = st.icon.slice(5);
      const img = el('img', { width: '36px', height: '24px', objectFit: 'cover', borderRadius: '3px', boxShadow: '0 1px 3px #0006' });
      img.alt = emojiFlag(code);
      img.src = 'https://flagcdn.com/w80/' + code + '.png';
      img.onerror = () => { ic.textContent = emojiFlag(code); };
      ic.appendChild(img);
    }
    if (st.icon === 'flag-jp') {
      ic.innerHTML = '<svg viewBox="0 0 30 20" width="36" height="24" style="border-radius:3px;box-shadow:0 1px 3px #0006"><rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="6" fill="#bc002d"/></svg>';
    }
    ic.className = 'up-ic';
    if (st.color.startsWith('hsl')) ic.style.background = st.color.replace('hsl', 'hsla').replace(')', ', 0.2)');
    const txt = el('div', null);
    txt.appendChild(el('div', { lineHeight: 1.3 }, title));
    if (desc) txt.appendChild(el('div', {
      font: '12px/1.35 system-ui, sans-serif', opacity: 0.55, marginTop: '5px',
      display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden',
    }, desc));
    if (sub) txt.appendChild(el('div', { font: '13px system-ui', opacity: 0.6, marginTop: '4px' }, sub));
    c.append(ic, txt);
    if (isActive) c.appendChild(el('div', {
      position: 'absolute', top: '6px', right: '10px', fontSize: '18px', lineHeight: 1,
    }, '👀'));
    return c;
  }

  // dir : 1 = on entre dans un dossier, -1 = on remonte, 0 = ouverture
  async function openHome(path = [], dir = 0) {
    addStyle();
    let o = document.getElementById('up-home');
    if (o && o.classList.contains('up-out')) { o.remove(); o = null; }
    if (!o) {
      o = el('div', {
        position: 'fixed', inset: 0, zIndex: 99999, background: '#141414',
        color: '#fff', overflowY: 'auto', overflowX: 'hidden', padding: '24px 18px 40px',
        font: '15px system-ui, sans-serif',
      });
      o.id = 'up-home';
      document.body.appendChild(o);
    } else {
      const old = o.querySelector('.up-view');
      if (old) {
        old.style.setProperty('--lx', (dir > 0 ? -30 : dir < 0 ? 30 : 0) + 'px');
        old.classList.add('up-leave');
        await wait(130);
        old.remove();
      }
    }
    const view = el('div');
    view.className = 'up-view' + (dir > 0 ? ' from-right' : dir < 0 ? ' from-left' : '');
    const small = { ...cardStyle, width: 'auto', margin: 0, padding: '8px 12px' };
    const smallBtn = (txt) => { const b = el('button', small, txt); b.className = 'up-small'; return b; };

    // Trouver le niveau actuel (si un chemin n'existe plus, on remonte)
    let node = tree();
    for (const part of path) {
      if (!node.children.has(part)) break;
      node = node.children.get(part);
    }
    path = node.path;

    // En-tête : retour + fil d'Ariane cliquable + fermer
    const head = el('div', {
      display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap',
      maxWidth: '1100px', margin: '0 auto 18px',
    });
    if (path.length) {
      const back = smallBtn('←');
      back.onclick = () => openHome(path.slice(0, -1), -1);
      head.appendChild(back);
    }
    const crumbs = el('div', { flex: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' });
    const levels = [['Mes projets', []], ...path.map((p, i) => [p, path.slice(0, i + 1)])];
    levels.forEach(([label, target], i) => {
      const last = i === levels.length - 1;
      const c = el('span', {
        font: last ? '700 22px system-ui' : '500 16px system-ui',
        opacity: last ? 1 : 0.6, cursor: last ? 'default' : 'pointer',
      }, label);
      c.className = 'up-crumb';
      if (!last) c.onclick = () => openHome(target, -1);
      crumbs.appendChild(c);
      if (!last) crumbs.appendChild(el('span', { opacity: 0.4 }, '›'));
    });
    head.appendChild(crumbs);
    const close = smallBtn('✕');
    close.onclick = () => { newMode = false; closeHome(); };
    head.appendChild(close);
    view.appendChild(head);
    if (newMode) {
      view.appendChild(el('div', {
        maxWidth: '1100px', margin: '-6px auto 16px', padding: '10px 14px', borderRadius: '12px',
        background: '#d977571f', border: '1px solid #d9775766', font: '14px system-ui',
      }, '💬 Nouvelle discussion : choisis le projet où la ranger.'));
    }

    const grid = el('div', {
      display: 'grid', gap: '12px', maxWidth: '1100px', margin: '0 auto',
      gridTemplateColumns: 'repeat(auto-fill, minmax(min(150px, 42vw), 1fr))',
    });
    view.appendChild(grid);

    if (!projects.length) view.appendChild(el('div', { opacity: 0.7 }, 'Aucun projet trouvé (connecte-toi à claude.ai puis recharge la page).'));

    // Le projet "parent" lui-même (ses discussions à lui)
    const g = GENERAL[path.join(SEP)] || {};
    let lastCard = null;
    if (path.length && node.project && !g.hide) {
      const st = look(path.join(SEP));
      const c = card(g.label || 'Général', { ...st, icon: g.icon || '📌' }, node.project.uuid === active, g.sub || 'anciennes discussions');
      c.onclick = () => select(node.project, c);
      if (g.last) lastCard = c; else grid.appendChild(c);
    }

    // Les sous-niveaux (Autre / À trier à la fin)
    const kids = [...node.children.values()].sort((a, b) => rank(a.name) - rank(b.name) || orderIdx(path.join(SEP), a.name) - orderIdx(path.join(SEP), b.name) || a.name.localeCompare(b.name, 'fr'));
    for (const child of kids) {
      // Nombre de tuiles visibles dans le dossier (Général / Agent IA compris, sauf s'il est masqué)
      const hidden = (GENERAL[child.path.join(SEP)] || {}).hide;
      const n = child.children.size + (child.project && !hidden ? 1 : 0);
      const folder = child.children.size > 0 || !!child.keep;
      const desc = FOLDER_DESC[child.path.join(SEP)] || (child.project && (child.project.description || '').trim()) || '';
      const c = card(child.name, look(child.path.join(SEP)), hasActive(child), folder ? (child.keep && !n ? 'voyages cachés ›' : n + (n > 1 ? ' sous-projets' : ' sous-projet') + ' ›') : null, desc);
      c.onclick = () => (folder ? openHome(child.path, 1) : select(child.project, c));
      grid.appendChild(c);
    }

    if (lastCard) grid.appendChild(lastCard);

    // Dossier d'artéfacts de cet espace
    const folderId = ARTIFACT_FOLDERS[path.join(SEP)];
    if (folderId) {
      const art = card('Artéfacts', { icon: '🎨', color: '#ff70a6' }, false, null, 'Les documents, affiches et pages créés pour cet espace.');
      art.onclick = async () => { art.classList.add('up-picked'); await wait(170); closeHome(); location.href = '/artifacts?folder=' + folderId; };
      grid.appendChild(art);
    }

    // Tuile Archives (accueil) : toutes les discussions archivées, avec « Remettre » à leur place d'origine
    if (!path.length) {
      const ar = card('Archives', { icon: '🗄️', color: '#8d99ae' }, false, null, 'Toutes les anciennes discussions, avec « Remettre » à leur place d\'origine.');
      ar.onclick = async () => { ar.classList.add('up-picked'); await wait(170); openArchives(); };
      grid.appendChild(ar);
    }

    // Voyages cachés : interrupteur dans le dossier Voyage
    if (path.join(SEP) === 'Voyage' + SEP + 'Léna & Alex') {
      const on = paysVisibles();
      const t = card(on ? 'Cacher les pays' : 'Je pars en voyage', { icon: on ? '🙈' : '🧳', color: '#00b4d8' }, false, null,
        on ? 'Recache ' + PAYS_CACHES.join(', ') + '.' : 'Affiche ' + PAYS_CACHES.join(', ') + '.');
      t.onclick = async () => {
        localStorage.setItem(PAYS_KEY, on ? '0' : '1');
        await loadProjects();
        openHome(path, 1);
      };
      grid.appendChild(t);
    }

    // Ajouter un sous-projet ici
    if (path.length) {
      const add = card('Ajouter un sous-projet', { icon: '＋', color: '#666666' }, false, 'dans « ' + path[path.length - 1] + ' »');
      add.style.borderStyle = 'dashed';
      add.onclick = () => {
        const prefix = path.join(SEP) + SEP;
        if (navigator.clipboard) navigator.clipboard.writeText(prefix).catch(() => {});
        sessionStorage.setItem('unProjet.toast', 'Nom copié : « ' + prefix + ' ». Clique sur « Nouveau projet », colle ce nom et ajoute la fin (ex. Santé).');
        closeHome();
        location.href = '/projects';
      };
      grid.appendChild(add);
    } else {
      const all = el('button', {
        ...cardStyle, background: 'transparent', borderStyle: 'dashed',
        display: 'block', maxWidth: '1100px', margin: '20px auto 0', textAlign: 'center',
      }, 'Tout afficher (comme avant)');
      all.onclick = () => select(null);
      all.className = 'up-small';
      if (newMode) {
        const free = el('button', {
          ...cardStyle, background: 'transparent', borderStyle: 'dashed',
          display: 'block', maxWidth: '1100px', margin: '20px auto 0', textAlign: 'center',
        }, '💬 Discussion libre (sans projet)');
        free.className = 'up-small';
        free.onclick = () => { newMode = false; closeHome(); };
        view.appendChild(free);
        all.style.marginTop = '10px';
      }
      view.appendChild(all);
    }
    // Apparition en cascade des tuiles
    [...grid.children].forEach((t, i) => { t.style.animationDelay = (60 + i * 40) + 'ms'; });
    o.appendChild(view);
    o.scrollTop = 0;
  }

  function closeHome() {
    const o = document.getElementById('up-home');
    if (!o || o.classList.contains('up-out')) return;
    o.classList.add('up-out');
    setTimeout(() => o.remove(), 190);
  }

  async function select(p, tile) {
    newMode = false;
    active = p ? p.uuid : 'ALL';
    localStorage.setItem(KEY, active);
    if (tile) { tile.classList.add('up-picked'); await wait(170); }
    closeHome();
    try { await loadAllowed(); } catch (e) { console.warn('[UnProjet]', e); }
    apply();
    sessionStorage.setItem('unProjet.skip', '1');
    location.href = p ? '/project/' + p.uuid : '/new';
  }

  // ---------- Démarrage ----------
  async function init() {
    try {
      await loadProjects();
      if (active && active !== 'ALL' && !projects.some((p) => p.uuid === active)) {
        active = null;
        localStorage.removeItem(KEY);
      }
      await loadAllowed();
    } catch (e) {
      console.warn('[UnProjet]', e);
    }
    addStyle();
    addButton();
    apply();
    const msg = sessionStorage.getItem('unProjet.toast');
    if (msg) { sessionStorage.removeItem('unProjet.toast'); toast(msg); }
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });

    // Navigation interne du site (sans rechargement)
    let url = location.href;
    let path = location.pathname;
    setInterval(() => {
      if (location.href !== url) {
        url = location.href;
        loadAllowed().then(apply).catch(() => {});
        // Nouvelle discussion lancée depuis le site (bouton Créer, Ctrl+Maj+O…) : on demande où la ranger
        if (location.pathname === '/new' && path !== '/new' && !document.getElementById('up-home')) {
          newMode = true;
          openHome();
        }
        path = location.pathname;
      }
    }, 400);

    // Écran d'accueil à chaque ouverture de claude.ai (sauf juste après un choix de projet)
    const justPicked = sessionStorage.getItem('unProjet.skip');
    sessionStorage.removeItem('unProjet.skip');
    const onHomePage = location.pathname === '/' || location.pathname === '/new';
    // Lien direct vers un espace depuis Notre QG : claude.ai/new#espace=Espace%20-%20Alex
    const m = location.hash.match(/[#&]espace=([^&]+)/);
    if (!m && /[#&]qui=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
    if (m) {
      const want = decodeURIComponent(m[1]).split(SEP);
      history.replaceState(null, '', location.pathname + location.search);
      newMode = onHomePage;
      openHome(want);
    } else if (!active || (onHomePage && !justPicked)) {
      newMode = onHomePage; // la page d'accueil de claude.ai = une nouvelle discussion
      openHome();
    }
  }

  // ---------- Décor : couleur par espace, pastilles, accueil vivant, détails de lecture ----------
  // Désactivable : menu Tampermonkey « Décor Claude », ou localStorage up.deco = '0'.
  const DECO_ON = localStorage.getItem('up.deco') !== '0';

  // Motifs « aesthetic » dessinés en SVG, dans la couleur du projet
  const PATS = [
    (c) => ['<path fill="C" d="M20 6c1 9 5 13 14 14-9 1-13 5-14 14-1-9-5-13-14-14 9-1 13-5 14-14z"/><path fill="C" d="M58 46c.7 6 3.4 8.7 9.4 9.4-6 .7-8.7 3.4-9.4 9.4-.7-6-3.4-8.7-9.4-9.4 6-.7 8.7-3.4 9.4-9.4z"/><circle cx="62" cy="16" r="2" fill="C"/><circle cx="12" cy="60" r="2" fill="C"/>', 80, 80],
    (c) => ['<path d="M0 10q6-8 12 0t12 0 12 0 12 0" fill="none" stroke="C" stroke-width="2" stroke-linecap="round"/>', 48, 20],
    (c) => ['<g fill="C"><ellipse cx="36" cy="26" rx="4.5" ry="9"/><ellipse cx="36" cy="26" rx="4.5" ry="9" transform="rotate(60 36 36)"/><ellipse cx="36" cy="26" rx="4.5" ry="9" transform="rotate(120 36 36)"/><ellipse cx="36" cy="26" rx="4.5" ry="9" transform="rotate(180 36 36)"/><ellipse cx="36" cy="26" rx="4.5" ry="9" transform="rotate(240 36 36)"/><ellipse cx="36" cy="26" rx="4.5" ry="9" transform="rotate(300 36 36)"/></g><circle cx="36" cy="36" r="4" fill="none" stroke="C" stroke-width="2"/>', 72, 72],
    (c) => ['<g fill="none" stroke="C" stroke-width="2"><path d="M0 20a20 20 0 0 1 40 0"/><path d="M6 20a14 14 0 0 1 28 0"/><path d="M12 20a8 8 0 0 1 16 0"/></g>', 40, 20],
    (c) => ['<path fill="C" d="M30 20c18-12 40-6 44 12s-10 34-30 34S10 40 30 20z"/><path fill="C" d="M96 84c16-6 32 4 30 22s-20 26-34 18-12-34 4-40z"/>', 140, 140],
    (c) => ['<path fill="C" d="M30 12a16 16 0 1 0 14 24 13 13 0 1 1-14-24z"/><path fill="C" d="M68 52c.7 6 3.4 8.7 9.4 9.4-6 .7-8.7 3.4-9.4 9.4-.7-6-3.4-8.7-9.4-9.4 6-.7 8.7-3.4 9.4-9.4z"/><circle cx="70" cy="18" r="2" fill="C"/><circle cx="18" cy="70" r="1.6" fill="C"/>', 90, 90],
    (c) => ['<g fill="none" stroke="C" stroke-width="2.5" stroke-linecap="round"><path d="M10 20q6-8 12 0t12 0 12 0"/><circle cx="76" cy="24" r="4.5"/><path d="M20 76h12M26 70v12"/><path d="M62 52l7 12H55z"/></g><circle cx="78" cy="78" r="2.5" fill="C"/>', 100, 100],
  ];
  const patUrl = (i, color) => {
    const [body, w, h] = PATS[i](color);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '">' + body.replace(/"C"/g, '"' + color + '"') + '</svg>';
    return { img: 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")', size: w + 'px ' + h + 'px' };
  };
  const SB_ON = localStorage.getItem('up.sb') !== '0';
  const ACCENTS = {
    'Espace - Alex': ['#2786b8', '#4fb3d9'],
    'Espace - Léna': ['#8b5cf6', '#c084fc'],
    'Voyage': ['#00b4d8', '#48cae4'],
    'Agent IA Vinted - Léna & Alex': ['#2a9d8f', '#52b788'],
    'Applications - Léna & Alex': ['#5b6ee1', '#8b5cf6'],
  };
  // Thèmes au choix (pastilles en bas de l'accueil). « Auto » = couleur de l'espace actif.
  const THEMES = {
    auto:   { e: '✨', n: 'Auto (couleur de l\'espace)' },
    ocean:  { e: '🌊', n: 'Océan',   ac: ['#0ea5e9', '#38bdf8'] },
    foret:  { e: '🌿', n: 'Forêt',   ac: ['#16a34a', '#86efac'] },
    sunset: { e: '🌅', n: 'Coucher de soleil', ac: ['#f97316', '#ec4899'] },
    nuit:   { e: '🌙', n: 'Nuit',    ac: ['#6366f1', '#a855f7'] },
    sakura: { e: '🌸', n: 'Sakura',  ac: ['#ec4899', '#f9a8d4'] },
    noel:   { e: '🎄', n: 'Noël',    ac: ['#dc2626', '#16a34a'], neige: true },
    sobre:  { e: '⚪', n: 'Sobre',   ac: ['#9ca3af', '#d1d5db'] },
  };
  const themeNow = () => 'auto';   // thèmes au choix retirés : la couleur vient toujours du projet
  const MOTS = [
    'Une chose après l\'autre, et tout avance.', 'Aujourd\'hui est un bon jour pour bien ranger.',
    'Petit pas par petit pas, on y arrive.', 'Ensemble, c\'est plus simple.', 'Un peu d\'ordre, beaucoup de calme.',
    'Ce qui est écrit est déjà à moitié fait.', 'Prenez le temps, ça vaut le coup.',
  ];
  const motDuJour = () => MOTS[Math.floor(Date.now() / 86400000) % MOTS.length];
  const saison = () => { const m = new Date().getMonth(); return m === 11 || m === 0; };
  let convProj = new Map();            // discussion → projet
  let convAt = 0;

  function addDecoStyle() {
    if (document.getElementById('up-deco')) return;
    const st = document.createElement('style');
    st.id = 'up-deco';
    st.textContent = `
      html[data-up-ac] body::before { content:''; position:fixed; top:0; left:0; right:0; height:3px; z-index:99999; pointer-events:none;
        background:linear-gradient(90deg,var(--up-ac),var(--up-ac2)); }
      nav[data-up-sb] { box-shadow:inset -3px 0 0 var(--up-sb); }
      nav[data-up-sb]::before { content:''; position:absolute; inset:0; z-index:40; pointer-events:none; opacity:.42;
        background:linear-gradient(180deg, var(--up-sb) 0%, color-mix(in srgb,var(--up-sb) 78%,#000) 100%); }
      nav[data-up-sb]::after { content:''; position:absolute; inset:0; z-index:41; pointer-events:none; opacity:.1;
        background-image:var(--up-pi); background-size:var(--up-ps);
        -webkit-mask-image:linear-gradient(90deg, #000, transparent 70%); mask-image:linear-gradient(90deg, #000, transparent 70%); }
      html[data-up-bg] body::after { content:''; position:fixed; inset:0; z-index:30; pointer-events:none;
        background:radial-gradient(ellipse 90% 50% at 50% 0%, color-mix(in srgb,var(--up-sb) 30%,transparent), transparent 72%),
                   color-mix(in srgb,var(--up-sb) 9%,transparent); }
      #up-themes { display:flex; flex-wrap:wrap; justify-content:center; gap:8px; margin:8px 0 28px; position:relative; z-index:1; }
      #up-themes button { all:unset; cursor:pointer; width:42px; height:42px; border-radius:50%; display:grid; place-items:center;
        font-size:20px; background:#ffffff14; border:2px solid transparent; }
      #up-themes button.on { border-color:var(--up-ac,#fff); background:#ffffff26; }
      html[data-up-ac] ::selection { background:color-mix(in srgb,var(--up-ac) 35%,transparent); }
      html[data-up-ac] textarea, html[data-up-ac] [contenteditable="true"] { caret-color:var(--up-ac); }
      html[data-up-ac] button[aria-label^="Envoyer"] { background:var(--up-ac) !important; }
      html[data-up-ac] fieldset:has([data-testid="chat-input"]) { border-radius:22px; box-shadow:0 0 0 1px color-mix(in srgb,var(--up-ac) 35%,transparent), 0 8px 26px -12px var(--up-ac); }
      .font-claude-response { line-height:1.7; text-rendering:optimizeLegibility; -webkit-font-smoothing:antialiased; }
      #up-home::after { content:''; position:absolute; inset:0; pointer-events:none; opacity:.10;
        background:radial-gradient(ellipse at 50% 0%, var(--up-ac,#9b5de5), transparent 65%); }
      #up-home button { transition:transform .18s ease, box-shadow .18s ease; animation:up-in .38s ease backwards; }
      #up-home button:hover { transform:translateY(-3px); }
      #up-home button:nth-child(2){animation-delay:.04s} #up-home button:nth-child(3){animation-delay:.08s}
      #up-home button:nth-child(4){animation-delay:.12s} #up-home button:nth-child(5){animation-delay:.16s}
      #up-home button:nth-child(6){animation-delay:.2s} #up-home button:nth-child(n+7){animation-delay:.24s}
      @keyframes up-in { from { opacity:0; transform:translateY(10px) scale(.97); } to { opacity:1; transform:none; } }
      #up-motd { position:relative; margin:26px 0 8px; text-align:center; pointer-events:none; z-index:1;
        font:italic 15px/1.4 system-ui,sans-serif; color:#fff; opacity:.6; padding:0 16px; }
      #up-snow { position:absolute; inset:0; overflow:hidden; pointer-events:none; z-index:0; }
      #up-snow i { position:absolute; top:-12px; color:#fff; opacity:.75; font-style:normal; animation:up-fall linear infinite; }
      @keyframes up-fall { to { transform:translateY(105vh) translateX(30px); } }
      @media (prefers-reduced-motion: reduce) { #up-snow, #up-home button { animation:none !important; } }`;
    document.head.appendChild(st);
  }

  async function loadConvProj() {
    if (Date.now() - convAt < 60000 || !orgId) return;
    convAt = Date.now();
    try {
      const l = list(await api(`/organizations/${orgId}/chat_conversations`));
      const m = new Map();
      l.forEach((c) => { const pu = c.project_uuid || (c.project && c.project.uuid); if (pu) m.set(c.uuid, pu); });
      convProj = m;
      embellir();
    } catch (e) { /* pas grave : le décor est facultatif */ }
  }

  function embellir() {
    if (!DECO_ON || !document.body) return;
    addDecoStyle();
    const ap = projects.find((x) => x.uuid === active);
    const root = ap ? ap.name.split(SEP)[0].trim() : '';
    const tk = themeNow();
    const ac = tk !== 'auto' ? THEMES[tk].ac : ACCENTS[root];
    const h = document.documentElement;
    if (ac) { h.dataset.upAc = '1'; h.style.setProperty('--up-ac', ac[0]); h.style.setProperty('--up-ac2', ac[1]); }
    else { delete h.dataset.upAc; }
    if (tk !== 'auto') h.dataset.upTint = '1'; else delete h.dataset.upTint;
    // Fond de la barre latérale : couleur du projet actif (ou du thème choisi)
    const sbc = SB_ON ? (tk !== 'auto' ? THEMES[tk].ac[0] : (ap ? look(ap.name).color : '')) : '';
    const sb = [...document.querySelectorAll('nav')].find((n) => n.querySelector('a[href="/projects"], a[href="/recents"], a[href*="/chat/"]'));
    document.querySelectorAll('nav[data-up-sb]').forEach((n) => { if (n !== sb || !sbc) { delete n.dataset.upSb; n.style.removeProperty('--up-sb'); } });
    if (sbc) {
      h.dataset.upBg = '1';
      h.style.setProperty('--up-sb', sbc);
      let ph = 0;
      for (const ch of ap ? ap.name : '') ph = (ph * 31 + ch.charCodeAt(0)) >>> 0;
      const pt = patUrl(ph % PATS.length, sbc);
      h.style.setProperty('--up-pi', pt.img);
      h.style.setProperty('--up-ps', pt.size);
    } else { delete h.dataset.upBg; h.style.removeProperty('--up-pi'); }
    if (sb && sbc) {
      sb.dataset.upSb = '1';
      sb.style.setProperty('--up-sb', sbc);
      if (getComputedStyle(sb).position === 'static') sb.style.position = 'relative';
    }
    // Pastilles : symbole et liseré du projet sur chaque discussion et projet des listes de claude.ai
    const byId = new Map(projects.map((p) => [p.uuid, p]));
    const tag = (a, p) => {
      if (!p || a.closest('#up-home')) return;
      const lk = look(p.name);
      const emo = lk.icon && !lk.icon.startsWith('flag') ? lk.icon : '';
      if (emo && a.dataset.upI !== emo) a.dataset.upI = emo;
      a.dataset.upDc = '1';
      a.style.setProperty('--up-dc', lk.color);
    };
    document.querySelectorAll('a[href*="/chat/"]').forEach((a) => {
      const id = idFrom(a.getAttribute('href'), 'chat');
      tag(a, byId.get(convProj.get(id)));
    });
    document.querySelectorAll('a[href*="/project/"]').forEach((a) => tag(a, byId.get(idFrom(a.getAttribute('href'), 'project'))));
    loadConvProj();
    // Accueil : mot du jour et neige de saison
    const home = document.getElementById('up-home');
    const motd0 = document.getElementById('up-motd');
    if (home && !motd0) {
      const m = document.createElement('div');
      m.id = 'up-motd';
      m.textContent = motDuJour();
      home.appendChild(m);
      if (saison() || THEMES[tk].neige) {
        const sn = document.createElement('div');
        sn.id = 'up-snow';
        for (let i = 0; i < 22; i++) {
          const f = document.createElement('i');
          f.textContent = i % 3 ? '❄' : '•';
          f.style.left = (i * 4.6 + Math.random() * 3) + '%';
          f.style.fontSize = (9 + Math.random() * 12) + 'px';
          f.style.animationDuration = (9 + Math.random() * 10) + 's';
          f.style.animationDelay = (-Math.random() * 14) + 's';
          sn.appendChild(f);
        }
        home.prepend(sn);
      }
    }
    // (plus de pastilles de thème)
  }
  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('Fond de barre latérale : ' + (SB_ON ? 'désactiver' : 'activer'), () => { localStorage.setItem('up.sb', SB_ON ? '0' : '1'); location.reload(); });
    GM_registerMenuCommand('Décor Claude : ' + (DECO_ON ? 'désactiver' : 'activer'), () => { localStorage.setItem('up.deco', DECO_ON ? '0' : '1'); location.reload(); });
  }

  // ---------- Consignes de projet : ajoutées seulement là où il n'y en a pas encore ----------
  // Menu Tampermonkey « Consignes des projets : compléter ». Ne remplace jamais une consigne existante.
  const CONSIGNES = {
    'Voyage / Léna & Alex / Vietnam': {
      desc: 'Vietnam en octobre 2027, à trois : budget, vols, itinéraire et réservations.',
      txt: 'Nous préparons un voyage au Vietnam en octobre 2027, à trois personnes. Réponds en français. Donne toujours les prix en euros, deux fois : par personne et pour le groupe de trois. Budget visé : 2000 €. Propose des plans jour par jour réalistes (trajets compris), signale ce qui peut avoir changé (visa, prix, météo de saison) et propose d\'abord l\'essentiel avant le détail.',
    },
    'Espace - Alex / Euridis': {
      txt: 'Ce projet concerne le Bachelor BDHT d\'Alex à Euridis Business School (Business Developer en Hautes Technologies, parcours Tech). Aide pour les cours, devoirs, fiches de révision et oraux. Réponds en français, de façon claire et structurée, avec des exemples concrets.',
    },
    'Espace - Léna / Euridis': {
      txt: 'Ce projet concerne le Master IAHT de Léna à Euridis (cours, TP, oraux, travaux de groupe). Réponds en français, de façon claire et structurée. Pour réviser, propose des fiches courtes et des questions d\'entraînement.',
    },
    'Espace - Léna / Inetum': {
      txt: 'Ce projet concerne l\'alternance de Léna chez Inetum. Aide pour les missions, mails, comptes rendus et préparation de réunions. Ton professionnel et concis, en français.',
    },
    'Espace - Alex / Projets / Pro / Clients': {
      txt: 'Ce projet concerne les clients d\'Alex et sa micro-entreprise ZANTE (sites web, communication Instagram). Réponds en français, de façon professionnelle et concrète, avec des livrables prêts à utiliser (textes, plans de contenu, code).',
    },
    'Applications - Léna & Alex / Notre QG': {
      txt: 'Notre QG est l\'appli web commune d\'Alex et Léna (to-do partagée, courses, ménage, budget, collection Pokémon). Réponds en français. Quand on parle de modifier l\'appli, propose des changements simples et compatibles avec ce qui existe déjà.',
    },
  };
  async function appliquerConsignes() {
    const res = [];
    for (const [name, c] of Object.entries(CONSIGNES)) {
      const pr = projects.find((x) => x.name.trim() === name);
      if (!pr) { res.push('— ' + name + ' : introuvable'); continue; }
      try {
        const cur = await api(`/organizations/${orgId}/projects/${pr.uuid}`);
        const dejaTxt = cur.prompt_template && cur.prompt_template.trim();
        const body = { name: cur.name, description: c.desc || cur.description || '', prompt_template: dejaTxt ? cur.prompt_template : c.txt };
        if (dejaTxt && !c.desc) { res.push('= ' + name + ' : consigne déjà là'); continue; }
        const r = await fetch(`/api/organizations/${orgId}/projects/${pr.uuid}`, {
          method: 'PUT', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
        });
        res.push((r.ok ? '✓ ' : '✗ ' + r.status + ' ') + name + (dejaTxt ? ' (description)' : ''));
      } catch (e) { res.push('✗ ' + name + ' : ' + e.message); }
    }
    toast('Consignes des projets\n' + res.join('\n'), 20000);
    await loadProjects().catch(() => {});
  }
  if (typeof GM_registerMenuCommand === 'function') GM_registerMenuCommand('Consignes des projets : compléter', appliquerConsignes);

  // ---------- Archives : vieilles discussions rangées dans « <projet> / Archives » ----------
  const aj = async (method, path, body) => {
    const r = await fetch('/api' + path, { method, credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const t = await r.text();
    if (!r.ok) throw new Error(r.status + ' ' + t.slice(0, 120));
    try { return JSON.parse(t); } catch (e) { return {}; }
  };
  async function toutesDiscussions() {
    await loadOrg();
    let l;
    try { l = list(await api(`/organizations/${orgId}/chat_conversations?limit=1000`)); }
    catch (e) { l = list(await api(`/organizations/${orgId}/chat_conversations`)); }
    return l;
  }
  const projUuid = (c) => c.project_uuid || (c.project && c.project.uuid) || '';
  // L'origine de chaque discussion archivée est notée dans la description du projet « Archives » : ORIG:{"o":[noms],"c":{id8:index}}
  const lireOrig = (p) => { try { const m = String(p.description || '').match(/ORIG:(\{[\s\S]*\})\s*$/); const o = m ? JSON.parse(m[1]) : null; return o && o.o && o.c ? o : { o: [], c: {} }; } catch (e) { return { o: [], c: {} }; } };
  const origTexte = (orig) => 'Anciennes discussions rangées automatiquement. Ne pas modifier la ligne ci-dessous.\nORIG:' + JSON.stringify(orig);
  async function archiverVieilles(auto) {
    await loadOrg();
    const allP = list(await api(`/organizations/${orgId}/projects`)).filter((p) => !p.archived_at);
    const byId = new Map(allP.map((p) => [p.uuid, p]));
    const days = 30;  // automatique : 30 jours, tous les projets, sans question
    const cut = Date.now() - days * 86400000;
    const chats = await toutesDiscussions();
    let arch = allP.find((p) => p.name.trim() === ARCH_NOM);
    const todo = [];  // { c, origine }
    for (const c of chats) {
      const pr = byId.get(projUuid(c));
      if (!pr) continue;
      const nom = pr.name.trim();
      if (nom === ARCH_NOM) continue;
      if (/\/\s*Archives$/i.test(nom)) { todo.push({ c, origine: nom.replace(/\s*\/\s*Archives$/i, '') }); continue; }  // reprise des anciens sous-projets
      if (c.is_starred || KEEP.some((k) => (c.name || '').toLowerCase().includes(k.toLowerCase()))) continue;
      if (new Date(c.updated_at || c.created_at).getTime() > cut) continue;
      todo.push({ c, origine: nom });
    }
    if (!todo.length) { if (auto) return; toast('Archives : rien à archiver (' + chats.length + ' discussions lues, aucune plus vieille que ' + days + ' jours).', 8000); return; }
    toast('Archivage en cours…', 60000);
    const res = []; let ok = 0, ko = 0, erreur = '';
    try {
      if (!arch) {
        arch = await aj('POST', `/organizations/${orgId}/projects`, { name: ARCH_NOM, description: origTexte({ o: [], c: {} }), is_private: true });
        res.push('+ créé : ' + ARCH_NOM);
      }
      const orig = lireOrig(arch);
      for (const t of todo) {
        let i = orig.o.indexOf(t.origine);
        if (i < 0) { orig.o.push(t.origine); i = orig.o.length - 1; }
        orig.c[t.c.uuid.slice(0, 8)] = i;
      }
      // on note les origines AVANT de déplacer : si ça échoue, rien n'est déplacé
      await aj('PUT', `/organizations/${orgId}/projects/${arch.uuid}`, { name: ARCH_NOM, description: origTexte(orig), is_starred: false });
    } catch (e) { toast('Archives : impossible de préparer le projet « Archives » (' + e.message + '). Rien n\'a été déplacé.', 15000); return; }
    for (const t of todo) {
      try { await aj('PUT', `/organizations/${orgId}/chat_conversations/${t.c.uuid}`, { project_uuid: arch.uuid }); ok++; }
      catch (e) { ko++; erreur = erreur || e.message; }
    }
    toast('Archives\n' + res.join('\n') + (res.length ? '\n' : '') + '✓ ' + ok + ' déplacée(s)' + (ko ? '  ✗ ' + ko + ' (' + erreur + ')' : '') + '\nVérifie que le projet Archives n\'est pas épinglé.', 30000);
    await loadProjects().catch(() => {});
  }

  // Contrôle (lecture seule) : compte, origines, doublons, anciens sous-projets vides
  async function verifierArchives() {
    await loadOrg();
    const allP = list(await api(`/organizations/${orgId}/projects`)).filter((p) => !p.archived_at);
    const chats = await toutesDiscussions();
    const uniques = allP.filter((p) => p.name.trim() === ARCH_NOM);
    const anciens = allP.filter((p) => p.name.trim() !== ARCH_NOM && /\/\s*Archives$/i.test(p.name.trim()));
    const nb = (p) => chats.filter((c) => projUuid(c) === p.uuid).length;
    const L = [];
    L.push(uniques.length === 1 ? '✓ 1 seul projet « Archives »' : '✗ ' + uniques.length + ' projets « Archives » (doublon !)');
    for (const u of uniques) {
      const o = lireOrig(u), ids = chats.filter((c) => projUuid(c) === u.uuid);
      const inconnu = ids.filter((c) => { const i = o.c[c.uuid.slice(0, 8)]; return i == null || !o.o[i]; }).length;
      L.push((uniques.length > 1 ? '[' + u.uuid.slice(0, 4) + '] ' : '') + ids.length + ' discussions archivées' + (inconnu ? ' — ✗ ' + inconnu + ' sans origine connue' : ' — ✓ toutes avec origine'));
      L.push(u.is_starred ? '✗ épinglé : à désépingler' : '✓ non épinglé');
    }
    const pleins = anciens.filter((p) => nb(p) > 0);
    L.push('Anciens « … / Archives » : ' + anciens.length + (pleins.length ? ' — ✗ ' + pleins.length + ' pas vides (' + pleins.map((p) => nb(p)).join('+') + ' disc.)' : ' — ✓ tous vides, supprimables'));
    const vieilles = chats.filter((c) => { const pr = allP.find((p) => p.uuid === projUuid(c)); return pr && !estArch(pr) && !c.is_starred && !KEEP.some((k) => (c.name || '').toLowerCase().includes(k.toLowerCase())) && new Date(c.updated_at || c.created_at).getTime() < Date.now() - 30 * 86400000; }).length;
    L.push(vieilles ? '✗ ' + vieilles + ' discussions de plus de 30 jours pas encore rangées' : '✓ aucune vieille discussion hors archives');
    L.push(chats.length + ' discussions lues au total.');
    toast('Contrôle Archives\n' + L.join('\n'), 40000);
  }

  // Supprime les anciens « … / Archives » VIDES (jamais le projet « Archives », jamais un projet qui contient une discussion)
  async function supprimerAnciensArchives() {
    await loadOrg();
    const allP = list(await api(`/organizations/${orgId}/projects`)).filter((p) => !p.archived_at);
    const chats = await toutesDiscussions();
    const vides = allP.filter((p) => p.name.trim() !== ARCH_NOM && /\/\s*Archives$/i.test(p.name.trim()) && !chats.some((c) => projUuid(c) === p.uuid));
    const pleins = allP.filter((p) => p.name.trim() !== ARCH_NOM && /\/\s*Archives$/i.test(p.name.trim())).length - vides.length;
    if (!vides.length) { toast('Aucun ancien projet « … / Archives » vide à supprimer.' + (pleins ? ' (' + pleins + ' contiennent encore des discussions : lance d\'abord le rangement.)' : ''), 8000); return; }
    if (!confirm('Supprimer définitivement ' + vides.length + ' anciens projets « … / Archives » VIDES ?\n\n' + vides.slice(0, 20).map((p) => '• ' + p.name.trim()).join('\n') + '\n\nLe projet « Archives » et ses discussions ne sont pas touchés. Action irréversible.')) return;
    toast('Suppression en cours…', 60000);
    let ok = 0, ko = 0, erreur = '';
    for (const p of vides) {
      try { await aj('DELETE', `/organizations/${orgId}/projects/${p.uuid}`); ok++; }
      catch (e) { ko++; erreur = erreur || e.message; }
    }
    toast('Anciens Archives : ✓ ' + ok + ' supprimé(s)' + (ko ? '  ✗ ' + ko + ' (' + erreur + ')' : ''), 20000);
    await loadProjects().catch(() => {});
  }

  // ---------- Renommer les discussions : liste à copier, puis noms à coller ----------
  function fenetre(titre, texte, bouton, action, lecture) {
    const old = document.getElementById('up-modal'); if (old) old.remove();
    const m = document.createElement('div');
    m.id = 'up-modal';
    m.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#000b;display:grid;place-items:center;padding:12px;';
    const b = document.createElement('div');
    b.style.cssText = 'background:#262624;color:#eee;border-radius:14px;padding:14px;width:min(640px,100%);max-height:90vh;display:flex;flex-direction:column;gap:10px;font:14px system-ui,sans-serif;';
    const h = document.createElement('div'); h.textContent = titre; h.style.cssText = 'font-weight:600;font-size:16px';
    const ta = document.createElement('textarea'); ta.value = texte || ''; ta.readOnly = !!lecture;
    ta.style.cssText = 'width:100%;height:50vh;background:#1b1b19;color:#eee;border:1px solid #444;border-radius:8px;padding:8px;font:12px monospace;';
    const r = document.createElement('div'); r.style.cssText = 'display:flex;gap:8px;justify-content:flex-end';
    const mk = (t, f) => { const x = document.createElement('button'); x.textContent = t; x.onclick = f; x.style.cssText = 'padding:9px 14px;border-radius:9px;border:0;background:#444;color:#fff;font-size:14px'; return x; };
    const go = mk(bouton, async () => { try { await action(ta.value, ta); } catch (e) { toast('Erreur : ' + e.message, 8000); } });
    go.style.background = '#2786b8';
    r.append(mk('Fermer', () => m.remove()), go);
    b.append(h, ta, r); m.append(b); document.body.appendChild(m);
    if (lecture) { ta.focus(); ta.select(); }
  }
  async function listePourRenommer() {
    await loadOrg();
    const allP = list(await api(`/organizations/${orgId}/projects`));
    const byId = new Map(allP.map((p) => [p.uuid, p.name.trim()]));
    const chats = await toutesDiscussions();
    const txt = chats.map((c) => [c.uuid, byId.get(projUuid(c)) || '(sans projet)', (c.updated_at || '').slice(0, 10), (c.name || '(sans titre)').replace(/\|/g, '/')].join(' | ')).join('\n');
    fenetre(chats.length + ' discussions — copie tout et colle-le dans la discussion « Organisation Claude »', txt, 'Copier', async (v) => { await navigator.clipboard.writeText(v); toast('Copié', 2500); }, true);
  }
  function appliquerNoms() {
    fenetre('Colle ici la liste de renommages envoyée par Claude (format JSON)', '', 'Renommer', async (v, ta) => {
      let arr; try { arr = JSON.parse(v); } catch (e) { toast('Ce n\'est pas du JSON valide.', 6000); return; }
      if (!Array.isArray(arr) || !arr.length) { toast('Liste vide.', 4000); return; }
      if (!confirm('Renommer ' + arr.length + ' discussion(s) ?')) return;
      await loadOrg();
      let ok = 0, ko = 0, erreur = '';
      for (const x of arr) {
        try { await aj('PUT', `/organizations/${orgId}/chat_conversations/${x.id}`, { name: x.name }); ok++; }
        catch (e) { ko++; erreur = erreur || e.message; }
      }
      toast('Renommées : ' + ok + (ko ? '   Échecs : ' + ko + ' (' + erreur + ')' : ''), 15000);
    });
  }
  // ---------- Archives : liste de toutes les discussions archivées + « Remettre » ----------
  async function openArchives() {
    addStyle();
    const o = document.getElementById('up-home');
    if (!o) return;
    const old = o.querySelector('.up-view'); if (old) old.remove();
    const view = el('div'); view.className = 'up-view';
    const small = { ...cardStyle, width: 'auto', margin: 0, padding: '8px 12px' };
    const head = el('div', { display: 'flex', alignItems: 'center', gap: '10px', maxWidth: '1100px', margin: '0 auto 14px' });
    const back = el('button', small, '←'); back.className = 'up-small'; back.onclick = () => openHome([], -1);
    const ttl = el('div', { flex: 1, font: '700 22px system-ui' }, '🗄️ Archives');
    const cl = el('button', small, '✕'); cl.className = 'up-small'; cl.onclick = () => { newMode = false; closeHome(); };
    head.append(back, ttl, cl);
    const box = el('div', { maxWidth: '1100px', margin: '0 auto' });
    const info = el('div', { opacity: 0.7, margin: '8px 0' }, 'Chargement…');
    box.appendChild(info);
    view.append(head, box);
    o.appendChild(view);
    o.scrollTop = 0;
    try {
      await loadOrg();
      const allP = list(await api(`/organizations/${orgId}/projects`)).filter((p) => !p.archived_at);
      const byName = new Map(allP.map((p) => [p.name.trim(), p]));
      const archs = new Map(allP.filter(estArch).map((p) => [p.uuid, p]));
      const chats = (await toutesDiscussions()).filter((c) => archs.has(projUuid(c)))
        .sort((a, b) => String(b.created_at || b.updated_at).localeCompare(String(a.created_at || a.updated_at)));
      if (!chats.length) { info.textContent = 'Aucune discussion archivée pour le moment.'; return; }
      info.textContent = chats.length + ' discussion' + (chats.length > 1 ? 's' : '') + ' archivée' + (chats.length > 1 ? 's' : '') + '.';
      const q = el('input', { width: '100%', boxSizing: 'border-box', padding: '10px 12px', margin: '6px 0 14px', borderRadius: '10px', border: '1px solid #444', background: '#1b1b19', color: '#fff', font: '15px system-ui' });
      q.placeholder = 'Rechercher une discussion…';
      box.appendChild(q);
      const groups = new Map();
      for (const c of chats) {
        const ap = archs.get(projUuid(c));
        let nom;
        if (ap.name.trim() === ARCH_NOM) { const o = lireOrig(ap); const i = o.c[c.uuid.slice(0, 8)]; nom = i != null && o.o[i] ? o.o[i] : '(origine inconnue)'; }
        else nom = ap.name.trim().replace(/\s*\/\s*Archives$/i, '');
        if (!groups.has(nom)) groups.set(nom, []);
        groups.get(nom).push(c);
      }
      const rows = [];
      for (const [nom, arr] of groups) {
        const gh = el('div', { margin: '18px 0 6px', font: '700 15px system-ui', color: look(nom).color }, nom + ' (' + arr.length + ')');
        box.appendChild(gh);
        for (const c of arr) {
          const row = el('div', { display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', margin: '0 0 6px', borderRadius: '10px', background: '#232323', border: '1px solid #3a3a3a' });
          const t = el('a', { flex: 1, color: '#fff', textDecoration: 'none', font: '14px system-ui', overflow: 'hidden' }, c.name || '(sans titre)');
          t.href = '/chat/' + c.uuid;
          const d = el('span', { opacity: 0.5, font: '12px system-ui', whiteSpace: 'nowrap' }, 'créée ' + String(c.created_at || c.updated_at || '').slice(0, 10));
          const b = el('button', { padding: '7px 11px', borderRadius: '9px', border: 0, background: '#2786b8', color: '#fff', font: '13px system-ui', whiteSpace: 'nowrap' }, '↩ Remettre');
          b.onclick = async () => {
            const parent = byName.get(nom);
            if (!parent) { toast('Projet d\'origine introuvable : « ' + nom + ' »', 6000); return; }
            b.disabled = true; b.textContent = '…';
            try {
              await aj('PUT', `/organizations/${orgId}/chat_conversations/${c.uuid}`, { project_uuid: parent.uuid });
              row.remove();
              toast('Remise dans « ' + nom + ' »', 3500);
            } catch (e) { b.disabled = false; b.textContent = '↩ Remettre'; toast('Échec : ' + e.message, 8000); }
          };
          row.append(t, d, b);
          box.appendChild(row);
          rows.push([row, (c.name || '').toLowerCase()]);
        }
      }
      q.oninput = () => { const v = q.value.trim().toLowerCase(); rows.forEach(([r, n]) => { r.style.display = !v || n.includes(v) ? 'flex' : 'none'; }); };
    } catch (e) { info.textContent = 'Erreur : ' + e.message; }
  }

  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('Archives : ranger (30 jours, automatique)', () => archiverVieilles().catch((e) => toast('Archives : ' + e.message, 10000)));
    GM_registerMenuCommand('Archives : vérifier (lecture seule)', () => verifierArchives().catch((e) => toast('Contrôle : ' + e.message, 10000)));
    GM_registerMenuCommand('Archives : supprimer les anciens sous-projets vides', () => supprimerAnciensArchives().catch((e) => toast('Suppression : ' + e.message, 10000)));
    GM_registerMenuCommand('Discussions : copier la liste (pour renommer)', () => listePourRenommer().catch((e) => toast('Liste : ' + e.message, 10000)));
    GM_registerMenuCommand('Discussions : coller les nouveaux noms', appliquerNoms);
  }

  // Rangement automatique : une fois par jour, au premier chargement de claude.ai (désactivable dans le menu)
  const autoArchiver = () => {
    try {
      if (localStorage.getItem('up.autoArch') === '0') return;
      const jour = new Date().toISOString().slice(0, 10);
      if (localStorage.getItem('up.autoArchJour') === jour) return;
      localStorage.setItem('up.autoArchJour', jour);
      setTimeout(() => archiverVieilles(true).catch(() => {}), 15000);
    } catch (e) {}
  };
  if (typeof GM_registerMenuCommand === 'function') {
    const on = localStorage.getItem('up.autoArch') !== '0';
    GM_registerMenuCommand('Archives : rangement automatique ' + (on ? '(actif) → désactiver' : '(coupé) → activer'), () => {
      localStorage.setItem('up.autoArch', on ? '0' : '1'); toast('Rangement automatique ' + (on ? 'désactivé' : 'activé') + '. Recharge la page.', 5000);
    });
  }
  autoArchiver();
  init();
})();
