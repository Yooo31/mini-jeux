// server.js - Serveur Socket.IO Node.js avec logique de jeu
const express = require("express");
const { createServer } = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();
app.use(cors());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    methods: ["GET", "POST"],
  },
});

// Store pour les rooms et les états de jeu
const rooms = new Map();
const gameStates = new Map();

// Génère un code de room à 6 caractères
function generateRoomCode() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

// Initialise l'état du jeu Noir ou Blanc
function initBlackOrWhiteGame(roomCode, players) {
  return {
    status: "rules",
    round: 1,
    votes: players.map((p) => ({
      playerId: p.id,
      playerName: p.name,
      choice: null,
      sips: 0,
    })),
    timeLeft: 10,
    isVotingActive: false,
  };
}

// Calcule les résultats du vote
function calculateResults(gameState) {
  const votes = gameState.votes;
  const blackVotes = votes.filter((v) => v.choice === "black");
  const whiteVotes = votes.filter((v) => v.choice === "white");
  const noVotes = votes.filter((v) => v.choice === null);

  // Ceux qui n'ont pas voté = 3 gorgées
  noVotes.forEach((vote) => {
    vote.sips = 3;
  });

  // Égalité = 1 gorgée pour tous (sauf ceux qui n'ont pas voté)
  if (blackVotes.length === whiteVotes.length && noVotes.length === 0) {
    votes.forEach((vote) => {
      if (vote.choice !== null) {
        vote.sips = 1;
      }
    });
  } else {
    // Minorité = 2 gorgées, majorité = 0 gorgée
    const isBlackMinority =
      blackVotes.length < whiteVotes.length && blackVotes.length > 0;
    const isWhiteMinority =
      whiteVotes.length < blackVotes.length && whiteVotes.length > 0;

    votes.forEach((vote) => {
      if (vote.choice === null) return; // Déjà géré

      if (
        (vote.choice === "black" && isBlackMinority) ||
        (vote.choice === "white" && isWhiteMinority)
      ) {
        vote.sips = 2;
      } else if (vote.choice !== null) {
        vote.sips = 0;
      }
    });
  }

  return votes;
}

