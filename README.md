# Web TTS Reader — Arch Linux

Reads newly generated responses rendered in **Claude.ai and ChatGPT** and sends their text to a local TTS API. It reads the page itself: it does not call either provider's API, consume Claude/OpenAI tokens, take screenshots, or use OCR.

## Install
1. For PipeWire playback: `sudo pacman -S pipewire-pulse`
2. Extract ZIP, then run `chmod +x install-arch.sh && ./install-arch.sh`
3. Start the local API: `~/.local/bin/claude-web-tts` (keep it running)
4. In Chrome/Chromium visit `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select this package's `extension/` folder.
5. Refresh `https://claude.ai` or `https://chatgpt.com`. Newly generated assistant responses should be read aloud. Existing history is intentionally not spoken on startup.

The extension recognizes ChatGPT assistant messages via `data-message-author-role="assistant"` and Claude's rendered response elements. Website markup is not a stable public API, so a future site redesign may require updating `extension/content.js`.

## Controls and settings
- Use the extension popup to pause/resume reading and check whether the local API is online.
- Optional Hugging Face token: `HF_TOKEN="hf_..." ~/.local/bin/claude-web-tts`
- Optional variables: `TTS_SPACE`, `TTS_LANG`, `TTS_STYLE`, `TTS_MAX_CHARS`.

The local API listens only on `127.0.0.1:8765`. Playback requires one of `pipewire-pulse` (`paplay`), `ffmpeg` (`ffplay`), or `alsa-utils` (`aplay`).

## Notes
- The extension reads only newly rendered assistant output after it has loaded; it does not replay the existing conversation.
- This works in Chrome/Chromium. It does not directly inspect the native ChatGPT desktop app's internal UI; use ChatGPT in a supported browser tab.
- The extension and local API are separate: keep the API process running while using either website.
