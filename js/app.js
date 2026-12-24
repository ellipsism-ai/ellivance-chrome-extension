/* =========================================================
   Ellivance — app logic
   ========================================================= */

const hasChromeStorage = typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;
const hasChromeBookmarks = typeof chrome !== "undefined" && chrome.bookmarks;

const STORAGE_KEY = "ellivance_state_v1";

let state = null;
let pendingContextTarget = null; // {type:'page'|'board', id}
let activeInlineForm = null; // boardId currently showing add-link form
let expandedBoards = new Set(); // boards with "show remaining" expanded (runtime only)
let renameTarget = null;
let styleAdjustSnapshot = null; // for Cancel in Adjust Style modal

/* Free-canvas board dragging (pointer-based, not HTML5 DnD — gives smooth
   live x/y feedback so a board can be dropped anywhere, gaps included). */
let boardDrag = null; // { id, startClientX, startClientY, startX, startY, moved, el }

/* Bookmark dragging between/within boards (also pointer-based). */
let linkDrag = null; // { fromBoardId, linkId, link, row } — set once the pointer has actually moved
let linkDropTarget = null; // { boardId, beforeLinkId } | { boardId, afterLinkId } | { boardId, atEnd:true } | null
let linkPointerStart = null; // pending mousedown info, before the drag threshold is crossed

let nextZ = 10; // increasing z-index counter so the last-touched board stays on top

/* ---------------- known-domain title map (for smart titles) ---------------- */
const KNOWN_TITLES = {
  "youtube.com": "YouTube", "github.com": "GitHub", "instagram.com": "Instagram",
  "twitter.com": "Twitter", "x.com": "X", "reddit.com": "Reddit",
  "wikipedia.org": "Wikipedia", "gmail.com": "Gmail", "mail.google.com": "Gmail",
  "drive.google.com": "Google Drive", "docs.google.com": "Google Docs",
  "sheets.google.com": "Google Sheets", "slides.google.com": "Google Slides",
  "calendar.google.com": "Google Calendar", "chatgpt.com": "ChatGPT",
  "chat.openai.com": "ChatGPT", "claude.ai": "Claude", "gemini.google.com": "Google Gemini",
  "notion.so": "Notion", "figma.com": "Figma", "linkedin.com": "LinkedIn",
  "facebook.com": "Facebook", "netflix.com": "Netflix", "amazon.com": "Amazon",
  "spotify.com": "Spotify", "discord.com": "Discord", "stackoverflow.com": "Stack Overflow"
};

/* Google's own subdomains (docs.google.com, drive.google.com, ...) all serve
   the same generic "G" favicon through favicon-scraping services, so each
   product gets its real distinct icon here instead — this is what Image 2
   ("want.png") asked for. Anything not listed falls back to the favicon
   service below, and the <img> itself falls back further if a URL 404s. */
const KNOWN_ICONS = {
  "mail.google.com": "https://ssl.gstatic.com/images/branding/product/1x/gmail_2020q4_32dp.png",
  "gmail.com": "https://ssl.gstatic.com/images/branding/product/1x/gmail_2020q4_32dp.png",
  "drive.google.com": "https://ssl.gstatic.com/images/branding/product/1x/drive_2020q4_32dp.png",
  "docs.google.com": "https://ssl.gstatic.com/images/branding/product/1x/docs_2020q4_32dp.png",
  "sheets.google.com": "https://ssl.gstatic.com/images/branding/product/1x/sheets_2020q4_32dp.png",
  "slides.google.com": "https://ssl.gstatic.com/images/branding/product/1x/slides_2020q4_32dp.png",
  "calendar.google.com": "https://ssl.gstatic.com/images/branding/product/1x/calendar_2020q4_32dp.png",
  "keep.google.com": "https://ssl.gstatic.com/images/branding/product/1x/keep_2020q4_32dp.png",
  "meet.google.com": "https://ssl.gstatic.com/images/branding/product/1x/meet_2020q4_32dp.png",
  "maps.google.com": "https://ssl.gstatic.com/images/branding/product/1x/maps_2020q4_32dp.png",
  "photos.google.com": "https://ssl.gstatic.com/images/branding/product/1x/photos_2020q4_32dp.png",
  "translate.google.com": "https://ssl.gstatic.com/images/branding/product/1x/translate_2020q4_32dp.png",
  "forms.google.com": "https://ssl.gstatic.com/images/branding/product/1x/forms_2020q4_32dp.png",
  "classroom.google.com": "https://ssl.gstatic.com/images/branding/product/1x/classroom_2020q4_32dp.png",
  "chat.google.com": "https://ssl.gstatic.com/images/branding/product/1x/chat_2020q4_32dp.png",
  "contacts.google.com": "https://ssl.gstatic.com/images/branding/product/1x/contacts_2020q4_32dp.png",
  "sites.google.com": "https://ssl.gstatic.com/images/branding/product/1x/sites_2020q4_32dp.png",
  "notebooklm.google.com": "https://ssl.gstatic.com/images/branding/product/1x/notebooklm_2024q4_32dp.png"
};

/* ---------------- storage ---------------- */
function loadState() {
  return new Promise((resolve) => {
    if (hasChromeStorage) {
      chrome.storage.local.get([STORAGE_KEY], (res) => resolve(res[STORAGE_KEY] || null));
    } else {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        resolve(raw ? JSON.parse(raw) : null);
      } catch (e) { resolve(null); }
    }
  });
}

function saveState() {
  if (hasChromeStorage) {
    chrome.storage.local.set({ [STORAGE_KEY]: state });
  } else {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }
}

function defaultStyleAdjust(mode) {
  return {
    boardColor: mode === "light" ? "#ffffff" : "#1c1817",
    boardOpacity: 50,
    boardBlur: 16,
    transparent: false
  };
}

function defaultState() {
  return {
    mode: "dark",
    wallpaperId: "violet-tempest",
    customWallpaper: null,
    customWallpaperType: null, // "image" | "video"
    onboardingSeen: false,
    accent: WALLPAPERS.dark[0].accent,
    styleAdjust: defaultStyleAdjust("dark"),
    pages: JSON.parse(JSON.stringify(SEED.pages)),
    activePageId: SEED.activePageId,
    boards: JSON.parse(JSON.stringify(SEED.boards)),
    hiddenBoards: [],
    trash: [],
    settings: {
      compact: false,
      groupTools: false,
      hideExtra: false,
      visibleCount: 10,
      shortenTitles: true,
      openNewTab: true,
      showDesc: true,
      closeTabs: false,
      quickSave: "Current Page",
      language: "auto"
    }
  };
}

/* ---------------- utils ---------------- */
function uid(prefix) { return prefix + "_" + Math.random().toString(36).slice(2, 10); }

function hostFromUrl(url) {
  try {
    const u = new URL(normalizeUrl(url));
    return u.hostname.replace(/^www\./, "");
  } catch (e) { return url; }
}

