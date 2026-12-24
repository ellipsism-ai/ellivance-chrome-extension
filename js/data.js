/* Static reference data: wallpapers + languages */

const WALLPAPERS = {
  dark: [
    { id: "violet-tempest", name: "Violet Tempest", accent: "#8b5cf6", bg: "radial-gradient(circle at 20% 20%, #4c1d95 0%, #1e1b2e 45%, #0b0a14 100%)" },
    { id: "white-nocturne", name: "White Nocturne", accent: "#e2e8f0", bg: "radial-gradient(circle at 70% 30%, #3f3f46 0%, #18181b 55%, #09090b 100%)" },
    { id: "summit-glow", name: "Summit Glow", accent: "#f97316", bg: "linear-gradient(160deg, #1c1917 0%, #3a2317 40%, #7c2d12 75%, #1c1917 100%)" },
    { id: "crescent-ember", name: "Crescent Ember", accent: "#fb7185", bg: "radial-gradient(circle at 80% 70%, #7f1d1d 0%, #1f0f16 55%, #0a0710 100%)" },
    { id: "deep-fjord", name: "Deep Fjord", accent: "#38bdf8", bg: "linear-gradient(150deg, #082f49 0%, #0c4a6e 40%, #082f49 70%, #030712 100%)" },
    { id: "obsidian-bloom", name: "Obsidian Bloom", accent: "#c084fc", bg: "radial-gradient(circle at 30% 80%, #581c87 0%, #1e1033 50%, #0a0714 100%)" },
    { id: "emerald-hollow", name: "Emerald Hollow", accent: "#34d399", bg: "linear-gradient(160deg, #022c22 0%, #064e3b 45%, #022c22 80%, #020617 100%)" },
    { id: "midnight-amber", name: "Midnight Amber", accent: "#fbbf24", bg: "radial-gradient(circle at 65% 20%, #451a03 0%, #1c1917 55%, #09090b 100%)" },
    { id: "graphite-rose", name: "Graphite Rose", accent: "#fb7fb0", bg: "linear-gradient(170deg, #27171f 0%, #3b1826 45%, #18101a 80%, #08060a 100%)" },
    { id: "arctic-null", name: "Arctic Null", accent: "#94a3b8", bg: "radial-gradient(circle at 50% 30%, #1e293b 0%, #0f172a 55%, #020617 100%)" }
  ],
  light: [
    { id: "dragon-oath", name: "Dragon Oath", accent: "#dc2626", bg: "linear-gradient(150deg, #fee2e2 0%, #fecaca 40%, #fca5a5 75%, #f87171 100%)" },
    { id: "sky-reverie", name: "Sky Reverie", accent: "#0ea5e9", bg: "linear-gradient(160deg, #e0f2fe 0%, #bae6fd 45%, #7dd3fc 80%, #38bdf8 100%)" },
    { id: "lilac-drift", name: "Lilac Drift", accent: "#a855f7", bg: "radial-gradient(circle at 30% 30%, #f3e8ff 0%, #e9d5ff 45%, #d8b4fe 80%, #c084fc 100%)" },
    { id: "moonstride", name: "Moonstride", accent: "#3b82f6", bg: "linear-gradient(155deg, #eff6ff 0%, #bfdbfe 40%, #60a5fa 75%, #1d4ed8 100%)" },
    { id: "cloudwalker", name: "Cloudwalker", accent: "#60a5fa", bg: "linear-gradient(160deg, #f0f9ff 0%, #dbeafe 50%, #93c5fd 85%, #60a5fa 100%)" },
    { id: "snow-wanderer", name: "Snow Wanderer", accent: "#0891b2", bg: "linear-gradient(165deg, #ecfeff 0%, #a5f3fc 45%, #22d3ee 80%, #0e7490 100%)" },
    { id: "peach-veil", name: "Peach Veil", accent: "#fb923c", bg: "linear-gradient(150deg, #fff7ed 0%, #fed7aa 45%, #fdba74 80%, #fb923c 100%)" },
    { id: "blossom-mist", name: "Blossom Mist", accent: "#ec4899", bg: "radial-gradient(circle at 70% 30%, #fdf2f8 0%, #fbcfe8 45%, #f9a8d4 80%, #f472b6 100%)" },
    { id: "sage-morning", name: "Sage Morning", accent: "#16a34a", bg: "linear-gradient(160deg, #f0fdf4 0%, #bbf7d0 45%, #86efac 80%, #4ade80 100%)" },
    { id: "gold-hush", name: "Gold Hush", accent: "#d97706", bg: "linear-gradient(155deg, #fffbeb 0%, #fde68a 45%, #fcd34d 80%, #f59e0b 100%)" }
  ]
};