io.on("connection", (socket) => {
  console.log("Client connecté:", socket.id);

  // --- (dans ton server.js, modifications des handlers)

  // Récupérer une room existante (pour reconnexion)
  // On accepte (roomCode, playerId?) ; si playerId fourni -> on réassocie le player au socket actuel
  socket.on("room:get", (roomCode, playerId) => {
    const room = rooms.get(roomCode);
    if (!room) return;

    // Si on a un playerId envoyé (persisté côté client) : on tente la reconnexion
    if (playerId) {
      const player = room.players.find((p) => p.id === playerId);
      if (player) {
        // Mettre à jour l'id du player avec le socket actuel (reconnexion)
        player.id = socket.id;
        // si c'était l'hôte, mettre à jour hostId
        if (room.hostId === playerId) {
          room.hostId = socket.id;
        }
        socket.data.roomCode = roomCode;
        socket.data.player = player;
        socket.join(roomCode);

        // envoyer au client la confirmation et son player info (pour stockage local)
        socket.emit("room:joined", room, player);
        socket.emit("player:info", {
          playerId: player.id,
          roomCode: room.code,
        });
        // on notifie tout le monde de la mise à jour
        io.to(roomCode).emit("room:updated", room);
        const gameState = gameStates.get(roomCode) || null;
        io.to(roomCode).emit("game:state", gameState);
        return;
      }
    }

    // Sinon, essayer de trouver le player via socket.id (cas normal)
    const player = room.players.find((p) => p.id === socket.id);
    if (player) {
      socket.data.roomCode = roomCode;
      socket.data.player = player;
      socket.join(roomCode);
      socket.emit("room:joined", room, player);
      socket.emit("player:info", { playerId: player.id, roomCode: room.code });
      io.to(roomCode).emit("room:updated", room);
      const gameState = gameStates.get(roomCode) || null;
      io.to(roomCode).emit("game:state", gameState);
      return;
    }

    // si aucun player trouvé, renvoyer la room sans player (client décidera)
    socket.emit("room:joined", room, null);
    const gameState = gameStates.get(roomCode) || null;
    socket.emit("game:state", gameState);
  });

  // Créer une room
  socket.on("room:create", (playerName, avatar) => {
    const roomCode = generateRoomCode();

    // On génère un player initial lié au socket actuel.
    // Important : on conserve l'id (socket.id) et on l'envoie au client pour stocker en local.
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
      status: "waiting",
      currentGame: undefined,
    };

    rooms.set(roomCode, room);
    socket.join(roomCode);
    socket.data.roomCode = roomCode;
    socket.data.player = player;

    // envoyer au créateur
    socket.emit("room:created", room, player);

    // ESSENTIEL : transmettre l'info du player (pour stocker playerId côté client)
    socket.emit("player:info", { playerId: player.id, roomCode: room.code });

    // envoyer la room mise à jour à tout le monde et l'état du jeu (null)
    io.to(roomCode).emit("room:updated", room);
    io.to(roomCode).emit("game:state", null);

    console.log(`Room créée: ${roomCode} par ${playerName}`);
  });

  // Rejoindre une room
  socket.on("room:join", (roomCode, playerName, avatar) => {
    const room = rooms.get(roomCode);

    if (!room) {
      socket.emit("room:error", "Cette partie n'existe pas");
      return;
    }

    if (room.status !== "waiting") {
      socket.emit("room:error", "Cette partie a déjà commencé");
      return;
    }

    // On crée un player avec id = socket.id (id temporaire/persisté envoyé ensuite)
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

    // envoyer au joueur qui vient de rejoindre : room + player
    socket.emit("room:joined", room, player);

    // INFO importante à stocker côté client
    socket.emit("player:info", { playerId: player.id, roomCode: room.code });

    // informer les autres joueurs
    socket.to(roomCode).emit("player:joined", player);

    // envoyer la room mise à jour et l'état du jeu à tout le monde
    io.to(roomCode).emit("room:updated", room);
    const gameState = gameStates.get(roomCode) || null;
    io.to(roomCode).emit("game:state", gameState);

    console.log(`${playerName} a rejoint la room ${roomCode}`);
  });

  // Quitter une room
  socket.on("room:leave", () => {
    handlePlayerLeave(socket);
  });

  // Démarrer un jeu
  socket.on("game:start", (gameType) => {
    const roomCode = socket.data.roomCode;
    const room = rooms.get(roomCode);

    if (!room || socket.id !== room.hostId) {
      return;
    }

    room.status = "playing";
    room.currentGame = gameType;

    // Initialiser l'état du jeu si c'est "Noir ou Blanc"
    if (gameType === "game1") {
      const gameState = initBlackOrWhiteGame(roomCode, room.players);
      gameStates.set(roomCode, gameState);
    }

    io.to(roomCode).emit("game:started", gameType);
    io.to(roomCode).emit("room:updated", room);

    console.log(`Jeu ${gameType} démarré dans la room ${roomCode}`);
  });

  // === LOGIQUE JEU NOIR OU BLANC ===

  // Récupérer l'état du jeu
  socket.on("game:get-state", () => {
    const roomCode = socket.data.roomCode;
    const gameState = gameStates.get(roomCode);

    if (gameState) {
      socket.emit("game:state", gameState);
    }
  });

  // Lancer une manche
  socket.on("game:start-round", () => {
    const roomCode = socket.data.roomCode;
    const room = rooms.get(roomCode);
    const gameState = gameStates.get(roomCode);

    if (!room || !gameState || socket.id !== room.hostId) {
      return;
    }

    // Reset les votes
    gameState.votes = gameState.votes.map((v) => ({
      ...v,
      choice: null,
      sips: 0,
    }));

    gameState.status = "playing";
    gameState.isVotingActive = true;
    gameState.timeLeft = 10;

    io.to(roomCode).emit("game:state", gameState);

    // Décompte
    const timer = setInterval(() => {
      gameState.timeLeft--;
      io.to(roomCode).emit("game:state", gameState);

      if (gameState.timeLeft <= 0) {
        clearInterval(timer);
        gameState.isVotingActive = false;
        gameState.status = "results";

        // Calculer les résultats
        const results = calculateResults(gameState);
        gameState.votes = results;

        io.to(roomCode).emit("game:state", gameState);
      }
    }, 1000);
  });

  // Enregistrer un vote
  socket.on("game:vote", (choice) => {
    const roomCode = socket.data.roomCode;
    const gameState = gameStates.get(roomCode);

    if (!gameState || !gameState.isVotingActive) {
      return;
    }

    const vote = gameState.votes.find((v) => v.playerId === socket.id);
    if (vote && vote.choice === null) {
      vote.choice = choice;
      io.to(roomCode).emit("game:state", gameState);
      console.log(`${vote.playerName} a voté ${choice}`);
    }
  });

  // Manche suivante
  socket.on("game:next-round", () => {
    const roomCode = socket.data.roomCode;
    const room = rooms.get(roomCode);
    const gameState = gameStates.get(roomCode);

    if (!room || !gameState || socket.id !== room.hostId) {
      return;
    }

    gameState.round++;
    gameState.status = "rules";
    gameState.timeLeft = 10;
    gameState.isVotingActive = false;
    gameState.votes = gameState.votes.map((v) => ({
      ...v,
      choice: null,
      sips: 0,
    }));

    io.to(roomCode).emit("game:state", gameState);
  });

  // Quitter le jeu
  socket.on("game:leave", () => {
    const roomCode = socket.data.roomCode;
    const room = rooms.get(roomCode);

    if (room) {
      room.status = "waiting";
      room.currentGame = undefined;
      gameStates.delete(roomCode);
      io.to(roomCode).emit("room:updated", room);
    }
  });

  // Déconnexion
  socket.on("disconnect", () => {
    console.log("Client déconnecté:", socket.id);
    handlePlayerLeave(socket);
  });

  function handlePlayerLeave(socket) {
    const roomCode = socket.data.roomCode;
    const room = rooms.get(roomCode);

    if (!room) return;

    room.players = room.players.filter((p) => p.id !== socket.id);

    if (room.players.length === 0) {
      rooms.delete(roomCode);
      gameStates.delete(roomCode);
      console.log(`Room ${roomCode} supprimée (vide)`);
    } else {
      // Si l'hôte part, transférer à un autre joueur
      if (room.hostId === socket.id) {
        room.hostId = room.players[0].id;
        room.players[0].isHost = true;
        console.log(`Nouvel hôte: ${room.players[0].name}`);
      }

      // Mettre à jour l'état du jeu si nécessaire
      const gameState = gameStates.get(roomCode);
      if (gameState) {
        gameState.votes = gameState.votes.filter(
          (v) => v.playerId !== socket.id
        );
        io.to(roomCode).emit("game:state", gameState);
      }

      io.to(roomCode).emit("player:left", socket.id);
      io.to(roomCode).emit("room:updated", room);
    }

    socket.leave(roomCode);
  }
});

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`Serveur Socket.IO démarré sur le port ${PORT}`);
});