function normalizeUrl(url) {
  url = (url || "").trim();
  if (!/^https?:\/\//i.test(url)) return "https://" + url;
  return url;
}

function faviconFor(url) {
  const host = hostFromUrl(url);
  if (KNOWN_ICONS[host]) return KNOWN_ICONS[host];
  return faviconFallback(url);
}

/* What an <img> falls back to if its primary icon URL fails to load
   (a KNOWN_ICONS entry 404ing, or the favicon service having nothing). */
function faviconFallback(url) {
  const host = hostFromUrl(url);
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
}

function smartTitle(url) {
  const host = hostFromUrl(url);
  if (KNOWN_TITLES[host]) return KNOWN_TITLES[host];
  const parts = host.split(".");
  const base = parts.length > 2 ? parts[parts.length - 2] : parts[0];
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function escapeHtml(str) {
  return (str || "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add("hidden"), 2200);
}

function currentPage() {
  return state.pages.find(p => p.id === state.activePageId) || state.pages[0];
}

const DEFAULT_BOARD_POS = [
  { x: 40, y: 30 }, { x: 360, y: 110 }, { x: 680, y: 50 }, { x: 1000, y: 130 },
  { x: 60, y: 420 }, { x: 400, y: 460 }, { x: 740, y: 400 }, { x: 1060, y: 470 }
];

/* Every page keeps a flat list of board ids (`boardIds`) — order only matters
   for stacking (later = drawn later). Each board's actual position lives on
   the board itself as x/y canvas pixels, which is what lets boards float
   freely with real gaps instead of being locked into a grid or column.
   Older saved states used a column `layout`; migrate those once. */
function ensureBoardIds(page) {
  if (!page.boardIds) {
    let flat = [];
    if (page.layout) page.layout.forEach(col => col.forEach(id => flat.push(id)));
    else if (page.boards) flat = page.boards;
    page.boardIds = flat;
    delete page.layout;
    delete page.boards;
  }
  page.boardIds.forEach((id, i) => {
    const b = state.boards[id];
    if (b && (typeof b.x !== "number" || typeof b.y !== "number")) {
      const p = DEFAULT_BOARD_POS[i % DEFAULT_BOARD_POS.length];
      b.x = p.x + Math.floor(i / DEFAULT_BOARD_POS.length) * 30;
      b.y = p.y + Math.floor(i / DEFAULT_BOARD_POS.length) * 30;
    }
  });
  return page.boardIds;
}

function removeBoardFromPage(page, boardId) {
  ensureBoardIds(page);
  page.boardIds = page.boardIds.filter(id => id !== boardId);
}

function visibleBoardsForCurrentPage() {
  const page = currentPage();
  return ensureBoardIds(page).map(id => state.boards[id]).filter(b => b && !state.hiddenBoards.includes(b.id));
}

/* A reasonable spawn point for boards created without a specific click
   position (Chrome-bookmark import, restoring from trash) — cascades down
   and to the right so repeats don't stack exactly on top of each other. */
function nextFreeSpawnPos() {
  const ids = ensureBoardIds(currentPage());
  const n = ids.length;
  return { x: 40 + (n % 6) * 36, y: 30 + (n % 6) * 36 };
}

/* ---------------- real title fetching (best-effort, needs host_permissions) ---------------- */
async function fetchRealTitle(url) {
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(normalizeUrl(url), { signal: controller.signal });
    clearTimeout(t);
    const html = await res.text();
    const m = html.match(/<title[^>]*>([^<]*)<\/title>/i);
    if (m && m[1]) {
      const decoded = m[1].replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
      if (decoded) return decoded.length > 80 ? decoded.slice(0, 77) + "…" : decoded;
    }
  } catch (e) { /* silent fallback */ }
  return null;
}

/* ---------------- theming ---------------- */
function hexToRgb(hex) {
  const h = (hex || "#000000").replace("#", "");
  const bigint = parseInt(h.length === 3 ? h.split("").map(c => c + c).join("") : h, 16);
  return { r: (bigint >> 16) & 255, g: (bigint >> 8) & 255, b: bigint & 255 };
}

function applyTheme() {
  document.body.setAttribute("data-mode", state.mode);
  const list = WALLPAPERS[state.mode];
  const wp = list.find(w => w.id === state.wallpaperId) || list[0];
  const bgLayer = document.getElementById("bg-layer");
  const bgVideo = document.getElementById("bg-video");

  if (state.customWallpaper && state.customWallpaperType === "video") {
    if (bgVideo.src !== state.customWallpaper) bgVideo.src = state.customWallpaper;
    bgVideo.classList.remove("hidden");
    bgVideo.play().catch(() => {}); // autoplay can be blocked until a user gesture; harmless if so
    bgLayer.style.backgroundImage = "none";
  } else {
    bgVideo.classList.add("hidden");
    bgVideo.pause();
    if (state.customWallpaper) {
      bgLayer.style.backgroundImage = `url(${state.customWallpaper})`;
    } else {
      bgLayer.style.backgroundImage = wp.bg;
    }
  }

  const accent = state.accent || wp.accent;
  const rgb = hexToRgb(accent);
  document.documentElement.style.setProperty("--accent", accent);
  document.documentElement.style.setProperty("--accent-soft", `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.18)`);

  const sa = state.styleAdjust || defaultStyleAdjust(state.mode);
  const boardRgb = hexToRgb(sa.boardColor);
  const alpha = sa.transparent ? Math.min(0.16, sa.boardOpacity / 100 * 0.3) : sa.boardOpacity / 100;
  const bg = sa.transparent
    ? (state.mode === "light" ? `rgba(255,255,255,${alpha})` : `rgba(255,255,255,${alpha * 0.4})`)
    : `rgba(${boardRgb.r}, ${boardRgb.g}, ${boardRgb.b}, ${alpha})`;
  document.documentElement.style.setProperty("--board-bg", bg);
  document.documentElement.style.setProperty("--board-blur", sa.boardBlur + "px");
}

/* ---------------- rendering: page tabs ---------------- */
function renderPageTabs() {
  const wrap = document.getElementById("page-tabs");
  wrap.innerHTML = "";
  state.pages.forEach(page => {
    const btn = document.createElement("button");
    btn.className = "page-tab" + (page.id === state.activePageId ? " active" : "");
    btn.textContent = page.name;
    btn.dataset.pageId = page.id;
    btn.addEventListener("click", () => {
      state.activePageId = page.id;
      saveState();
      renderAll();
    });
    btn.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      pendingContextTarget = { type: "page", id: page.id };
      openDropdownAt("page-context-menu", e.clientX, e.clientY);
    });
    wrap.appendChild(btn);
  });
}

/* ---------------- rendering: boards (free canvas) ---------------- */
let activeAddPopup = null; // {x,y} canvas coords where the create-board card is open, or null

function renderBoards() {
  const layer = document.getElementById("boards-layer");
  layer.innerHTML = "";
  const page = currentPage();
  const ids = ensureBoardIds(page);

  ids.forEach(boardId => {
    const board = state.boards[boardId];
    if (!board || state.hiddenBoards.includes(boardId)) return;
    layer.appendChild(renderBoardEl(board));
  });

  syncCanvasSize();
  renderAddPopup();
}

/* Grow the canvas to comfortably fit every board plus open margin, so there's
   always real gap space around the edges to drag a board into. */
function syncCanvasSize() {
  const container = document.getElementById("boards-container");
  const ids = ensureBoardIds(currentPage());
  let maxY = 900;
  ids.forEach(id => {
    const b = state.boards[id];
    if (!b) return;
    maxY = Math.max(maxY, (b.y || 0) + 480);
  });
  container.style.height = maxY + "px";
}

/* Board width used for clamping — matches the CSS .board width. */
const BOARD_WIDTH = 260;

function clampBoardX(x, elWidth) {
  const container = document.getElementById("boards-container");
  const maxX = Math.max(0, container.clientWidth - (elWidth || BOARD_WIDTH));
  return Math.min(maxX, Math.max(0, x));
}

function renderBoardEl(board) {
  const el = document.createElement("div");
  el.className = "board";
  el.dataset.boardId = board.id;
  // Display position is clamped to fit the CURRENT window (so nothing is
  // ever cut off on a smaller screen/monitor) but this only affects what's
  // drawn — board.x/board.y themselves are never touched here, so opening
  // the same page back on a wider screen always restores your exact
  // original placement instead of a smaller screen's clamp overwriting it.
  el.style.left = clampBoardX(board.x || 0, BOARD_WIDTH) + "px";
  el.style.top = (board.y || 0) + "px";
  el.style.zIndex = board._z || 1;

  const header = document.createElement("div");
  header.className = "board-header";
  header.innerHTML = `
    <div class="board-title">${escapeHtml(board.name)}</div>
    <div class="board-header-actions">
      <button class="icon-btn-sm" data-act="add-link" title="Add link">
        <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
      </button>
      <button class="icon-btn-sm" data-act="copy-links" title="Copy all links">
        <svg viewBox="0 0 24 24"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>
      </button>
      <button class="icon-btn-sm" data-act="menu" title="More">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/></svg>
      </button>
    </div>
  `;
  header.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || e.target.closest(".board-header-actions")) return;
    startBoardDrag(board, el, e);
  });
  header.querySelector('[data-act="add-link"]').addEventListener("click", (e) => {
    e.stopPropagation();
    activeInlineForm = activeInlineForm === board.id ? null : board.id;
    renderBoards();
  });
  header.querySelector('[data-act="copy-links"]').addEventListener("click", (e) => {
    e.stopPropagation();
    copyBoardLinks(board);
  });
  header.querySelector('[data-act="menu"]').addEventListener("click", (e) => {
    e.stopPropagation();
    pendingContextTarget = { type: "board", id: board.id };
    const r = e.currentTarget.getBoundingClientRect();
    openDropdownAt("board-context-menu", r.left, r.bottom + 6);
  });
  el.appendChild(header);

  if (activeInlineForm === board.id) {
    el.appendChild(renderQuickLinkForm(board.id));
  }

  const list = document.createElement("div");
  list.className = "bookmark-list";
  list.dataset.boardId = board.id;
  const hideExtra = state.settings.hideExtra;
  const visibleCount = state.settings.visibleCount || 10;
  const expanded = expandedBoards.has(board.id);
  const links = board.links;
  const shown = (hideExtra && !expanded) ? links.slice(0, visibleCount) : links;
  shown.forEach(link => list.appendChild(renderBookmarkRow(board, link)));
  el.appendChild(list);

  if (hideExtra && links.length > visibleCount) {
    const remaining = links.length - visibleCount;
    const btn = document.createElement("button");
    btn.className = "show-more-row" + (expanded ? " expanded" : "");
    btn.innerHTML = `<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg><span>${expanded ? "Show less" : `Show remaining ${remaining} bookmarks`}</span>`;
    btn.addEventListener("click", () => {
      if (expanded) expandedBoards.delete(board.id); else expandedBoards.add(board.id);
      renderBoards();
    });
    el.appendChild(btn);
  }

  return el;
}

