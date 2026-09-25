# YTinker

A tiny Manifest V3 Chrome extension for tinkering with YouTube.

## Features

- Arrow keys seek by `1s` by default instead of YouTube's standard `5s`.
- The seek interval is adjustable from the extension popup.
- Hold `Alt / Option` by default to immediately hide the YouTube player UI; release to show it again.
- Toggle a classic monolith progress bar with `P` by default.
- Disable YouTube's default `/` shortcut outside text fields.
- Shortcuts are stored as physical `KeyboardEvent.code` values where possible, so letter shortcuts survive keyboard layout changes.
- Popup favicon uses vendored `@zenberry/quico` with `<quico>Y</quico>`.

## Load In Chrome

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Click `Load unpacked`.
4. Select this folder.

## Notes

The extension only requests `storage` permission and only runs on YouTube pages.