const LANGUAGES = [
  { native: "English", english: "", code: "en" },
  { native: "Deutsch", english: "German", code: "de" },
  { native: "Nederlands", english: "Dutch", code: "nl" },
  { native: "Français", english: "French · Francais", code: "fr" },
  { native: "日本語", english: "Japanese · Nihongo", code: "ja" },
  { native: "Español", english: "Spanish", code: "es" },
  { native: "Português", english: "Portuguese", code: "pt" },
  { native: "Italiano", english: "Italian", code: "it" },
  { native: "한국어", english: "Korean", code: "ko" },
  { native: "简体中文", english: "Simplified Chinese", code: "zh-CN" },
  { native: "繁體中文", english: "Traditional Chinese", code: "zh-TW" },
  { native: "हिन्दी", english: "Hindi", code: "hi" },
  { native: "বাংলা", english: "Bengali", code: "bn" },
  { native: "தமிழ்", english: "Tamil", code: "ta" },
  { native: "తెలుగు", english: "Telugu", code: "te" },
  { native: "मराठी", english: "Marathi", code: "mr" },
  { native: "ગુજરાતી", english: "Gujarati", code: "gu" },
  { native: "ਪੰਜਾਬੀ", english: "Punjabi", code: "pa" },
  { native: "മലയാളം", english: "Malayalam", code: "ml" },
  { native: "ಕನ್ನಡ", english: "Kannada", code: "kn" },
  { native: "اردو", english: "Urdu", code: "ur" },
  { native: "العربية", english: "Arabic", code: "ar" },
  { native: "فارسی", english: "Persian", code: "fa" },
  { native: "Türkçe", english: "Turkish", code: "tr" },
  { native: "Русский", english: "Russian", code: "ru" },
  { native: "Українська", english: "Ukrainian", code: "uk" },
  { native: "Polski", english: "Polish", code: "pl" },
  { native: "Tiếng Việt", english: "Vietnamese", code: "vi" },
  { native: "ไทย", english: "Thai", code: "th" },
  { native: "Bahasa Indonesia", english: "Indonesian", code: "id" },
  { native: "Kiswahili", english: "Swahili", code: "sw" },
  { native: "සිංහල", english: "Sinhala", code: "si" },
  { native: "O‘zbekcha", english: "Uzbek", code: "uz" }
];

/* Seed content so the clone isn't empty on first run.
   Boards are free-floating on a canvas: each board carries its own x/y
   position (in canvas pixels) so it can be dragged anywhere — under another
   board, beside it, or into open gaps — with no grid or column locking it. */