/* ---------------- board dragging: free placement anywhere on the canvas ---------------- */
function startBoardDrag(board, el, e) {
  // Use the element's actual displayed position (which may be clamped for
  // this screen) as the drag origin — not the raw stored x — so the board
  // never jumps the moment a drag starts.
  boardDrag = {
    id: board.id, el,
    startClientX: e.clientX, startClientY: e.clientY,
    startX: parseFloat(el.style.left) || 0, startY: parseFloat(el.style.top) || 0,
    moved: false
  };
  nextZ += 1;
  el.style.zIndex = nextZ;
  el.classList.add("dragging");
  document.addEventListener("mousemove", onBoardDragMove);
  document.addEventListener("mouseup", onBoardDragEnd);
  e.preventDefault();
}

function onBoardDragMove(e) {
  if (!boardDrag) return;
  const dx = e.clientX - boardDrag.startClientX;
  const dy = e.clientY - boardDrag.startClientY;
  if (Math.abs(dx) > 3 || Math.abs(dy) > 3) boardDrag.moved = true;
  const nx = clampBoardX(boardDrag.startX + dx, boardDrag.el.offsetWidth);
  const ny = Math.max(0, boardDrag.startY + dy);
  boardDrag.el.style.left = nx + "px";
  boardDrag.el.style.top = ny + "px";
  autoScrollNearEdge(e);
}

function onBoardDragEnd(e) {
  if (!boardDrag) return;
  const dx = e.clientX - boardDrag.startClientX;
  const dy = e.clientY - boardDrag.startClientY;
  const board = state.boards[boardDrag.id];
  board.x = clampBoardX(boardDrag.startX + dx, boardDrag.el.offsetWidth);
  board.y = Math.max(0, boardDrag.startY + dy);
  board._z = nextZ;
  boardDrag.el.classList.remove("dragging");
  document.removeEventListener("mousemove", onBoardDragMove);
  document.removeEventListener("mouseup", onBoardDragEnd);
  boardDrag = null;
  saveState();
  syncCanvasSize();
}

/* Only vertical auto-scroll now — sideways movement is locked, so there's
   nothing to scroll toward on the left/right edges. */
function autoScrollNearEdge(e) {
  const wrap = document.getElementById("board-wrap");
  const rect = wrap.getBoundingClientRect();
  const margin = 56, speed = 16;
  if (e.clientY - rect.top < margin) wrap.scrollTop -= speed;
  else if (rect.bottom - e.clientY < margin) wrap.scrollTop += speed;
}

/* Adding a board now happens from the Search/Add-Board switcher in the
   toolbar (see openAddBoardAtDefault below) — no on-canvas hover slots. */

function renderAddPopup() {
  const container = document.getElementById("boards-container");
  const existing = document.getElementById("new-board-popup");
  if (existing) existing.remove();
  if (!activeAddPopup) return;

  const card = document.createElement("div");
  card.id = "new-board-popup";
  card.className = "new-board-card";
  card.style.left = activeAddPopup.x + "px";
  card.style.top = activeAddPopup.y + "px";
  card.innerHTML = `
    <div class="inline-form">
      <input type="text" class="inline-input" placeholder="Enter board name…" id="new-board-input" />
      <div class="inline-form-row">
        <button class="btn btn-primary" id="new-board-add">Add</button>
        <button class="btn btn-ghost" id="new-board-cancel">Cancel</button>
      </div>
    </div>
  `;
  container.appendChild(card);
  const input = card.querySelector("#new-board-input");
  setTimeout(() => input.focus(), 10);
  const commit = () => {
    const name = input.value.trim();
    const pos = activeAddPopup;
    activeAddPopup = null;
    if (!name) { renderAddPopup(); return; }
    const id = uid("b");
    state.boards[id] = { id, name, pageId: state.activePageId, links: [], x: pos.x, y: pos.y };
    ensureBoardIds(currentPage()).push(id);
    saveState();
    renderBoards();
  };
  card.querySelector("#new-board-add").addEventListener("click", commit);
  card.querySelector("#new-board-cancel").addEventListener("click", () => { activeAddPopup = null; renderAddPopup(); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") commit();
    if (e.key === "Escape") { activeAddPopup = null; renderAddPopup(); }
  });
}

/* Opens the add-board name card from the Search/Add-Board toolbar switcher —
   placed near the top-left of whatever part of the canvas is currently
   scrolled into view, so it's always visible. The new board can then be
   dragged anywhere once created. */
function openAddBoardAtDefault() {
  const wrap = document.getElementById("board-wrap");
  const count = ensureBoardIds(currentPage()).length;
  const offset = (count % 6) * 34; // cascades so new boards don't land exactly on top of existing ones
  activeAddPopup = { x: clampBoardX(wrap.scrollLeft + 40 + offset, 260), y: wrap.scrollTop + 30 + offset };
  renderAddPopup();
}

function renderQuickLinkForm(boardId) {
  const wrap = document.createElement("div");
  wrap.className = "inline-form";
  wrap.innerHTML = `
    <div class="inline-form-row">
      <input type="text" class="inline-input" placeholder="https://example.com" id="quick-link-input" />
    </div>
    <div class="inline-form-row">
      <button class="btn btn-primary" id="quick-link-add">Add Link</button>
      <button class="btn btn-ghost" id="quick-link-cancel">Cancel</button>
    </div>
  `;
  setTimeout(() => {
    const input = wrap.querySelector("#quick-link-input");
    input && input.focus();
    wrap.querySelector("#quick-link-add").addEventListener("click", () => submitQuickLink(boardId, input.value));
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") submitQuickLink(boardId, input.value); });
    wrap.querySelector("#quick-link-cancel").addEventListener("click", () => { activeInlineForm = null; renderBoards(); });
  });
  return wrap;
}

function renderBookmarkRow(board, link) {
  const row = document.createElement("div");
  row.className = "bookmark-row";
  row.dataset.linkId = link.id;
  row.dataset.boardId = board.id;
  row.innerHTML = `
    <img class="bookmark-favicon" src="${faviconFor(link.url)}" alt="" onerror="this.onerror=null;this.src='${faviconFallback(link.url)}'" />
    <div class="bookmark-text">
      <div class="bookmark-title" style="${state.settings.shortenTitles ? "" : "white-space:normal;"}">${escapeHtml(link.title)}</div>
      ${state.settings.showDesc && link.desc ? `<div class="bookmark-desc">${escapeHtml(link.desc)}</div>` : ""}
    </div>
    <div class="bookmark-row-actions">
      <button class="icon-btn-sm" data-act="edit" title="Edit">
        <svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
      </button>
      <button class="icon-btn-sm danger" data-act="delete" title="Delete">
        <svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>
      </button>
    </div>
  `;
  // Bookmarks can be dragged onto any other board to move them there — a
  // plain click (no real movement) still opens the link as before.
  row.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || e.target.closest(".bookmark-row-actions")) return;
    linkPointerStart = { boardId: board.id, linkId: link.id, link, row, startClientX: e.clientX, startClientY: e.clientY };
  });
  row.querySelector('[data-act="edit"]').addEventListener("click", (e) => {
    e.stopPropagation();
    openEditBookmark(board.id, link.id);
  });
  row.querySelector('[data-act="delete"]').addEventListener("click", (e) => {
    e.stopPropagation();
    deleteLink(board.id, link.id);
  });
  return row;
}

function openLink(url) {
  const full = normalizeUrl(url);
  if (state.settings.openNewTab) window.open(full, "_blank", "noopener");
  else window.location.href = full;
}

/* ---------------- bookmark drag-and-drop between/within boards ---------------- */
function beginLinkDrag(e) {
  const { boardId, linkId, link, row } = linkPointerStart;
  linkDrag = { fromBoardId: boardId, linkId, link, row };
  row.classList.add("link-dragging");
  const ghost = document.getElementById("link-drag-ghost");
  ghost.innerHTML = `<img src="${faviconFor(link.url)}" alt="" /><span>${escapeHtml(link.title)}</span>`;
  ghost.classList.remove("hidden");
  updateLinkDrag(e);
}

function clearLinkDropVisuals() {
  document.querySelectorAll(".link-drop-before, .link-drop-after").forEach(el => el.classList.remove("link-drop-before", "link-drop-after"));
  document.querySelectorAll(".link-drop-target").forEach(el => el.classList.remove("link-drop-target"));
}

function updateLinkDrag(e) {
  const ghost = document.getElementById("link-drag-ghost");
  ghost.style.left = e.clientX + "px";
  ghost.style.top = e.clientY + "px";

  clearLinkDropVisuals();
  const el = document.elementFromPoint(e.clientX, e.clientY);
  const rowEl = el && el.closest(".bookmark-row");
  const listEl = el && el.closest(".bookmark-list");

  if (rowEl && rowEl !== linkDrag.row) {
    const rect = rowEl.getBoundingClientRect();
    const before = e.clientY < rect.top + rect.height / 2;
    rowEl.classList.add(before ? "link-drop-before" : "link-drop-after");
    linkDropTarget = before
      ? { boardId: rowEl.dataset.boardId, beforeLinkId: rowEl.dataset.linkId }
      : { boardId: rowEl.dataset.boardId, afterLinkId: rowEl.dataset.linkId };
  } else if (listEl) {
    listEl.classList.add("link-drop-target");
    linkDropTarget = { boardId: listEl.dataset.boardId, atEnd: true };
  } else {
    linkDropTarget = null;
  }
  autoScrollNearEdge(e);
}

