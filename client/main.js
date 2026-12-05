// Starts the page: the game logic (core) plus one look. To try another look: add ?look=<folder name>.
// The laptop picks the look (the one asked for, or DEFAULT_LOOK in shared/config.js) and writes it into the page.
import { createApp } from '/core/app.js';

const look = document.documentElement.dataset.look;

const { mount } = await import(`/look/${look}/look.js`);
const app = createApp();
mount(document.getElementById('app'), app);
window.__tz = app; // a handle for the checks (npm run play, npm run perf) and for debugging
