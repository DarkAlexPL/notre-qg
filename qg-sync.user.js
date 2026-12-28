// ==UserScript==
// @name         QG – Sync projets
// @namespace    zantedev
// @version      3.18
// @description  Script commun Alex & Léna : envoie la liste des projets Claude au QG (écran « Mes projets »), demande une fois qui utilise l'appareil et masque l'espace de l'autre, garde « Organisation QG » toujours visible et met une bulle 💬 sur Organisation Claude et Organisation QG.
// @author       Alex – ZANTE
// @homepageURL  https://darkalexpl.github.io/notre-qg/
// @updateURL    https://darkalexpl.github.io/notre-qg/qg-sync.user.js
// @downloadURL  https://darkalexpl.github.io/notre-qg/qg-sync.user.js
// @match        https://claude.ai/*
// @run-at       document-idle
// @grant        GM_xmlhttpRequest
// @grant        GM.xmlHttpRequest
// @grant        GM_registerMenuCommand
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM.getValue
// @grant        GM.setValue
// @connect      kjmgypsbjwjwohhcwmlt.supabase.co
// @require      https://darkalexpl.github.io/notre-qg/claude-espaces.user.js?v=3.25
// ==/UserScript==

// Il charge aussi le script « Claude Espaces » (accueil en espaces, symboles, tâches, artéfacts) : rien d'autre à installer.
// Un seul script pour Alex et Léna, mis à jour automatiquement depuis le site du QG.
// Au premier lancement sur un appareil, il demande : 1) qui utilise l'appareil, 2) la clé de synchro (jamais publiée ici).
// Pour changer ensuite : menu Tampermonkey > « QG : changer de personne » / « QG : changer la clé de synchro ».

