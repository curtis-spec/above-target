# Above Target
Study studio for the PMP® exam. A static, installable web app (PWA): no build step, no server.

- `index.html`, `css/`, `js/` — the app
- `sw.js`, `manifest.webmanifest`, `icons/` — offline + install
- Progress lives in each browser's localStorage; My Library files live in IndexedDB on the device. Backups export to a JSON file.

Deploy: import this repo in Vercel (framework preset: Other, no build command, output directory: root).

Not affiliated with or endorsed by PMI. PMI, PMP and PMBOK are registered marks of the Project Management Institute, Inc.