function endLinkDrag(e) {
  updateLinkDrag(e);
  document.getElementById("link-drag-ghost").classList.add("hidden");
  if (linkDrag.row) linkDrag.row.classList.remove("link-dragging");
  clearLinkDropVisuals();
  if (linkDropTarget) moveLinkToTarget(linkDrag.fromBoardId, linkDrag.linkId, linkDropTarget);
  linkDrag = null;
  linkDropTarget = null;
}

function moveLinkToTarget(fromBoardId, linkId, target) {
  const fromBoard = state.boards[fromBoardId];
  const toBoard = state.boards[target.boardId];
  if (!fromBoard || !toBoard) return;
  const idx = fromBoard.links.findIndex(l => l.id === linkId);
  if (idx === -1) return;
  const [link] = fromBoard.links.splice(idx, 1);

  let insertAt = toBoard.links.length;
  if (target.beforeLinkId) {
    const i = toBoard.links.findIndex(l => l.id === target.beforeLinkId);
    if (i !== -1) insertAt = i;
  } else if (target.afterLinkId) {
    const i = toBoard.links.findIndex(l => l.id === target.afterLinkId);
    if (i !== -1) insertAt = i + 1;
  }
  toBoard.links.splice(insertAt, 0, link);
  saveState();
  renderBoards();
}

/* ---------------- board CRUD (free canvas) ---------------- */
function submitQuickLink(boardId, rawUrl) {
  const url = (rawUrl || "").trim();
  if (!url) return;
  const board = state.boards[boardId];
  const id = uid("l");
  const normalized = normalizeUrl(url);
  board.links.unshift({ id, url: normalized, title: smartTitle(url) });
  activeInlineForm = null;
  saveState();
  renderBoards();
  fetchRealTitle(normalized).then((title) => {
    if (!title) return;
    const b = state.boards[boardId];
    const l = b && b.links.find(x => x.id === id);
    if (l) { l.title = title; saveState(); renderBoards(); }
  });
}

function copyBoardLinks(board) {
  const text = board.links.map(l => l.url).join("\n");
  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).then(() => toast("Links copied to clipboard"));
  } else {
    toast("Links copied to clipboard");
  }
}

function deleteLink(boardId, linkId) {
  const board = state.boards[boardId];
  const idx = board.links.findIndex(l => l.id === linkId);
  if (idx === -1) return;
  const [link] = board.links.splice(idx, 1);
  state.trash.push({
    id: uid("t"), type: "link", data: link, boardId: board.id, boardName: board.name,
    pageName: (state.pages.find(p => p.id === board.pageId) || {}).name || "—",
    deletedAt: Date.now()
  });
  saveState();
  renderBoards();
}

function deleteBoard(boardId) {
  const board = state.boards[boardId];
  if (!board) return;
  const page = state.pages.find(p => p.id === board.pageId);
  if (page) removeBoardFromPage(page, boardId);
  state.trash.push({
    id: uid("t"), type: "board", data: board, boardName: board.name,
    pageName: page ? page.name : "—", deletedAt: Date.now()
  });
  delete state.boards[boardId];
  saveState();
  renderBoards();
}

/* ---------------- edit bookmark modal ---------------- */
let editingContext = null;

function openEditBookmark(boardId, linkId) {
  const board = state.boards[boardId];
  const link = board.links.find(l => l.id === linkId);
  editingContext = { boardId, linkId };
  document.getElementById("edit-bookmark-title").textContent = "Edit Bookmark";
  document.getElementById("eb-url").value = link.url;
  document.getElementById("eb-title").value = link.title;
  document.getElementById("eb-desc").value = link.desc || "";
  document.getElementById("eb-desc-count").textContent = (link.desc || "").length;
  openModal("edit-bookmark-modal");
}

function saveEditBookmark() {
  const url = document.getElementById("eb-url").value.trim();
  const title = document.getElementById("eb-title").value.trim();
  const desc = document.getElementById("eb-desc").value;
  if (!url || !title) { toast("URL and Title are required"); return; }
  const { boardId, linkId } = editingContext;
  const board = state.boards[boardId];
  const link = board.links.find(l => l.id === linkId);
  link.url = normalizeUrl(url);
  link.title = title;
  link.desc = desc;
  saveState();
  closeAllModals();
  renderBoards();
}

/* ---------------- trash ---------------- */
function renderTrash() {
  const list = document.getElementById("trash-list");
  const empty = document.getElementById("trash-empty-state");
  list.innerHTML = "";
  const items = [...state.trash].sort((a, b) => b.deletedAt - a.deletedAt);
  empty.classList.toggle("hidden", items.length > 0);

  items.forEach(item => {
    const daysLeft = Math.max(0, 30 - Math.floor((Date.now() - item.deletedAt) / 86400000));
    const row = document.createElement("div");
    row.className = "trash-item";
    const name = item.type === "board" ? item.data.name : item.data.title;
    row.innerHTML = `
      <div>
        <div class="trash-item-name">${escapeHtml(name)}${item.type === "board" ? " (board)" : ""}</div>
        <div class="trash-item-meta">Deleted ${new Date(item.deletedAt).toLocaleDateString()} &middot; ${daysLeft} days remaining</div>
        <div class="trash-item-meta">Board: ${escapeHtml(item.boardName)} &middot; Page: ${escapeHtml(item.pageName)}</div>
      </div>
      <div class="trash-item-actions">
        <button class="btn btn-outline" data-act="restore">Restore</button>
        <button class="btn btn-danger-outline" data-act="delete">Delete</button>
      </div>
    `;
    row.querySelector('[data-act="restore"]').addEventListener("click", () => restoreTrashItem(item.id));
    row.querySelector('[data-act="delete"]').addEventListener("click", () => {
      state.trash = state.trash.filter(t => t.id !== item.id);
      saveState();
      renderTrash();
    });
    list.appendChild(row);
  });
}

function restoreTrashItem(trashId) {
  const item = state.trash.find(t => t.id === trashId);
  if (!item) return;
  if (item.type === "link") {
    const board = state.boards[item.boardId];
    if (board) board.links.push(item.data);
    else toast("Original board no longer exists");
  } else if (item.type === "board") {
    const restored = item.data;
    if (typeof restored.x !== "number") Object.assign(restored, nextFreeSpawnPos());
    state.boards[restored.id] = restored;
    ensureBoardIds(currentPage()).push(restored.id);
  }
  state.trash = state.trash.filter(t => t.id !== trashId);
  saveState();
  renderTrash();
  renderBoards();
  toast("Restored");
}

/* ---------------- style panel ---------------- */
function renderWallpaperGrid() {
  const grid = document.getElementById("wallpaper-grid");
  const list = WALLPAPERS[state.mode];
  document.getElementById("wallpaper-count").textContent = list.length;
  grid.innerHTML = "";
  list.forEach(wp => {
    const tile = document.createElement("div");
    tile.className = "wallpaper-tile" + (!state.customWallpaper && wp.id === state.wallpaperId ? " selected" : "");
    tile.innerHTML = `<div class="wallpaper-swatch" style="background:${wp.bg}"></div><span class="wallpaper-name">${wp.name}</span>`;
    tile.addEventListener("click", () => {
      state.wallpaperId = wp.id;
      state.customWallpaper = null;
      state.customWallpaperType = null;
      state.accent = wp.accent;
      saveState();
      applyTheme();
      renderPageTabs();
      renderWallpaperGrid();
    });
    grid.appendChild(tile);
  });
}

/* ---------------- adjust wallpaper style modal ---------------- */
function openAdjustStyle() {
  styleAdjustSnapshot = { accent: state.accent, styleAdjust: JSON.parse(JSON.stringify(state.styleAdjust)) };
  document.getElementById("adjust-style-sub").textContent = (state.mode === "dark" ? "Dark" : "Light") + " theme on this device.";
  document.getElementById("primary-color-input").value = state.accent;
  document.getElementById("primary-hex").textContent = state.accent.toUpperCase();
  const sa = state.styleAdjust;
  document.getElementById("board-color-input").value = sa.boardColor;
  document.getElementById("board-hex").textContent = sa.boardColor.toUpperCase();
  document.getElementById("board-transparent-input").checked = !!sa.transparent;
  document.getElementById("board-opacity-input").value = sa.boardOpacity;
  document.getElementById("board-opacity-val").textContent = sa.boardOpacity + "%";
  document.getElementById("board-blur-input").value = sa.boardBlur;
  document.getElementById("board-blur-val").textContent = sa.boardBlur + "px";
  openModal("adjust-style-modal");
}

function liveApplyAdjustStyle() {
  state.accent = document.getElementById("primary-color-input").value;
  state.styleAdjust = {
    boardColor: document.getElementById("board-color-input").value,
    transparent: document.getElementById("board-transparent-input").checked,
    boardOpacity: Number(document.getElementById("board-opacity-input").value),
    boardBlur: Number(document.getElementById("board-blur-input").value)
  };
  applyTheme();
}