(function () {
  'use strict';
  const SUPABASE = 'https://kjmgypsbjwjwohhcwmlt.supabase.co';
  const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtqbWd5cHNiandqd29oaGN3bWx0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3MDQ4NDYsImV4cCI6MjExMTI4MDg0Nn0.3ntJ_g1gEejpOEkf3MOwlx81GqTW2o9KjvnDAagxkWI';
  // Clé de synchro : demandée une fois par appareil, gardée dans le stockage du gestionnaire de scripts
  const KEY = 'qgSync.secret';
  const store = {
    async get() {
      try { if (typeof GM_getValue === 'function') return GM_getValue(KEY, '') || ''; } catch (e) {}
      try { if (typeof GM !== 'undefined' && GM.getValue) return (await GM.getValue(KEY, '')) || ''; } catch (e) {}
      return localStorage.getItem(KEY) || '';
    },
    async set(v) {
      try { if (typeof GM_setValue === 'function') { GM_setValue(KEY, v); return; } } catch (e) {}
      try { if (typeof GM !== 'undefined' && GM.setValue) { await GM.setValue(KEY, v); return; } } catch (e) {}
      localStorage.setItem(KEY, v);
    },
  };
  let SECRET = '';
  const BOX = 'position:fixed;z-index:2147483647;left:50%;transform:translateX(-50%);background:#1f1e1d;color:#f5f4ef;border:1px solid #3a3936;border-radius:16px;padding:14px 16px;box-shadow:0 10px 30px rgba(0,0,0,.35);font:500 15px system-ui,sans-serif;display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:center;max-width:92vw';
  function askKey() {
    if (document.getElementById('qg-key')) return;
    const box = document.createElement('div');
    box.id = 'qg-key';
    box.style.cssText = BOX + ';bottom:96px';
    box.innerHTML = '<span>QG : colle la clé de synchro</span>';
    const input = document.createElement('input');
    input.type = 'password'; input.placeholder = 'Clé de synchro'; input.autocomplete = 'off';
    input.style.cssText = 'background:#2b2a27;color:#f5f4ef;border:1px solid #4a4945;border-radius:10px;padding:8px 10px;font:500 14px ui-monospace,monospace;width:240px;max-width:70vw';
    const ok = document.createElement('button');
    ok.textContent = 'OK';
    ok.style.cssText = 'background:#5b6ee1;color:#fff;border:0;border-radius:999px;padding:8px 18px;font:600 15px system-ui,sans-serif;cursor:pointer';
    const save = async () => {
      const v = input.value.trim();
      if (!/^[0-9a-f]{32}$/i.test(v)) { input.style.borderColor = '#e5484d'; return; }
      SECRET = v.toLowerCase(); await store.set(SECRET);
      localStorage.removeItem(MEMO); box.remove(); sync();
    };
    ok.onclick = save;
    input.onkeydown = (e) => { if (e.key === 'Enter') save(); };
    box.append(input, ok);
    (document.body || document.documentElement).appendChild(box);
  }
  const MEMO = 'qgSync.last';
  const EVERY = 5 * 60 * 1000; // revérifie toutes les 5 minutes tant que claude.ai est ouvert
  // (et à chaque retour sur l'onglet, pratique sur téléphone)

  const api = async (path) => {
    const r = await fetch('/api' + path, { credentials: 'include' });
    if (!r.ok) throw new Error(r.status + ' ' + path);
    return r.json();
  };
  const list = (x) => (Array.isArray(x) ? x : x && Array.isArray(x.data) ? x.data : []);

  // Envoi vers Supabase : Tampermonkey (PC, Android), Userscripts / Safari (iPhone, Mac), sinon fetch classique
  function post(body) {
    const url = SUPABASE + '/rest/v1/rpc/qg_sync_projects';
    const headers = { 'Content-Type': 'application/json', apikey: ANON, Authorization: 'Bearer ' + ANON };
    const gmOld = typeof GM_xmlhttpRequest === 'function' ? GM_xmlhttpRequest : null;
    const gmNew = typeof GM !== 'undefined' && GM && typeof GM.xmlHttpRequest === 'function' ? GM.xmlHttpRequest : null;
    const gm = gmOld || gmNew;
    if (gm) {
      return new Promise((ok, ko) => {
        const req = gm({
          method: 'POST', url, headers, data: body,
          onload: (r) => (r.status >= 200 && r.status < 300 ? ok() : ko(new Error(r.status + ' ' + r.responseText))),
          onerror: (e) => ko(e),
        });
        if (req && typeof req.then === 'function') req.catch(ko);
      });
    }
    return fetch(url, { method: 'POST', headers, body }).then((r) => { if (!r.ok) throw new Error(r.status); });
  }

  async function sync() {
    if (!SECRET) return;
    try {
      const orgs = list(await api('/organizations'));
      const org = orgs.find((o) => (o.capabilities || []).includes('chat')) || orgs[0];
      if (!org) return;
      const projects = list(await api(`/organizations/${org.uuid}/projects`))
        .filter((p) => !p.archived_at && !p.is_starter_project)
        .map((p) => ({ n: (p.name || '').trim(), d: (p.description || '').trim(), id: p.uuid }))
        .sort((a, b) => a.n.localeCompare(b.n, 'fr'));
      const body = JSON.stringify({ secret: SECRET, payload: projects });
      if (localStorage.getItem(MEMO) === body) return; // rien n'a changé
      await post(body);
      localStorage.setItem(MEMO, body);
    } catch (e) {
      console.warn('[QG Sync]', e);
    }
  }

  // ===== À qui appartient cet appareil : choisi une fois, mémorisé sur l'appareil =====
  const WHO = 'qgSync.me';
  let ME = localStorage.getItem(WHO); // 'alex' | 'lena' | null
  let HIDE_SPACE = '';
  const setMe = (v) => {
    ME = v; localStorage.setItem(WHO, v);
    HIDE_SPACE = v === 'lena' ? 'Espace - Alex' : '';  // Alex voit aussi l'espace de Léna
    document.querySelectorAll('#up-home button').forEach((b) => { if (b.dataset.qgHid) { b.style.display = ''; delete b.dataset.qgHid; } });
  };
  function askMe() {
    if (document.getElementById('qg-who')) return;
    const box = document.createElement('div');
    box.id = 'qg-who';
    box.style.cssText = BOX + ';bottom:24px';
    box.innerHTML = '<span>QG : qui utilise cet appareil ?</span>';
    [['alex', 'Alex', '#4fb3d9'], ['lena', 'Léna', '#9b6ee1']].forEach(([v, label, c]) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = `background:${c};color:#fff;border:0;border-radius:999px;padding:8px 18px;font:600 15px system-ui,sans-serif;cursor:pointer`;
      b.onclick = () => { setMe(v); box.remove(); };
      box.appendChild(b);
    });
    (document.body || document.documentElement).appendChild(box);
  }
  if (ME === 'alex' || ME === 'lena') setMe(ME); else askMe();
  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('QG : changer de personne', () => { localStorage.removeItem(WHO); ME = null; HIDE_SPACE = ''; askMe(); });
    GM_registerMenuCommand('QG : changer la clé de synchro', () => askKey());
  }
  // Quand on arrive depuis Notre QG, le profil choisi dans le QG (Alex ou Léna) passe avant celui de l'appareil, pour cet onglet
  { const q = location.hash.match(/[#&]qui=(alex|lena)\b/); if (q) { try { sessionStorage.setItem('qgSync.meSession', q[1]); } catch (e) {} } }
  const who = () => { let s = null; try { s = sessionStorage.getItem('qgSync.meSession'); } catch (e) {} return s === 'alex' || s === 'lena' ? s : ME; };
  function hideOther() {
    const w = who();
    const hide = w === 'lena' ? 'Espace - Alex' : '';  // Alex voit les deux espaces
    document.querySelectorAll('#up-home button').forEach((b) => {
      const t = (b.textContent || '').trim();
      const other = hide && t.includes(hide) && t.length > hide.length + 8;
      if (other && b.style.display !== 'none') { b.style.display = 'none'; b.dataset.qgHid = '1'; }
      else if (!other && b.dataset.qgHid) { b.style.display = ''; delete b.dataset.qgHid; }
    });
  }

  // ===== Discussions toujours visibles, même quand Claude Espaces filtre sur un projet =====
  const ALWAYS = ['Organisation QG'];
  function keepVisible() {
    document.querySelectorAll('a[href*="/chat/"]').forEach((a) => {
      if (a.closest('#up-home')) return;
      const title = (a.textContent || '').trim();
      if (!ALWAYS.some((k) => title.startsWith(k))) return;
      const box = a.closest('li') || a;
      if (box.style.display === 'none') box.style.display = '';
    });
  }

  // ===== Emoji 💬 à la place de l'icône pour certaines discussions de la barre latérale =====
  const BUBBLE = ['Organisation Claude', 'Organisation QG'];
  // L'icône de la ligne est un <span data-cds="Icon"> (police d'icônes de Claude), hors du bouton « Plus d'options »
  function iconOf(row) {
    return [...row.querySelectorAll('[data-cds="Icon"], svg, img')]
      .find((el) => !el.closest('button') && !el.closest('.qg-bubble') && el.style.display !== 'none') || null;
  }
  // Masquage par feuille de style : Claude redessine parfois la ligne et efface un style posé directement
  const css = document.createElement('style');
  css.textContent = '.qg-bubble ~ [data-cds="Icon"], li:has(> .qg-bubble) > [data-cds="Icon"], li:has(> .qg-bubble) > svg, li:has(> .qg-bubble) > [data-lead] { display: none !important; }';
  (document.head || document.documentElement).appendChild(css);
  function bubbles() {
    document.querySelectorAll('a[href*="/chat/"]').forEach((a) => {
      if (a.closest('#up-home')) return;
      const title = (a.textContent || '').replace(/\s+/g, ' ').trim();
      if (!BUBBLE.some((k) => title.includes(k))) return;
      const row = a.closest('li') || a.parentElement || a;
      if (row.querySelector('.qg-bubble')) return;
      const icon = iconOf(row);
      if (!icon) return;
      const e = document.createElement('span');
      e.textContent = '💬';
      e.className = 'qg-bubble';
      e.setAttribute('aria-hidden', 'true');
      const fs = getComputedStyle(icon).fontSize || '20px';
      e.style.cssText = `display:inline-flex;align-items:center;justify-content:center;flex:none;width:1.25em;height:1.25em;font-size:calc(${fs} * 0.8);line-height:1;font-weight:400`;
      icon.style.display = 'none';
      icon.parentNode.insertBefore(e, icon);
    });
  }

  // ===== Une seule surveillance légère pour tout l'affichage =====
  // Les changements de la page (y compris pendant qu'une réponse s'écrit) sont regroupés :
  // au plus un passage toutes les 250 ms, plus un passage de sécurité toutes les 2 s.
  const tidy = () => { hideOther(); keepVisible(); bubbles(); };
  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; tidy(); }, 250);
  };
  tidy();
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  setInterval(tidy, 2000);

  store.get().then((v) => {
    SECRET = /^[0-9a-f]{32}$/i.test(v) ? v.toLowerCase() : '';
    if (SECRET) sync(); else askKey();
  });
  setInterval(sync, EVERY);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });
})();
