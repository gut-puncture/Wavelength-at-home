import express from 'express';
import http from 'http';
import cors from 'cors';
import { Server } from 'socket.io';
import { registerSocketEvents } from './socket/events';
import { Game } from './game/Game';

const PORT = parseInt(process.env.PORT || '3000', 10);

const app = express();
app.use(cors());
app.get('/health', (_req, res) => res.send('ok'));

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
  },
});

const game = new Game();

io.on('connection', (socket) => {
  registerSocketEvents(io, socket, game);
  // Send initial state on connect
  socket.emit('state_update', game.state);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server listening on http://0.0.0.0:${PORT}`);
});
