// Starts the page: the game logic (core) plus one look. To try another look: add ?look=<folder name>.
import { createApp } from '/core/app.js';

const DEFAULT_LOOK = 'plain';
const asked = new URLSearchParams(location.search).get('look');
const look = asked && /^[a-z0-9-]+$/.test(asked) ? asked : DEFAULT_LOOK;

const { mount } = await import(`/look/${look}/look.js`);
const app = createApp();
mount(document.getElementById('app'), app);
window.__tz = app; // a handle for the checks (npm run play, npm run perf) and for debugging
