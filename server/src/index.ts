import express from 'express';
import http from 'http';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { Server } from 'socket.io';
import { registerSocketEvents } from './socket/events';
import { Game } from './game/Game';

const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = process.env.HOST || '127.0.0.1';
const CLIENT_DIST_PATH = path.resolve(__dirname, '..', '..', 'client', 'dist');
const CLIENT_INDEX_PATH = path.join(CLIENT_DIST_PATH, 'index.html');

const app = express();
app.use(cors());
app.get('/health', (_req, res) => res.send('ok'));

const hasClientBuild = fs.existsSync(CLIENT_INDEX_PATH);

if (hasClientBuild) {
  // Serve the built client so hitting "/" renders the app instead of a 404.
  app.use(express.static(CLIENT_DIST_PATH));
  app.get(/^\/(?!socket\.io\/).*/, (_req, res) => res.sendFile(CLIENT_INDEX_PATH));
} else {
  // Helpful hint when the client hasn't been built yet.
  app.get('/', (_req, res) =>
    res
      .status(200)
      .send('Client bundle not found. Run "npm run build" inside the client/ folder.'),
  );
  console.warn(`Client build not found at ${CLIENT_INDEX_PATH}. Serving API/socket only.`);
}

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
  },
});

const game = new Game();

io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);
  registerSocketEvents(io, socket, game);
  // Send initial state on connect
  socket.emit('state_update', game.state);
});

server.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
