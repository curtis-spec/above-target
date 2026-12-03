# Above Target
Study studio for the PMP® exam. A static, installable web app (PWA): no build step, no server.

- `index.html`, `css/`, `js/` — the app
- `sw.js`, `manifest.webmanifest`, `icons/` — offline + install
- Progress lives in each browser's localStorage; My Library files live in IndexedDB on the device. Backups export to a JSON file.

Deploy: import this repo in Vercel (framework preset: Other, no build command, output directory: root).

Not affiliated with or endorsed by PMI. PMI, PMP and PMBOK are registered marks of the Project Management Institute, Inc.

## Security and privacy
- No server, no accounts, no tracking. Progress lives in localStorage; My Library files in IndexedDB on the device.
- Score reports are read on the device with self-hosted copies of PDF.js (Apache-2.0) and Tesseract.js (Apache-2.0) in `vendor/` — files never leave the device.
- Strict Content-Security-Policy (see `vercel.json`): scripts only from this site, no inline script, no outside connections except Google Fonts.
- Anything loaded from a backup file or typed into Customize is cleaned (`deepClean` in `js/overrides.js`) so it can't become markup, script or an unsafe link.