/* ---------------- manage boards panel ---------------- */
function renderManagePanel() {
  const wrap = document.getElementById("manage-board-list");
  wrap.innerHTML = "";
  const page = currentPage();
  const ids = ensureBoardIds(page);

  ids.forEach(boardId => {
    const board = state.boards[boardId];
    if (!board) return;
    const hidden = state.hiddenBoards.includes(boardId);
    const row = document.createElement("div");
    row.className = "manage-item";
    row.dataset.boardId = boardId;
    row.innerHTML = `
      <svg class="drag-handle" viewBox="0 0 24 24"><circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/></svg>
      <div class="manage-name">${escapeHtml(board.name)}</div>
      <label class="switch"><input type="checkbox" ${hidden ? "" : "checked"} /><span class="slider"></span></label>
    `;
    row.querySelector("input").addEventListener("change", (e) => {
      if (e.target.checked) state.hiddenBoards = state.hiddenBoards.filter(id => id !== boardId);
      else state.hiddenBoards.push(boardId);
      saveState();
      renderBoards();
    });
    wrap.appendChild(row);
  });
}

/* ---------------- language list ---------------- */
function renderLangList(filter) {
  const wrap = document.getElementById("lang-list");
  wrap.innerHTML = "";
  const autoRow = document.createElement("div");
  autoRow.className = "lang-row automatic" + (state.settings.language === "auto" ? " selected" : "");
  autoRow.innerHTML = `<div><span class="lang-native">Automatic</span><span class="lang-english">Browser language</span></div><div class="radio-dot"></div>`;
  autoRow.addEventListener("click", () => { state.settings.language = "auto"; saveState(); renderLangList(document.getElementById("lang-search").value); });
  if (!filter) wrap.appendChild(autoRow);

  const q = (filter || "").toLowerCase();
  LANGUAGES.filter(l => !q || l.native.toLowerCase().includes(q) || l.english.toLowerCase().includes(q))
    .forEach(l => {
      const row = document.createElement("div");
      row.className = "lang-row" + (state.settings.language === l.code ? " selected" : "");
      row.innerHTML = `<div><span class="lang-native">${l.native}</span>${l.english ? `<span class="lang-english">${l.english}</span>` : ""}</div><div class="radio-dot"></div>`;
      row.addEventListener("click", () => { state.settings.language = l.code; saveState(); renderLangList(document.getElementById("lang-search").value); });
      wrap.appendChild(row);
    });
}

/* ---------------- Asset Sources pane ---------------- */
const ASSET_ICONS = {
  image: `<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>`,
  video: `<svg viewBox="0 0 24 24"><rect x="2.5" y="5" width="14" height="14" rx="2"/><path d="m21 8-4 3 4 3V8Z"/></svg>`
};

function buildLumilistGalleryUrl() {
  const extId = (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id) ? chrome.runtime.id : "";
  const target = encodeURIComponent(`chrome-extension://${extId}/newtab.html`);
  return `https://lumilist.in/wallpapers/?source=extension&gallery_launch=${Date.now()}&lang=en&ext_target=${target}&ext_id=${extId}`;
}

function renderAssetSources() {
  const wrap = document.getElementById("asset-source-list");
  if (!wrap) return;
  wrap.innerHTML = "";
  ASSET_SOURCES.forEach(src => {
    const row = document.createElement("div");
    row.className = "asset-source-row";
    row.innerHTML = `
      <div class="asset-source-icon">${ASSET_ICONS[src.icon] || ASSET_ICONS.image}</div>
      <div class="asset-source-text">
        <div class="setting-name">${escapeHtml(src.name)}</div>
        <div class="setting-desc">${escapeHtml(src.desc)}</div>
      </div>
      <button class="btn btn-outline small">Browse</button>
    `;
    row.querySelector("button").addEventListener("click", () => {
      const url = src.type === "lumilist" ? buildLumilistGalleryUrl() : src.url;
      window.open(url, "_blank", "noopener");
    });
    wrap.appendChild(row);
  });
}

/* ---------------- More from Ellipsism pane ---------------- */
function renderShowcase() {
  const wrap = document.getElementById("showcase-list");
  if (!wrap) return;
  wrap.innerHTML = "";
  ELLIPSISM_SHOWCASE.forEach(item => {
    const card = document.createElement("div");
    card.className = "showcase-card";
    card.innerHTML = `
      <div class="showcase-name">${escapeHtml(item.name)}</div>
      <div class="showcase-tagline">${escapeHtml(item.tagline)}</div>
      <div class="showcase-desc">${escapeHtml(item.desc)}</div>
      <button class="btn btn-primary small">Explore ${escapeHtml(item.name)}</button>
    `;
    card.querySelector("button").addEventListener("click", () => {
      const url = (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getURL) ? chrome.runtime.getURL(item.page) : item.page;
      window.open(url, "_blank", "noopener");
    });
    wrap.appendChild(card);
  });
}

/* ---------------- first-run walkthrough ---------------- */
const ONBOARDING_ICONS = {
  welcome: `<svg viewBox="0 0 24 24"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/><circle cx="12" cy="12" r="3.5"/></svg>`,
  boards: `<svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/></svg>`,
  bookmarks: `<svg viewBox="0 0 24 24"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z"/></svg>`,
  style: `<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>`,
  search: `<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>`
};

let onboardingStep = 0;

function renderOnboardingStep() {
  const step = ONBOARDING_STEPS[onboardingStep];
  document.getElementById("onboarding-icon").innerHTML = ONBOARDING_ICONS[step.icon] || ONBOARDING_ICONS.welcome;
  document.getElementById("onboarding-title").textContent = step.title;
  document.getElementById("onboarding-body").textContent = step.body;

  const dots = document.getElementById("onboarding-dots");
  dots.innerHTML = "";
  ONBOARDING_STEPS.forEach((_, i) => {
    const dot = document.createElement("span");
    if (i === onboardingStep) dot.className = "active";
    dots.appendChild(dot);
  });

  document.getElementById("onboarding-back").classList.toggle("hidden", onboardingStep === 0);
  const isLast = onboardingStep === ONBOARDING_STEPS.length - 1;
  document.getElementById("onboarding-next").textContent = isLast ? "Get Started" : "Next";
}

function openOnboarding() {
  onboardingStep = 0;
  renderOnboardingStep();
  document.getElementById("modal-overlay").classList.remove("hidden");
  document.getElementById("onboarding-modal").classList.remove("hidden");
}

function finishOnboarding() {
  document.getElementById("modal-overlay").classList.add("hidden");
  document.getElementById("onboarding-modal").classList.add("hidden");
  state.onboardingSeen = true;
  saveState();
}


function performSearch(query) {
  const results = document.getElementById("search-results");
  const q = query.trim().toLowerCase();
  if (!q) { results.innerHTML = ""; return; }
  const hits = [];
  Object.values(state.boards).forEach(board => {
    board.links.forEach(link => {
      if (link.title.toLowerCase().includes(q) || link.url.toLowerCase().includes(q)) hits.push({ link, board });
    });
  });
  if (!hits.length) {
    results.innerHTML = `<div class="search-empty">No bookmarks match "${escapeHtml(query)}"</div>`;
    return;
  }
  results.innerHTML = "";
  hits.slice(0, 30).forEach(({ link, board }) => {
    const row = document.createElement("div");
    row.className = "search-result-row";
    row.innerHTML = `
      <img class="bookmark-favicon" src="${faviconFor(link.url)}" alt="" onerror="this.onerror=null;this.src='${faviconFallback(link.url)}'" />
      <div class="bookmark-title">${escapeHtml(link.title)}</div>
      <div class="search-result-board">${escapeHtml(board.name)}</div>
    `;
    row.addEventListener("click", () => { closeSearch(); openLink(link.url); });
    results.appendChild(row);
  });
}

function openSearch() {
  document.getElementById("search-overlay").classList.remove("hidden");
  const input = document.getElementById("search-input");
  input.value = "";
  document.getElementById("search-results").innerHTML = "";
  setTimeout(() => input.focus(), 30);
}
function closeSearch() { document.getElementById("search-overlay").classList.add("hidden"); }

/* ---------------- modals ---------------- */
function openModal(id) {
  document.getElementById("modal-overlay").classList.remove("hidden");
  document.getElementById(id).classList.remove("hidden");
}
function closeAllModals() {
  const onboardingOpen = !document.getElementById("onboarding-modal").classList.contains("hidden");
  document.getElementById("modal-overlay").classList.add("hidden");
  document.querySelectorAll(".modal").forEach(m => m.classList.add("hidden"));
  if (onboardingOpen) { state.onboardingSeen = true; saveState(); }
}

function openConfirm(title, body, onConfirm) {
  document.getElementById("confirm-title").textContent = title;
  document.getElementById("confirm-body").textContent = body;
  openModal("confirm-modal");
  const okBtn = document.getElementById("confirm-ok");
  const cancelBtn = document.getElementById("confirm-cancel");
  const cleanup = () => { okBtn.replaceWith(okBtn.cloneNode(true)); cancelBtn.replaceWith(cancelBtn.cloneNode(true)); };
  cleanup();
  document.getElementById("confirm-ok").addEventListener("click", () => { closeAllModals(); onConfirm(); });
  document.getElementById("confirm-cancel").addEventListener("click", () => closeAllModals());
}

