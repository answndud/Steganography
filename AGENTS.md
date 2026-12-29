# Repository Guidelines

## Project Structure & Module Organization
- `index.html` contains the full app (HTML, CSS, and vanilla JS in one file). Keep UI, styles, and logic together unless a refactor is explicitly requested.
- `README.md` is the user-facing overview, while `TECHNICAL.md` holds deeper implementation notes.
- `tests/check.mjs` runs the marked `<stego-core>` block of `index.html` on its own; keep that block free of DOM access.
- There are no separate assets; images and files are loaded by users at runtime.

## Build, Test, and Development Commands
- No build step or bundler is used. Open `index.html` directly in a browser for local development.
- For local static hosting (recommended for file API behavior):
  - `python3 -m http.server 8000` and visit `http://localhost:8000`.
- Run `node tests/check.mjs` after every change (no dependencies).

## Coding Style & Naming Conventions
- Indentation: 4 spaces in HTML/CSS/JS, matching the existing file.
- JavaScript: use `camelCase` for functions/variables (`encodeDataInImage`), `UPPER_SNAKE_CASE` for constants (`DELIMITER`, `HEADER_LENGTH`).
- Keep user-facing strings in Korean to match the current UI.
- CryptoJS is loaded from a CDN only to open photos made by v1. Avoid adding new dependencies without a clear need.

## Testing Guidelines
- The automated check covers the storage format; `tests/legacy-payloads.json` holds real output of the previous version and must keep opening.
- Also test the interface by hand: encode a short message, download the PNG, then decode it with the same key.
- Validate error paths: wrong key, oversized message, and unsupported file types.

## Commit & Pull Request Guidelines
- Git history has only an initial commit, so no established message convention exists yet.
- Prefer concise commit messages (e.g., "Add decode error handling").
- PRs should include: a short summary, before/after screenshots for UI changes, and steps to verify (commands or manual flows).

## Security & Configuration Notes
- Encryption and steganography run client-side only; do not add server calls that transmit images or secrets.
- If you change encryption, update both `README.md` and `TECHNICAL.md` to keep documentation aligned.
