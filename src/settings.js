const DEFAULT_SETTINGS = {
  seekSeconds: 1,
  holdHideKey: "Alt",
  chapterToggleKey: "KeyP",
  hideChapters: false
};

const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS);

function normalizeSettings(value) {
  const settings = { ...DEFAULT_SETTINGS, ...(value || {}) };
  const seconds = Number(settings.seekSeconds);
  settings.seekSeconds = Number.isFinite(seconds) ? Math.min(60, Math.max(0.1, seconds)) : 1;
  settings.holdHideKey = typeof settings.holdHideKey === "string" && settings.holdHideKey
    ? settings.holdHideKey
    : DEFAULT_SETTINGS.holdHideKey;
  settings.chapterToggleKey = typeof settings.chapterToggleKey === "string" && settings.chapterToggleKey
    ? settings.chapterToggleKey
    : DEFAULT_SETTINGS.chapterToggleKey;
  settings.hideChapters = Boolean(settings.hideChapters);
  return settings;
}

function loadSettings() {
  return chrome.storage.sync.get(DEFAULT_SETTINGS).then(normalizeSettings);
}

function saveSettings(partial) {
  return chrome.storage.sync.set(normalizeSettings(partial));
}
