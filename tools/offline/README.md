# Offline kit for all of Arnan's sites
After one visit online, a site opens with no internet. Three files work together: `gensw.mjs` (run it), `sw.tpl.js`, `pwa.js`.

    node gensw.mjs <site folder>      # the folder that holds index.html

Run it as the LAST step after any change to a site, then commit. It writes `sw.js` and `js/pwa.js` and links them in every page.
Sites with `npm run build` do this by themselves (kit copied to `tools/offline/`).
- Saved on the first visit: pages, code, fonts, pictures (phone sizes on phones), documents.
- Saved when viewed: films and comics. On Wi-Fi or a computer they are saved ahead when they total under 30 MB.
- Nothing extra is saved in data-saver mode or on 2G.
- Online, pages and code always come from the internet, so nobody stays on an old version.
Tests: `test.mjs` (visit once, cut the server, reopen, scroll), `update.mjs` (old version, new version, offline again), `serve.mjs` (behaves like Vercel).