const SEED = {
  pages: [
    {
      id: "page-home",
      name: "Home",
      boardIds: ["b-apps", "b-productivity", "b-ai", "b-topics"]
    },
    { id: "page-game", name: "Game", boardIds: [] }
  ],
  activePageId: "page-home",
  boards: {
    "b-apps": {
      id: "b-apps", name: "Apps.Google", pageId: "page-home", x: 40, y: 30,
      links: [
        { id: "l1", url: "https://drive.google.com", title: "Google Drive" },
        { id: "l2", url: "https://docs.google.com", title: "Google Docs" },
        { id: "l3", url: "https://sheets.google.com", title: "Google Sheets" },
        { id: "l4", url: "https://slides.google.com", title: "Google Slides" },
        { id: "l5", url: "https://calendar.google.com", title: "Google Calendar" },
        { id: "l6", url: "https://keep.google.com", title: "Google Keep" }
      ]
    },
    "b-productivity": {
      id: "b-productivity", name: "Productivity", pageId: "page-home", x: 360, y: 110,
      links: [
        { id: "l7", url: "https://notion.so", title: "Notion" },
        { id: "l8", url: "https://todoist.com", title: "Todoist" },
        { id: "l9", url: "https://obsidian.md", title: "Obsidian" }
      ]
    },
    "b-ai": {
      id: "b-ai", name: "AI Innovation", pageId: "page-home", x: 680, y: 50,
      links: [
        { id: "l10", url: "https://gemini.google.com", title: "Google Gemini" },
        { id: "l11", url: "https://chat.openai.com", title: "ChatGPT" },
        { id: "l12", url: "https://claude.ai", title: "Claude" },
        { id: "l13", url: "https://perplexity.ai", title: "Perplexity" }
      ]
    },
    "b-topics": {
      id: "b-topics", name: "Topics", pageId: "page-home", x: 1000, y: 130,
      links: [
        { id: "l14", url: "https://scholar.google.com", title: "Google Scholar" },
        { id: "l15", url: "https://khanacademy.org", title: "Khan Academy" },
        { id: "l16", url: "https://coursera.org", title: "Coursera" },
        { id: "l17", url: "https://en.wikipedia.org", title: "Wikipedia" }
      ]
    }
  }
};

/* Partner sites for browsing more wallpapers/animated backgrounds — opened
   in a new tab; the wallpaper gallery link is built at runtime so it always
   points back to whichever copy of the extension is actually installed. */
const ASSET_SOURCES = [
  { name: "Wallpaper Gallery", desc: "Curated static wallpapers, refreshed regularly.", icon: "image", type: "lumilist" },
  { name: "4K Wallpapers", desc: "High-resolution photography and art wallpapers.", icon: "image", url: "https://4kwallpapers.com/" },
  { name: "Animated Backgrounds", desc: "Looping video wallpapers for a livelier tab.", icon: "video", url: "https://motionbgs.com/" }
];

/* Other builds from Ellipsism Industries — add more entries here as they
   ship; each one just needs a name, tagline, short description, and the
   bundled page to open. */
const ELLIPSISM_SHOWCASE = [
  {
    name: "Ellipse",
    tagline: "Personal AI Assistant",
    desc: "A voice-first assistant that listens in your language, sees your screen when asked, and gets real things done on your desktop — email, music, reminders, live research, premium app integrations, and advanced automations.",
    page: "pages/ellipse/index.html"
  }
];

/* First-run walkthrough shown once to new users — Next / Back / Skip. */
const ONBOARDING_STEPS = [
  {
    icon: "welcome",
    title: "Welcome to Ellivance",
    body: "A board-based new tab, built by Ellipsism Industries — the studio also behind Ellipse, a voice-first AI assistant for your desktop. Find more of their work anytime under Settings → More from Ellipsism."
  },
  {
    icon: "boards",
    title: "Everything lives in boards",
    body: "Group your bookmarks into boards, and drag any board anywhere on the page — under another board, beside it, or into open space."
  },
  {
    icon: "bookmarks",
    title: "Bookmarks move freely too",
    body: "Drag a bookmark out of one board and drop it on another to move it there. A quick click still opens the link like normal."
  },
  {
    icon: "style",
    title: "Make it yours",
    body: "Open the wallpaper icon in the corner to set an image or a looping video background, fine-tune colors and blur, and switch between light and dark."
  },
  {
    icon: "search",
    title: "One button, two jobs",
    body: "The search icon in the toolbar also adds boards — click it and choose Search Bookmarks or Add Board."
  }
];
