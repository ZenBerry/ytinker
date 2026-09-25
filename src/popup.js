(function () {
  if (window.Quico) {
    window.Quico.configure({
      loadRoboto: false,
      fontFamily: 'Arial, "Helvetica Neue", sans-serif'
    });
  }

  const seekInput = document.getElementById("seekSeconds");
  const hideChaptersInput = document.getElementById("hideChapters");
  const holdButton = document.getElementById("holdHideKey");
  const chapterButton = document.getElementById("chapterToggleKey");
  const status = document.getElementById("status");
  let settings = { ...DEFAULT_SETTINGS };
  let recordingTarget = null;
  let statusTimer = 0;

  const labels = {
    Alt: "Alt / Option",
    ArrowLeft: "Left arrow",
    ArrowRight: "Right arrow",
    Space: "Space",
    Escape: "Escape",
    Enter: "Enter",
    Backspace: "Backspace",
    Tab: "Tab"
  };

  function labelFor(code) {
    if (labels[code]) return labels[code];
    if (/^Key[A-Z]$/.test(code)) return code.slice(3);
    if (/^Digit[0-9]$/.test(code)) return code.slice(5);
    if (/^(Alt|Control|Shift|Meta)(Left|Right)$/.test(code)) {
      return code.replace("Left", " left").replace("Right", " right");
    }
    return code || "Unset";
  }

  function flash(message) {
    clearTimeout(statusTimer);
    status.textContent = message;
    statusTimer = setTimeout(() => {
      status.textContent = "";
    }, 1200);
  }

  function render() {
    seekInput.value = settings.seekSeconds;
    hideChaptersInput.checked = settings.hideChapters;
    holdButton.textContent = recordingTarget === "holdHideKey" ? "Press a key" : labelFor(settings.holdHideKey);
    chapterButton.textContent = recordingTarget === "chapterToggleKey" ? "Press a key" : labelFor(settings.chapterToggleKey);
    holdButton.classList.toggle("recording", recordingTarget === "holdHideKey");
    chapterButton.classList.toggle("recording", recordingTarget === "chapterToggleKey");
  }

  async function persist(partial) {
    settings = normalizeSettings({ ...settings, ...partial });
    await chrome.storage.sync.set(settings);
    render();
    flash("Saved");
  }

  function startRecording(key) {
    recordingTarget = recordingTarget === key ? null : key;
    render();
  }

  seekInput.addEventListener("change", () => {
    persist({ seekSeconds: seekInput.value });
  });

  seekInput.addEventListener("input", () => {
    settings.seekSeconds = seekInput.value;
  });

  hideChaptersInput.addEventListener("change", () => {
    persist({ hideChapters: hideChaptersInput.checked });
  });

  holdButton.addEventListener("click", () => startRecording("holdHideKey"));
  chapterButton.addEventListener("click", () => startRecording("chapterToggleKey"));

  window.addEventListener("keydown", (event) => {
    if (!recordingTarget) return;
    event.preventDefault();
    event.stopPropagation();

    const code = event.key === "Alt" ? "Alt" : event.code || event.key;
    persist({ [recordingTarget]: code });
    recordingTarget = null;
  }, true);

  loadSettings().then((loaded) => {
    settings = loaded;
    render();
  });
})();
