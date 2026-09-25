(function () {
  const DEFAULT_SETTINGS = {
    seekSeconds: 1,
    holdHideKey: "Alt",
    chapterToggleKey: "KeyP",
    hideChapters: false
  };

  let settings = { ...DEFAULT_SETTINGS };
  let hideHoldActive = false;
  let chapterObserver = null;
  let chapterNormalizeQueued = false;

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

    html.ytinker-monolith-progress .html5-video-player .ytp-chapter-title,
    html.ytinker-monolith-progress .html5-video-player .ytp-chapter-container:not(:first-child),
    html.ytinker-monolith-progress .html5-video-player .ytp-chapter-hover-container:not(:first-child) {
      display: none !important;
    }

    html.ytinker-monolith-progress .html5-video-player .ytp-chapter-container:first-child,
    html.ytinker-monolith-progress .html5-video-player .ytp-chapter-hover-container:first-child {
      width: 100% !important;
      margin-left: 0 !important;
      margin-right: 0 !important;
      border-radius: 0 !important;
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
    if (settings.hideChapters) {
      startChapterObserver();
      queueChapterNormalize();
    } else {
      stopChapterObserver();
      restoreChapterWidths();
    }
  }

  function getChapterNodes() {
    return Array.from(document.querySelectorAll(".html5-video-player .ytp-chapter-container, .html5-video-player .ytp-chapter-hover-container"));
  }

  function queueChapterNormalize() {
    if (chapterNormalizeQueued) return;
    chapterNormalizeQueued = true;
    requestAnimationFrame(() => {
      chapterNormalizeQueued = false;
      if (!settings.hideChapters) return;
      const nodes = getChapterNodes();
      nodes.forEach((node, index) => {
        if (!Object.prototype.hasOwnProperty.call(node.dataset, "ytinkerOriginalStyle")) {
          node.dataset.ytinkerOriginalStyle = node.getAttribute("style") || "";
        }
        if (index === 0) {
          node.style.setProperty("width", "100%", "important");
          node.style.setProperty("margin-left", "0", "important");
          node.style.setProperty("margin-right", "0", "important");
        } else {
          node.style.setProperty("display", "none", "important");
        }
      });
    });
  }

  function restoreChapterWidths() {
    getChapterNodes().forEach((node) => {
      if (!Object.prototype.hasOwnProperty.call(node.dataset, "ytinkerOriginalStyle")) return;
      node.setAttribute("style", node.dataset.ytinkerOriginalStyle);
      delete node.dataset.ytinkerOriginalStyle;
    });
  }

  function startChapterObserver() {
    if (chapterObserver) return;
    chapterObserver = new MutationObserver(queueChapterNormalize);
    const root = document.documentElement || document.body;
    if (root) chapterObserver.observe(root, { childList: true, subtree: true });
  }

  function stopChapterObserver() {
    if (!chapterObserver) return;
    chapterObserver.disconnect();
    chapterObserver = null;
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