/* ---------------- dropdowns ---------------- */
function openDropdownAt(id, x, y) {
  closeAllDropdowns();
  const el = document.getElementById(id);
  el.classList.remove("hidden");
  const vw = window.innerWidth, vh = window.innerHeight;
  const rect = el.getBoundingClientRect();
  let left = x, top = y;
  if (left + rect.width > vw - 10) left = vw - rect.width - 10;
  if (top + rect.height > vh - 10) top = vh - rect.height - 10;
  el.style.left = left + "px";
  el.style.top = top + "px";
}
function closeAllDropdowns() {
  document.querySelectorAll(".dropdown").forEach(d => d.classList.add("hidden"));
}

/* ---------------- page CRUD ---------------- */
function createPage(name) {
  const id = uid("page");
  state.pages.push({ id, name, layout: [] });
  state.activePageId = id;
  saveState();
  renderAll();
}
function renamePage(id, name) {
  const page = state.pages.find(p => p.id === id);
  if (page) page.name = name;
  saveState();
  renderPageTabs();
}
function deletePage(id) {
  if (state.pages.length <= 1) { toast("You need at least one page"); return; }
  const page = state.pages.find(p => p.id === id);
  if (!page) return;
  ensureBoardIds(page).forEach(bId => delete state.boards[bId]);
  state.pages = state.pages.filter(p => p.id !== id);
  if (state.activePageId === id) state.activePageId = state.pages[0].id;
  saveState();
  renderAll();
}

/* ---------------- import: chrome bookmarks ---------------- */
function importChromeBookmarks() {
  if (!hasChromeBookmarks) { toast("Bookmark import needs the Chrome extension environment"); return; }
  chrome.bookmarks.getTree((tree) => {
    const links = [];
    (function walk(nodes) {
      nodes.forEach(n => {
        if (n.url) links.push({ id: uid("l"), url: n.url, title: n.title || smartTitle(n.url) });
        if (n.children) walk(n.children);
      });
    })(tree);
    if (!links.length) { toast("No Chrome bookmarks found"); return; }
    const id = uid("b");
    const pos = nextFreeSpawnPos();
    state.boards[id] = { id, name: "Imported Bookmarks", pageId: state.activePageId, links: links.slice(0, 300), x: pos.x, y: pos.y };
    ensureBoardIds(currentPage()).push(id);
    saveState();
    renderBoards();
    toast(`Imported ${Math.min(links.length, 300)} bookmarks`);
  });
}

/* ---------------- Import Links modal (paste / file, smart grouping) ---------------- */
const URL_RE = /\bhttps?:\/\/[^\s"'<>]+/gi;

function extractLinksFromText(text) {
  const found = [];
  const seen = new Set();

  // Netscape bookmark HTML: <A HREF="url" ...>Title</A>
  const htmlAnchorRe = /<A[^>]+HREF="([^"]+)"[^>]*>([^<]*)<\/A>/gi;
  let m;
  let matchedHtml = false;
  while ((m = htmlAnchorRe.exec(text)) !== null) {
    matchedHtml = true;
    const url = m[1];
    const title = (m[2] || "").trim();
    if (!seen.has(url)) { seen.add(url); found.push({ url, title: title || smartTitle(url) }); }
  }
  if (matchedHtml) return found;

  // JSON array of {url,title} or {href,name} etc.
  try {
    const parsed = JSON.parse(text);
    const flat = [];
    (function walk(node) {
      if (Array.isArray(node)) node.forEach(walk);
      else if (node && typeof node === "object") {
        const url = node.url || node.href || node.link;
        if (url && typeof url === "string") {
          flat.push({ url, title: node.title || node.name || smartTitle(url) });
        }
        Object.values(node).forEach(v => { if (v && typeof v === "object") walk(v); });
      }
    })(parsed);
    if (flat.length) {
      flat.forEach(f => { if (!seen.has(f.url)) { seen.add(f.url); found.push(f); } });
      return found;
    }
  } catch (e) { /* not JSON, fall through */ }

  // CSV: first URL-looking column per line, optional second column as title.
  // Only treat as CSV when lines actually have multiple comma-separated columns —
  // otherwise a line with several URLs would wrongly be truncated to just one.
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  let csvHits = 0;
  lines.forEach(line => {
    const cols = line.split(",");
    if (cols.length < 2) return;
    const urlCol = cols.find(c => URL_RE.test(c));
    URL_RE.lastIndex = 0;
    if (urlCol) csvHits++;
  });
  if (csvHits > lines.length * 0.5 && lines.length > 1) {
    lines.forEach(line => {
      const cols = line.split(",").map(c => c.trim().replace(/^"|"$/g, ""));
      const urlCol = cols.find(c => /^https?:\/\//i.test(c));
      if (urlCol && !seen.has(urlCol)) {
        seen.add(urlCol);
        const titleCol = cols.find(c => c && c !== urlCol);
        found.push({ url: urlCol, title: titleCol || smartTitle(urlCol) });
      }
    });
    if (found.length) return found;
  }

  // Plain text / Markdown: pull every URL found
  let g;
  while ((g = URL_RE.exec(text)) !== null) {
    const url = g[0].replace(/[),.]+$/, "");
    if (!seen.has(url)) { seen.add(url); found.push({ url, title: smartTitle(url) }); }
  }
  return found;
}

function populateImportPageSelect() {
  const sel = document.getElementById("il-page");
  sel.innerHTML = "";
  state.pages.forEach(p => {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = p.name;
    if (p.id === state.activePageId) opt.selected = true;
    sel.appendChild(opt);
  });
}

function openImportLinksModal() {
  document.getElementById("il-paste").value = "";
  populateImportPageSelect();
  document.getElementById("il-grouping").value = "single";
  openModal("import-links-modal");
}

/* Detects our own Export Links output (or anything shaped like it) so an
   import can recreate the exact same boards with their bookmarks, instead
   of flattening everything into one board. Accepts {pages:[{boards:[...]}]},
   {boards:[...]}, or a bare array of board-shaped objects. */
function tryParseStructuredExport(text) {
  let parsed;
  try { parsed = JSON.parse(text); } catch (e) { return null; }

  let boardsList = null;
  if (parsed && Array.isArray(parsed.pages)) {
    boardsList = [];
    parsed.pages.forEach(p => { if (Array.isArray(p.boards)) boardsList.push(...p.boards); });
  } else if (parsed && Array.isArray(parsed.boards)) {
    boardsList = parsed.boards;
  } else if (Array.isArray(parsed) && parsed.length && parsed[0] && Array.isArray(parsed[0].links)) {
    boardsList = parsed;
  }
  if (!boardsList || !boardsList.length) return null;
  const valid = boardsList.every(b => b && typeof b.name === "string" && Array.isArray(b.links));
  return valid ? boardsList : null;
}

function runImportLinks() {
  const pasted = document.getElementById("il-paste").value;
  const pageId = document.getElementById("il-page").value;
  const page = state.pages.find(p => p.id === pageId) || currentPage();
  const ids = ensureBoardIds(page);
  const basePos = nextFreeSpawnPos();

  // An Ellivance export (or anything shaped like one) restores its exact
  // boards and bookmark groupings, rather than being flattened.
  const structuredBoards = tryParseStructuredExport(pasted);
  if (structuredBoards) {
    const newBoardIds = [];
    let totalLinks = 0;
    structuredBoards.forEach((b, i) => {
      const id = uid("b");
      const boardLinks = (b.links || [])
        .filter(l => l && l.url)
        .map(l => ({ id: uid("l"), url: normalizeUrl(l.url), title: l.title || smartTitle(l.url), desc: l.description || l.desc || "" }));
      totalLinks += boardLinks.length;
      state.boards[id] = {
        id, name: b.name || "Imported Board", pageId: page.id, links: boardLinks,
        x: basePos.x + (i % 4) * 300, y: basePos.y + Math.floor(i / 4) * 260
      };
      newBoardIds.push(id);
    });
    ids.push(...newBoardIds);
    if (page.id !== state.activePageId) state.activePageId = page.id;
    saveState();
    closeAllModals();
    renderAll();
    toast(`Imported ${newBoardIds.length} board${newBoardIds.length === 1 ? "" : "s"} (${totalLinks} link${totalLinks === 1 ? "" : "s"}) with their original grouping`);
    return;
  }

  const links = extractLinksFromText(pasted);
  if (!links.length) { toast("No links found to import"); return; }

  const grouping = document.getElementById("il-grouping").value;
  const newBoardIds = [];
  if (grouping === "smart") {
    const byHost = {};
    links.forEach(l => {
      const host = hostFromUrl(l.url);
      const label = KNOWN_TITLES[host] || host;
      if (!byHost[label]) byHost[label] = [];
      byHost[label].push(l);
    });
    Object.entries(byHost).forEach(([label, group], i) => {
      const id = uid("b");
      state.boards[id] = {
        id, name: label, pageId: page.id,
        links: group.map(l => ({ id: uid("l"), url: normalizeUrl(l.url), title: l.title })),
        x: basePos.x + i * 300, y: basePos.y
      };
      newBoardIds.push(id);
    });
  } else {
    // Default: one single "Import Links" board holding everything, so links
    // can be dragged out one at a time to wherever they belong.
    const id = uid("b");
    state.boards[id] = {
      id, name: "Import Links", pageId: page.id,
      links: links.map(l => ({ id: uid("l"), url: normalizeUrl(l.url), title: l.title })),
      x: basePos.x, y: basePos.y
    };
    newBoardIds.push(id);
  }

  ids.push(...newBoardIds);
  if (page.id !== state.activePageId) state.activePageId = page.id;

  saveState();
  closeAllModals();
  renderAll();
  toast(`Imported ${links.length} link${links.length === 1 ? "" : "s"} into ${newBoardIds.length} board${newBoardIds.length === 1 ? "" : "s"}`);
}

