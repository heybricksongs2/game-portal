import { GAMES } from './games.js';

const STORAGE_KEYS = Object.freeze({
  THEME: 'game-portal:theme:v1',
  FAVORITES: 'game-portal:favorites:v1',
  LAST_PLAYED: 'game-portal:last-played:v1',
});

const ALL_TAG = 'すべて';
const FAV_TAG = 'お気に入り';

function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // プライベートモード等では無視
  }
}

function readTheme() {
  try {
    const val = window.localStorage.getItem(STORAGE_KEYS.THEME);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // ignore
  }
  return 'system';
}

function writeTheme(value) {
  try {
    window.localStorage.setItem(STORAGE_KEYS.THEME, value);
  } catch {
    // ignore
  }
}

function formatLastPlayed(ts) {
  if (!Number.isFinite(ts) || ts <= 0) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `最終プレイ: ${m}/${day} ${hh}:${mm}`;
}

function initPortal() {
  const countEl = document.getElementById('game-count');
  const themeSelect = document.getElementById('theme-select');
  const searchInput = document.getElementById('search-input');
  const tagBar = document.getElementById('tag-bar');
  const grid = document.getElementById('games-grid');
  const emptyState = document.getElementById('empty-state');

  let themePref = readTheme();
  const favArr = readJson(STORAGE_KEYS.FAVORITES, []);
  const favorites = new Set(Array.isArray(favArr) ? favArr : []);
  const lastPlayedRaw = readJson(STORAGE_KEYS.LAST_PLAYED, {});
  const lastPlayed =
    lastPlayedRaw && typeof lastPlayedRaw === 'object' && !Array.isArray(lastPlayedRaw)
      ? lastPlayedRaw
      : {};

  let activeTag = ALL_TAG;
  let query = '';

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

  const collectTags = () => {
    const set = new Set();
    for (const game of GAMES) {
      for (const tag of game.tags ?? []) {
        set.add(tag);
      }
    }
    return [ALL_TAG, FAV_TAG, ...set];
  };

  const renderTags = () => {
    if (!tagBar) return;
    tagBar.textContent = '';
    for (const tag of collectTags()) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tag-btn';
      btn.textContent = tag;
      btn.setAttribute('aria-pressed', String(activeTag === tag));
      btn.addEventListener('click', () => {
        activeTag = tag;
        renderTags();
        renderGames();
      });
      tagBar.appendChild(btn);
    }
  };

  const filterGames = () => {
    const q = query.trim().toLowerCase();
    return GAMES.filter((game) => {
      if (activeTag === FAV_TAG && !favorites.has(game.id)) return false;
      if (activeTag !== ALL_TAG && activeTag !== FAV_TAG && !(game.tags ?? []).includes(activeTag)) {
        return false;
      }
      if (!q) return true;
      const haystack = [game.title, game.description, ...(game.tags ?? [])].join(' ').toLowerCase();
      return haystack.includes(q);
    }).sort((a, b) => {
      const fa = favorites.has(a.id) ? 1 : 0;
      const fb = favorites.has(b.id) ? 1 : 0;
      if (fa !== fb) return fb - fa;
      return (Number(lastPlayed[b.id]) || 0) - (Number(lastPlayed[a.id]) || 0);
    });
  };

  const renderGames = () => {
    if (!grid) return;
    grid.textContent = '';
    const items = filterGames();

    if (emptyState) emptyState.hidden = items.length > 0;
    if (countEl) countEl.textContent = String(GAMES.length);

    for (const game of items) {
      const card = document.createElement('article');
      card.className = 'game-card';

      const thumbWrap = document.createElement('div');
      thumbWrap.className = 'game-card__thumb-wrap';

      const img = document.createElement('img');
      img.className = 'game-card__thumb';
      img.src = game.thumb;
      img.alt = `${game.title} のサムネイル`;
      img.loading = 'lazy';
      thumbWrap.appendChild(img);

      const favBtn = document.createElement('button');
      favBtn.type = 'button';
      favBtn.className = 'fav-btn';
      const isFav = favorites.has(game.id);
      favBtn.setAttribute('aria-pressed', String(isFav));
      favBtn.setAttribute('aria-label', isFav ? `${game.title} をお気に入りから外す` : `${game.title} をお気に入りに追加`);
      favBtn.textContent = isFav ? '★' : '☆';
      favBtn.addEventListener('click', () => {
        if (favorites.has(game.id)) favorites.delete(game.id);
        else favorites.add(game.id);
        writeJson(STORAGE_KEYS.FAVORITES, Array.from(favorites));
        renderGames();
      });
      thumbWrap.appendChild(favBtn);

      const body = document.createElement('div');
      body.className = 'game-card__body';

      const title = document.createElement('h2');
      title.className = 'game-card__title';
      title.textContent = game.title;
      body.appendChild(title);

      if (game.description) {
        const desc = document.createElement('p');
        desc.className = 'game-card__desc';
        desc.textContent = game.description;
        body.appendChild(desc);
      }

      if (Array.isArray(game.tags) && game.tags.length > 0) {
        const tagRow = document.createElement('div');
        tagRow.className = 'game-card__tags';
        for (const tag of game.tags) {
          const chip = document.createElement('span');
          chip.className = 'chip';
          chip.textContent = tag;
          tagRow.appendChild(chip);
        }
        body.appendChild(tagRow);
      }

      const playedText = formatLastPlayed(lastPlayed[game.id]);
      if (playedText) {
        const meta = document.createElement('p');
        meta.className = 'game-card__meta';
        meta.textContent = playedText;
        body.appendChild(meta);
      }

      const footer = document.createElement('div');
      footer.className = 'game-card__footer';

      const playLink = document.createElement('a');
      playLink.className = 'play-btn';
      playLink.href = game.url;
      playLink.textContent = '▶ 遊ぶ';
      playLink.addEventListener('click', () => {
        lastPlayed[game.id] = Date.now();
        writeJson(STORAGE_KEYS.LAST_PLAYED, lastPlayed);
      });
      footer.appendChild(playLink);

      card.appendChild(thumbWrap);
      card.appendChild(body);
      card.appendChild(footer);
      grid.appendChild(card);
    }
  };

  if (themeSelect) {
    themeSelect.addEventListener('change', () => {
      themePref = themeSelect.value;
      writeTheme(themePref);
      applyTheme(themePref);
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      query = searchInput.value;
      renderGames();
    });
  }

  applyTheme(themePref);
  renderTags();
  renderGames();
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPortal, { once: true });
  } else {
    initPortal();
  }
}
