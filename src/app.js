import { GAMES } from './games.js';

const THEME_KEY = 'game-portal:theme:v1';

function readTheme() {
  try {
    const val = window.localStorage.getItem(THEME_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // プライベートモード等では無視
  }
  return 'system';
}

function writeTheme(value) {
  try {
    window.localStorage.setItem(THEME_KEY, value);
  } catch {
    // ignore
  }
}

function createBanner(game) {
  const details = document.createElement('details');
  details.className = 'game-banner';

  const summary = document.createElement('summary');
  summary.className = 'game-banner__head';

  const img = document.createElement('img');
  img.className = 'game-banner__thumb';
  img.src = game.thumb;
  img.alt = '';
  img.width = 88;
  img.height = 55;
  img.loading = 'lazy';
  summary.appendChild(img);

  const title = document.createElement('span');
  title.className = 'game-banner__title';
  title.textContent = game.title;
  summary.appendChild(title);

  const detail = document.createElement('div');
  detail.className = 'game-banner__detail';

  if (game.description) {
    const desc = document.createElement('p');
    desc.className = 'game-banner__desc';
    desc.textContent = game.description;
    detail.appendChild(desc);
  }

  const playLink = document.createElement('a');
  playLink.className = 'play-btn';
  playLink.href = game.url;
  playLink.textContent = '遊ぶ';
  detail.appendChild(playLink);

  details.appendChild(summary);
  details.appendChild(detail);
  return details;
}

function initPortal() {
  const themeSelect = document.getElementById('theme-select');
  const list = document.getElementById('game-list');

  const applyTheme = (pref) => {
    const root = document.documentElement;
    if (pref === 'light' || pref === 'dark') {
      root.dataset.theme = pref;
    } else {
      delete root.dataset.theme;
    }
    if (themeSelect && themeSelect.value !== pref) {
      themeSelect.value = pref;
    }
  };

  if (themeSelect) {
    themeSelect.addEventListener('change', () => {
      const pref = themeSelect.value;
      writeTheme(pref);
      applyTheme(pref);
    });
  }

  applyTheme(readTheme());

  if (list) {
    list.textContent = '';
    for (const game of GAMES) {
      list.appendChild(createBanner(game));
    }
  }
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPortal, { once: true });
  } else {
    initPortal();
  }
}