/* ---------------- export ---------------- */
function exportData() {
  const payload = {
    app: "Ellivance",
    version: 1,
    exportedAt: new Date().toISOString(),
    activePageId: state.activePageId,
    pages: state.pages.map(p => {
      const ids = ensureBoardIds(p);
      return {
        id: p.id, name: p.name,
        boards: ids.map(bid => state.boards[bid]).filter(Boolean).map(b => ({
          id: b.id, name: b.name, x: b.x, y: b.y,
          links: b.links.map(l => ({ id: l.id, url: l.url, title: l.title, description: l.desc || "" }))
        }))
      };
    }),
    trash: state.trash,
    settings: state.settings
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ellivance-export-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast("Export downloaded");
}

/* ---------------- render all ---------------- */
function renderAll() {
  applyTheme();
  renderPageTabs();
  renderBoards();
  document.body.classList.toggle("compact-mode", state.settings.compact);
  document.getElementById("side-toolbar").classList.toggle("grouped", state.settings.groupTools);
}

/* ---------------- settings bindings ---------------- */
function bindSettingsUI() {
  const s = state.settings;
  document.getElementById("opt-compact").checked = s.compact;
  document.getElementById("opt-group-tools").checked = s.groupTools;
  document.getElementById("opt-hide-extra").checked = s.hideExtra;
  document.getElementById("row-visible-count").classList.toggle("hidden", !s.hideExtra);
  document.getElementById("opt-visible-count").value = String(s.visibleCount || 10);
  document.getElementById("opt-shorten-titles").checked = s.shortenTitles;
  document.getElementById("opt-new-tab").checked = s.openNewTab;
  document.getElementById("opt-show-desc").checked = s.showDesc;
  document.getElementById("opt-close-tabs").checked = s.closeTabs;
  document.getElementById("opt-quick-save").value = s.quickSave;

  const map = [
    ["opt-compact", "compact", renderAll],
    ["opt-group-tools", "groupTools", renderAll],
    ["opt-shorten-titles", "shortenTitles", renderBoards],
    ["opt-new-tab", "openNewTab", null],
    ["opt-show-desc", "showDesc", renderBoards],
    ["opt-close-tabs", "closeTabs", null]
  ];
  map.forEach(([elId, key, after]) => {
    const el = document.getElementById(elId);
    el.onchange = () => { s[key] = el.checked; saveState(); if (after) after(); };
  });
  document.getElementById("opt-hide-extra").onchange = (e) => {
    s.hideExtra = e.target.checked;
    document.getElementById("row-visible-count").classList.toggle("hidden", !s.hideExtra);
    saveState();
    renderBoards();
  };
  document.getElementById("opt-visible-count").onchange = (e) => { s.visibleCount = Number(e.target.value); saveState(); renderBoards(); };
  document.getElementById("opt-quick-save").onchange = (e) => { s.quickSave = e.target.value; saveState(); };
}

/* ---------------- init ---------------- */
document.addEventListener("DOMContentLoaded", async () => {
  const rawSaved = await loadState();
  const isFreshInstall = !rawSaved; // only truly new installs see the walkthrough
  state = rawSaved || defaultState();
  const def = defaultState();
  state = Object.assign({}, def, state, {
    settings: Object.assign({}, def.settings, state.settings || {}),
    styleAdjust: Object.assign({}, def.styleAdjust, state.styleAdjust || {})
  });

  document.body.setAttribute("data-mode", state.mode);
  renderAll();
  bindSettingsUI();
  renderLangList("");
  renderAssetSources();
  renderShowcase();

  /* --- global bookmark drag tracking (mousedown starts on the row itself) --- */
  document.addEventListener("mousemove", (e) => {
    if (linkPointerStart && !linkDrag) {
      const dx = e.clientX - linkPointerStart.startClientX;
      const dy = e.clientY - linkPointerStart.startClientY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) beginLinkDrag(e);
    } else if (linkDrag) {
      updateLinkDrag(e);
    }
  });
  document.addEventListener("mouseup", (e) => {
    if (linkDrag) {
      endLinkDrag(e);
    } else if (linkPointerStart) {
      openLink(linkPointerStart.link.url);
    }
    linkPointerStart = null;
  });

  /* --- page tabs / add page --- */
  document.getElementById("add-page-btn").addEventListener("click", () => {
    document.getElementById("np-name").value = "";
    openModal("add-page-modal");
    setTimeout(() => document.getElementById("np-name").focus(), 30);
  });
  document.getElementById("np-cancel").addEventListener("click", closeAllModals);
  document.getElementById("np-create").addEventListener("click", () => {
    const name = document.getElementById("np-name").value.trim();
    if (!name) { toast("Enter a page name"); return; }
    createPage(name);
    closeAllModals();
  });
  document.getElementById("np-name").addEventListener("keydown", (e) => { if (e.key === "Enter") document.getElementById("np-create").click(); });

  /* --- page context menu --- */
  document.getElementById("page-rename").addEventListener("click", () => {
    closeAllDropdowns();
    const page = state.pages.find(p => p.id === pendingContextTarget.id);
    document.getElementById("rename-title").textContent = "Rename Page";
    document.getElementById("rename-input").value = page.name;
    openModal("rename-modal");
    renameTarget = { type: "page", id: page.id };
  });
  document.getElementById("page-share").addEventListener("click", () => {
    closeAllDropdowns();
    toast("Share link copied");
  });
  document.getElementById("page-delete").addEventListener("click", () => {
    closeAllDropdowns();
    const page = state.pages.find(p => p.id === pendingContextTarget.id);
    openConfirm("Delete page?", `"${page.name}" and all its boards will be deleted.`, () => deletePage(page.id));
  });

  /* --- board context menu --- */
  document.getElementById("board-rename").addEventListener("click", () => {
    closeAllDropdowns();
    const board = state.boards[pendingContextTarget.id];
    document.getElementById("rename-title").textContent = "Rename Board";
    document.getElementById("rename-input").value = board.name;
    openModal("rename-modal");
    renameTarget = { type: "board", id: board.id };
  });
  document.getElementById("board-copy-links").addEventListener("click", () => {
    closeAllDropdowns();
    copyBoardLinks(state.boards[pendingContextTarget.id]);
  });
  document.getElementById("board-delete").addEventListener("click", () => {
    closeAllDropdowns();
    const board = state.boards[pendingContextTarget.id];
    openConfirm("Delete board?", `"${board.name}" will be moved to Trash.`, () => deleteBoard(board.id));
  });

  /* --- rename modal (shared) --- */
  document.getElementById("rename-cancel").addEventListener("click", closeAllModals);
  document.getElementById("rename-save").addEventListener("click", () => {
    const val = document.getElementById("rename-input").value.trim();
    if (!val || !renameTarget) { closeAllModals(); return; }
    if (renameTarget.type === "page") renamePage(renameTarget.id, val);
    else { state.boards[renameTarget.id].name = val; saveState(); renderBoards(); }
    closeAllModals();
  });

  /* --- first-run walkthrough --- */
  document.getElementById("onboarding-skip").addEventListener("click", finishOnboarding);
  document.getElementById("onboarding-next").addEventListener("click", () => {
    if (onboardingStep === ONBOARDING_STEPS.length - 1) { finishOnboarding(); return; }
    onboardingStep++;
    renderOnboardingStep();
  });
  document.getElementById("onboarding-back").addEventListener("click", () => {
    if (onboardingStep === 0) return;
    onboardingStep--;
    renderOnboardingStep();
  });
  if (isFreshInstall) openOnboarding();

  /* --- edit bookmark modal --- */
  document.getElementById("eb-cancel").addEventListener("click", closeAllModals);
  document.getElementById("eb-save").addEventListener("click", saveEditBookmark);
  document.getElementById("eb-fetch-title").addEventListener("click", async () => {
    const url = document.getElementById("eb-url").value.trim();
    if (!url) return;
    document.getElementById("eb-title").value = smartTitle(url);
    const real = await fetchRealTitle(url);
    if (real) document.getElementById("eb-title").value = real;
  });
  document.getElementById("eb-desc").addEventListener("input", (e) => {
    document.getElementById("eb-desc-count").textContent = e.target.value.length;
  });

  document.getElementById("modal-overlay").addEventListener("click", closeAllModals);
  document.querySelectorAll(".modal").forEach(m => m.addEventListener("click", (e) => e.stopPropagation()));

  /* --- side toolbar --- */
  /* Search and Add Board share one button — click it to choose between them. */
  document.getElementById("tool-search").addEventListener("click", (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    openDropdownAt("search-add-menu", r.left - 230, r.top);
  });
  document.getElementById("menu-search-bookmarks").addEventListener("click", () => { closeAllDropdowns(); openSearch(); });
  document.getElementById("menu-add-board").addEventListener("click", () => { closeAllDropdowns(); openAddBoardAtDefault(); });
  document.getElementById("search-close").addEventListener("click", closeSearch);
  document.getElementById("search-input").addEventListener("input", (e) => performSearch(e.target.value));
  document.getElementById("search-overlay").addEventListener("click", (e) => { if (e.target.id === "search-overlay") closeSearch(); });

  document.getElementById("tool-import").addEventListener("click", (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    openDropdownAt("import-menu", r.left - 230, r.top);
  });
  document.getElementById("open-import-links").addEventListener("click", () => { closeAllDropdowns(); openImportLinksModal(); });
  document.getElementById("import-chrome-bookmarks").addEventListener("click", () => { closeAllDropdowns(); importChromeBookmarks(); });
  document.getElementById("export-links").addEventListener("click", () => { closeAllDropdowns(); exportData(); });

  function toggleFocusMode() {
    document.body.classList.toggle("focus-mode");
    const active = document.body.classList.contains("focus-mode");
    document.getElementById("tool-focus").classList.toggle("active-state", active);
  }
  document.getElementById("tool-focus").addEventListener("click", toggleFocusMode);

  document.getElementById("tool-manage").addEventListener("click", () => {
    closeAllFloating();
    renderManagePanel();
    document.getElementById("manage-panel").classList.remove("hidden");
  });

  document.getElementById("tool-trash").addEventListener("click", () => { renderTrash(); openModal("trash-modal"); });
  document.getElementById("trash-close-btn").addEventListener("click", closeAllModals);
  document.getElementById("empty-trash-btn").addEventListener("click", () => {
    if (!state.trash.length) return;
    openConfirm("Empty Trash", "Permanently delete all items in trash? You cannot undo this action.", () => {
      state.trash = [];
      saveState();
      renderTrash();
    });
  });

  /* --- grouped "more tools" menu --- */
  document.getElementById("tool-more").addEventListener("click", (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    openDropdownAt("more-tools-menu", r.left - 220, r.top);
  });
  document.getElementById("more-import").addEventListener("click", (e) => { closeAllDropdowns(); openImportLinksModal(); });
  document.getElementById("more-focus").addEventListener("click", () => { closeAllDropdowns(); toggleFocusMode(); });
  document.getElementById("more-manage").addEventListener("click", () => { closeAllDropdowns(); closeAllFloating(); renderManagePanel(); document.getElementById("manage-panel").classList.remove("hidden"); });
  document.getElementById("more-trash").addEventListener("click", () => { closeAllDropdowns(); renderTrash(); openModal("trash-modal"); });

  document.getElementById("tool-settings").addEventListener("click", () => { bindSettingsUI(); openModal("settings-modal"); });
  document.getElementById("settings-close").addEventListener("click", closeAllModals);
  document.querySelectorAll(".settings-nav-item").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".settings-nav-item").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const pane = btn.dataset.pane;
      document.querySelectorAll(".settings-pane").forEach(p => p.classList.toggle("hidden", p.dataset.pane !== pane));
    });
  });
  document.getElementById("lang-search").addEventListener("input", (e) => renderLangList(e.target.value));
  document.getElementById("change-shortcut-btn").addEventListener("click", () => toast("Opening chrome://extensions/shortcuts"));

  /* --- wallpaper / style panel --- */
  document.getElementById("wallpaper-btn").addEventListener("click", () => {
    closeAllFloating();
    renderWallpaperGrid();
    document.getElementById("style-panel").classList.remove("hidden");
  });
  document.querySelectorAll(".seg-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".seg-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.mode = btn.dataset.theme;
      state.wallpaperId = WALLPAPERS[state.mode][0].id;
      state.customWallpaper = null;
      state.styleAdjust = defaultStyleAdjust(state.mode);
      saveState();
      applyTheme();
      renderPageTabs();
      renderWallpaperGrid();
    });
  });
  document.getElementById("upload-wallpaper-btn").addEventListener("click", () => document.getElementById("wallpaper-file-input").click());
  document.getElementById("wallpaper-file-input").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const isVideo = file.type.startsWith("video/");
    const isImage = file.type.startsWith("image/");
    if (!isVideo && !isImage) { toast("Choose an image or video file"); return; }
    if (file.size > 80 * 1024 * 1024) { toast("That file is too large — try something under 80MB"); return; }
    const reader = new FileReader();
    reader.onload = () => {
      state.customWallpaper = reader.result;
      state.customWallpaperType = isVideo ? "video" : "image";
      saveState();
      applyTheme();
      renderWallpaperGrid();
      document.getElementById("style-panel").classList.add("hidden");
      openAdjustStyle();
      toast(isVideo ? "Video wallpaper set — it'll loop in the background" : "Wallpaper updated");
    };
    reader.readAsDataURL(file);
  });
  document.getElementById("adjust-style-btn").addEventListener("click", () => { document.getElementById("style-panel").classList.add("hidden"); openAdjustStyle(); });

  /* --- adjust wallpaper style modal --- */
  ["primary-color-input", "board-color-input", "board-transparent-input", "board-opacity-input", "board-blur-input"].forEach(id => {
    document.getElementById(id).addEventListener("input", () => {
      document.getElementById("primary-hex").textContent = document.getElementById("primary-color-input").value.toUpperCase();
      document.getElementById("board-hex").textContent = document.getElementById("board-color-input").value.toUpperCase();
      document.getElementById("board-opacity-val").textContent = document.getElementById("board-opacity-input").value + "%";
      document.getElementById("board-blur-val").textContent = document.getElementById("board-blur-input").value + "px";
      liveApplyAdjustStyle();
    });
  });
  document.getElementById("adjust-style-cancel").addEventListener("click", () => {
    if (styleAdjustSnapshot) { state.accent = styleAdjustSnapshot.accent; state.styleAdjust = styleAdjustSnapshot.styleAdjust; applyTheme(); }
    closeAllModals();
  });
  document.getElementById("adjust-style-save").addEventListener("click", () => {
    liveApplyAdjustStyle();
    saveState();
    closeAllModals();
    toast("Style updated");
  });
  document.getElementById("adjust-style-reset").addEventListener("click", () => {
    const list = WALLPAPERS[state.mode];
    const wp = list.find(w => w.id === state.wallpaperId) || list[0];
    document.getElementById("primary-color-input").value = wp.accent;
    document.getElementById("primary-hex").textContent = wp.accent.toUpperCase();
    const def = defaultStyleAdjust(state.mode);
    document.getElementById("board-color-input").value = def.boardColor;
    document.getElementById("board-hex").textContent = def.boardColor.toUpperCase();
    document.getElementById("board-transparent-input").checked = false;
    document.getElementById("board-opacity-input").value = def.boardOpacity;
    document.getElementById("board-opacity-val").textContent = def.boardOpacity + "%";
    document.getElementById("board-blur-input").value = def.boardBlur;
    document.getElementById("board-blur-val").textContent = def.boardBlur + "px";
    liveApplyAdjustStyle();
  });

  /* --- import links modal --- */
  document.getElementById("il-cancel").addEventListener("click", closeAllModals);
  document.getElementById("il-import").addEventListener("click", runImportLinks);
  document.getElementById("il-upload-btn").addEventListener("click", () => document.getElementById("il-file-input").click());
  document.getElementById("il-file-input").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ta = document.getElementById("il-paste");
      ta.value = (ta.value ? ta.value + "\n" : "") + reader.result;
      toast(`Loaded ${file.name}`);
    };
    reader.readAsText(file);
  });

  /* --- global close handlers --- */
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".dropdown") && !e.target.closest('[id^="tool-"]') && !e.target.closest(".board-header-actions")) {
      closeAllDropdowns();
    }
    if (!e.target.closest("#style-panel") && !e.target.closest("#wallpaper-btn")) {
      document.getElementById("style-panel").classList.add("hidden");
    }
    if (!e.target.closest("#manage-panel") && !e.target.closest("#tool-manage") && !e.target.closest("#more-manage")) {
      document.getElementById("manage-panel").classList.add("hidden");
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { closeAllModals(); closeAllDropdowns(); closeAllFloating(); closeSearch(); }
  });

  /* Re-clamp board positions whenever the window changes size, so a layout
     built on a wide laptop screen never leaves a board cut off or hidden
     behind the toolbar on a smaller monitor. */
  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(renderBoards, 120);
  });

  function closeAllFloating() {
    document.getElementById("style-panel").classList.add("hidden");
    document.getElementById("manage-panel").classList.add("hidden");
  }
});
