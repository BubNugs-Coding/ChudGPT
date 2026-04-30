# ChudGPT (Gemini + GH Pages)

Satirical parody chatbot as a fully static site. Users provide their own Gemini API key in the UI.

## Project layout

- `site/`: static frontend (host this on GitHub Pages)
- `worker/`: optional backend from earlier iteration (not required for Pages deploy)

## 1) Local testing (no backend needed)

Open `site/index.html` in a browser.

1. Paste your Gemini API key into the "Paste your Gemini API key" field.
2. Click "Save Key".
3. The key is stored in browser `localStorage` and used for requests from that browser only.
4. Click "Clear" any time to remove it.

## 2) Publish on GitHub Pages

- Push repo to GitHub.
- Configure Pages to serve from `site/` folder.
- No backend deploy required.

## Notes

- This is a client-side app: user API keys are visible to that user's browser session.
- Never hardcode API keys in source files.
- `.gitignore` excludes `.dev.vars` and `.env*`.
