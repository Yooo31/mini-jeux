// server.js - Serveur Socket.IO Node.js
const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    methods: ['GET', 'POST'],
  },
});

// Store pour les rooms
const rooms = new Map();

// Génère un code de room à 6 caractères
function generateRoomCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

io.on('connection', (socket) => {
  console.log('Client connecté:', socket.id);

  socket.on('room:get', (roomCode) => {
    const room = rooms.get(roomCode);
    if (!room) return;
  
    const player = room.players.find(p => p.id === socket.id);
    if (!player) return;
  
    socket.emit('room:joined', room, player);
  });

  // Créer une room
  socket.on('room:create', (playerName, avatar) => {
    const roomCode = generateRoomCode();
    const player = {
      id: socket.id,
      name: playerName,
      avatar: avatar || undefined,
      isHost: true,
    };

    const room = {
      id: socket.id,
      code: roomCode,
      hostId: socket.id,
      players: [player],
      status: 'waiting',
      currentGame: undefined,
    };

    rooms.set(roomCode, room);
    socket.join(roomCode);
    socket.data.roomCode = roomCode;
    socket.data.player = player;

    socket.emit('room:created', room, player);
    console.log(`Room créée: ${roomCode} par ${playerName}`);
  });

  // Rejoindre une room
  socket.on('room:join', (roomCode, playerName, avatar) => {
    const room = rooms.get(roomCode);

    if (!room) {
      socket.emit('room:error', 'Cette partie n\'existe pas');
      return;
    }

    if (room.status !== 'waiting') {
      socket.emit('room:error', 'Cette partie a déjà commencé');
      return;
    }

    const player = {
      id: socket.id,
      name: playerName,
      avatar: avatar || undefined,
      isHost: false,
    };

    room.players.push(player);
    socket.join(roomCode);
    socket.data.roomCode = roomCode;
    socket.data.player = player;

    socket.emit('room:joined', room, player);
    socket.to(roomCode).emit('player:joined', player);
    io.to(roomCode).emit('room:updated', room);

    console.log(`${playerName} a rejoint la room ${roomCode}`);
  });

  // Quitter une room
  socket.on('room:leave', () => {
    handlePlayerLeave(socket);
  });

  // Démarrer un jeu
  socket.on('game:start', (gameType) => {
    const roomCode = socket.data.roomCode;
    const room = rooms.get(roomCode);

    if (!room || socket.id !== room.hostId) {
      return;
    }

    room.status = 'playing';
    room.currentGame = gameType;

    io.to(roomCode).emit('game:started', gameType);
    io.to(roomCode).emit('room:updated', room);

    console.log(`Jeu ${gameType} démarré dans la room ${roomCode}`);
  });

  // Déconnexion
  socket.on('disconnect', () => {
    console.log('Client déconnecté:', socket.id);
    handlePlayerLeave(socket);
  });

  function handlePlayerLeave(socket) {
    const roomCode = socket.data.roomCode;
    const room = rooms.get(roomCode);

    if (!room) return;

    room.players = room.players.filter((p) => p.id !== socket.id);

    if (room.players.length === 0) {
      rooms.delete(roomCode);
      console.log(`Room ${roomCode} supprimée (vide)`);
    } else {
      // Si l'hôte part, transférer à un autre joueur
      if (room.hostId === socket.id) {
        room.hostId = room.players[0].id;
        room.players[0].isHost = true;
        console.log(`Nouvel hôte: ${room.players[0].name}`);
      }

      io.to(roomCode).emit('player:left', socket.id);
      io.to(roomCode).emit('room:updated', room);
    }

    socket.leave(roomCode);
  }
});

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`Serveur Socket.IO démarré sur le port ${PORT}`);
});