(function () {
  const DEFAULT_SETTINGS = {
    seekSeconds: 1,
    holdHideKey: "Alt",
    chapterToggleKey: "KeyP",
    hideChapters: false
  };

  let settings = { ...DEFAULT_SETTINGS };
  let hideHoldActive = false;

  const style = document.createElement("style");
  style.textContent = `
    html.ytinker-hide-player-ui .html5-video-player .ytp-chrome-bottom,
    html.ytinker-hide-player-ui .html5-video-player .ytp-chrome-top,
    html.ytinker-hide-player-ui .html5-video-player .ytp-gradient-bottom,
    html.ytinker-hide-player-ui .html5-video-player .ytp-gradient-top,
    html.ytinker-hide-player-ui .html5-video-player .ytp-title,
    html.ytinker-hide-player-ui .html5-video-player .ytp-ce-element,
    html.ytinker-hide-player-ui .html5-video-player .ytp-cards-teaser,
    html.ytinker-hide-player-ui .html5-video-player .ytp-player-content,
    html.ytinker-hide-player-ui .html5-video-player .ytp-pause-overlay,
    html.ytinker-hide-player-ui .html5-video-player .ytp-bezel {
      opacity: 0 !important;
      pointer-events: none !important;
      transition: none !important;
    }

    html.ytinker-monolith-progress .html5-video-player .ytp-chapter-title {
      display: none !important;
    }

    /* Keep all chapters level while the native progress bar expands on hover. */
    html.ytinker-monolith-progress .html5-video-player .ytp-chapters-container
      > :is(.ytp-chapter-container, .ytp-chapter-hover-container) {
      transform: none !important;
      bottom: auto !important;
      transition: none !important;
    }

    /* Bridge the desktop player's 4px gaps without resizing its chapter hit targets. */
    html.ytinker-monolith-progress .html5-video-player .ytp-chapters-container
      > :is(.ytp-chapter-container, .ytp-chapter-hover-container)[style*="margin-right: 4px"]:not(:last-child)
      > .ytp-progress-list {
      width: calc(100% + 4px) !important;
    }

    html.ytinker-monolith-progress .html5-video-player .ytp-progress-list,
    html.ytinker-monolith-progress .html5-video-player .ytp-play-progress,
    html.ytinker-monolith-progress .html5-video-player .ytp-load-progress {
      border-radius: 0 !important;
    }
  `;

  function injectStyle() {
    const target = document.documentElement || document.head;
    if (target && !style.isConnected) target.appendChild(style);
  }

  function normalizeSettings(value) {
    const next = { ...DEFAULT_SETTINGS, ...(value || {}) };
    const seconds = Number(next.seekSeconds);
    next.seekSeconds = Number.isFinite(seconds) ? Math.min(60, Math.max(0.1, seconds)) : 1;
    next.holdHideKey = typeof next.holdHideKey === "string" && next.holdHideKey ? next.holdHideKey : "Alt";
    next.chapterToggleKey = typeof next.chapterToggleKey === "string" && next.chapterToggleKey ? next.chapterToggleKey : "KeyP";
    next.hideChapters = Boolean(next.hideChapters);
    return next;
  }

  function isEditableTarget(target) {
    if (!(target instanceof Element)) return false;
    const tag = target.tagName;
    return target.isContentEditable || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  }

  function getVideo() {
    return document.querySelector("video.html5-main-video") || document.querySelector("video");
  }

  function keyMatches(event, configured) {
    if (!configured) return false;
    if (configured === "Alt") return event.key === "Alt" || event.code === "AltLeft" || event.code === "AltRight";
    return event.code === configured || event.key === configured;
  }

  function isSlashShortcut(event) {
    return event.code === "Slash" || event.key === "/";
  }

  function setHoldHidden(active) {
    hideHoldActive = active;
    document.documentElement.classList.toggle("ytinker-hide-player-ui", active);
  }

  function applyChapterMode() {
    document.documentElement.classList.toggle("ytinker-monolith-progress", settings.hideChapters);
  }

  function seekBy(seconds) {
    const video = getVideo();
    if (!video || Number.isNaN(video.duration)) return false;
    const max = Number.isFinite(video.duration) ? video.duration : Number.MAX_SAFE_INTEGER;
    video.currentTime = Math.min(max, Math.max(0, video.currentTime + seconds));
    video.dispatchEvent(new Event("timeupdate", { bubbles: true }));
    return true;
  }

  function onKeyDown(event) {
    if (event.defaultPrevented || isEditableTarget(event.target)) return;

    if (isSlashShortcut(event)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }

    if (event.code === "ArrowLeft" || event.code === "ArrowRight") {
      const direction = event.code === "ArrowLeft" ? -1 : 1;
      if (seekBy(direction * settings.seekSeconds)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      return;
    }

    if (keyMatches(event, settings.holdHideKey)) {
      if (!hideHoldActive) setHoldHidden(true);
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }

    if (!event.repeat && keyMatches(event, settings.chapterToggleKey)) {
      settings.hideChapters = !settings.hideChapters;
      chrome.storage.sync.set({ hideChapters: settings.hideChapters });
      applyChapterMode();
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }

  function onKeyUp(event) {
    if (!hideHoldActive || !keyMatches(event, settings.holdHideKey)) return;
    setHoldHidden(false);
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  injectStyle();
  document.addEventListener("DOMContentLoaded", injectStyle, { once: true });
  chrome.storage.sync.get(DEFAULT_SETTINGS).then((loaded) => {
    settings = normalizeSettings(loaded);
    applyChapterMode();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    const patch = {};
    for (const key of Object.keys(changes)) patch[key] = changes[key].newValue;
    settings = normalizeSettings({ ...settings, ...patch });
    applyChapterMode();
    if (hideHoldActive) setHoldHidden(false);
  });

  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("keyup", onKeyUp, true);
  window.addEventListener("blur", () => setHoldHidden(false), true);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) setHoldHidden(false);
  });
})();
