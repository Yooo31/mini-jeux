// app/game/black-or-white/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { GameProvider, useGame } from "@/contexts/GameContext";
import { useSocket } from "@/contexts/SocketContext";
import { Crown, ArrowLeft, Users } from "lucide-react";
import type { Room, Player } from "@/types";

function BlackOrWhiteGame() {
  const router = useRouter();
  const { socket } = useSocket();
  const { gameState, vote, startGame, nextRound, hasVoted, myVote } = useGame();
  const [room, setRoom] = useState<Room | null>(null);
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null);

  useEffect(() => {
    if (!socket) return;

    // On récupère d'abord le playerId stocké (s'il existe)
    const storedPlayerId = (() => {
      try {
        return localStorage.getItem("playerId");
      } catch {
        return null;
      }
    })();

    // Demander l'état initial (reco / rebinding côté serveur)
    // Envoi room:get si on a le roomCode (on peut l'avoir en localStorage ou via context)
    const storedRoomCode = (() => {
      try {
        return localStorage.getItem("roomCode");
      } catch {
        return null;
      }
    })();

    if (storedRoomCode) {
      socket.emit("room:get", storedRoomCode, storedPlayerId);
    } else {
      // si vous n'avez pas roomCode en localStorage, on suppose que la navigation précédente a fait le job.
      // sinon, le Room page doit set roomCode en localStorage quand on create/join.
    }

    socket.on("room:updated", (updatedRoom: Room) => {
      setRoom(updatedRoom);

      const myId =
        storedPlayerId ||
        (() => {
          try {
            return localStorage.getItem("playerId");
          } catch {
            return socket.id;
          }
        })();

      if (myId) {
        const me = updatedRoom.players.find((p) => p.id === myId);
        if (me) setCurrentPlayer(me);
      }
    });

    // On demande aussi l'état du jeu
    socket.emit("game:get-state");

    // Écoute game:state aussi (par sécurité) — setGameState est dans GameContext,
    // ici on se contente d'écouter room changes
    return () => {
      socket.off("room:updated");
    };
  }, [socket]);

  const isHost = currentPlayer?.isHost ?? false;
  const timeProgress = gameState?.timeLeft
    ? (gameState.timeLeft / 10) * 100
    : 0;

  const handleBackToRoom = () => {
    if (!socket) return;
    socket.emit("game:leave");
    router.back();
  };

  // Écran des règles
  if (!gameState || gameState.status === "rules") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-black text-white p-4">
        <div className="max-w-2xl mx-auto space-y-4">
          <Button
            variant="ghost"
            className="text-white hover:text-white/80"
            onClick={handleBackToRoom}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Retour à la salle
          </Button>

          <Card className="bg-gray-800/50 border-gray-700">
            <CardHeader className="text-center">
              <CardTitle className="text-3xl text-white">
                ⚫ Noir ou Blanc ⚪
              </CardTitle>
              <CardDescription className="text-gray-300">
                Manche {gameState?.round || 1}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <h3 className="text-xl font-bold text-white">
                  📜 Règles du jeu
                </h3>
                <div className="space-y-3 text-gray-300">
                  <p>
                    • Chaque joueur a{" "}
                    <strong className="text-white">10 secondes</strong> pour
                    voter Noir ou Blanc
                  </p>
                  <p>
                    • Si tu ne votes pas :{" "}
                    <strong className="text-red-400">3 gorgées</strong> 🍺
                  </p>
                  <p>
                    • Si tu es dans l'équipe minoritaire :{" "}
                    <strong className="text-orange-400">2 gorgées</strong> 🍺
                  </p>
                  <p>
                    • En cas d'égalité :{" "}
                    <strong className="text-yellow-400">
                      1 gorgée pour tous
                    </strong>{" "}
                    🍺
                  </p>
                  <p>
                    • Si tu gagnes :{" "}
                    <strong className="text-green-400">0 gorgée</strong> 🎉
                  </p>
                </div>
              </div>

              {room && (
                <div className="bg-gray-900/50 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Users className="h-4 w-4 text-gray-400" />
                    <span className="text-sm text-gray-400">
                      Joueurs ({room.players.length})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {room.players.map((player) => (
                      <Badge
                        key={player.id}
                        variant="secondary"
                        className="gap-1"
                      >
                        {player.name}
                        {player.isHost && (
                          <Crown className="h-3 w-3 text-yellow-500" />
                        )}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {isHost ? (
                <Button
                  size="lg"
                  className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
                  onClick={startGame}
                >
                  🎮 Lancer la manche
                </Button>
              ) : (
                <div className="text-center py-4">
                  <p className="text-gray-400">
                    En attente que l'hôte lance la manche...
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Écran de vote
  if (gameState.status === "playing" && gameState.isVotingActive) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-black text-white p-4 flex items-center justify-center">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold">Manche {gameState.round}</h2>
            <p className="text-gray-400">Choisis ta couleur !</p>
          </div>

          {/* Timer */}
          <Card className="bg-gray-800/50 border-gray-700">
            <CardContent className="pt-6 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-400">Temps restant</span>
                <span className="text-2xl font-bold text-white">
                  {gameState.timeLeft}s
                </span>
              </div>
              <Progress value={timeProgress} className="h-2" />
            </CardContent>
          </Card>

          {/* Boutons de vote */}
          {!hasVoted ? (
            <div className="grid grid-cols-2 gap-4">
              <Button
                size="lg"
                className="h-32 text-xl font-bold bg-white text-black hover:bg-gray-200 border-4 border-white"
                onClick={() => vote("white")}
              >
                ⚪ Blanc
              </Button>
              <Button
                size="lg"
                className="h-32 text-xl font-bold bg-black text-white hover:bg-gray-900 border-4 border-gray-700"
                onClick={() => vote("black")}
              >
                ⚫ Noir
              </Button>
            </div>
          ) : (
            <Card className="bg-gradient-to-r from-green-900/50 to-green-800/50 border-green-700">
              <CardContent className="pt-6 text-center">
                <p className="text-xl font-bold mb-2">✓ Vote enregistré</p>
                <p className="text-gray-300">
                  Tu as voté : {myVote === "black" ? "⚫ Noir" : "⚪ Blanc"}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Joueurs ayant voté */}
          <Card className="bg-gray-800/50 border-gray-700">
            <CardContent className="pt-6">
              <p className="text-sm text-gray-400 mb-2">
                {gameState.votes.filter((v) => v.choice !== null).length} /{" "}
                {gameState.votes.length} ont voté
              </p>
              <div className="flex flex-wrap gap-2">
                {gameState.votes.map((vote) => (
                  <Badge
                    key={vote.playerId}
                    variant={vote.choice ? "default" : "outline"}
                    className={vote.choice ? "bg-green-600" : "bg-gray-700"}
                  >
                    {vote.playerName} {vote.choice && "✓"}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Écran des résultats
  if (gameState.status === "results") {
    const blackVotes = gameState.votes.filter((v) => v.choice === "black");
    const whiteVotes = gameState.votes.filter((v) => v.choice === "white");
    const noVotes = gameState.votes.filter((v) => v.choice === null);
    const isEqual =
      blackVotes.length === whiteVotes.length && noVotes.length === 0;

    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-black text-white p-4">
        <div className="max-w-2xl mx-auto space-y-4">
          <Card className="bg-gray-800/50 border-gray-700">
            <CardHeader className="text-center">
              <CardTitle className="text-3xl">
                🏆 Résultats - Manche {gameState.round}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Statistiques */}
              <div className="grid grid-cols-3 gap-4">
                <Card className="bg-black border-gray-700">
                  <CardContent className="pt-6 text-center">
                    <p className="text-4xl font-bold">⚫</p>
                    <p className="text-2xl font-bold mt-2">
                      {blackVotes.length}
                    </p>
                    <p className="text-sm text-gray-400">Noir</p>
                  </CardContent>
                </Card>
                <Card className="bg-white border-gray-300">
                  <CardContent className="pt-6 text-center">
                    <p className="text-4xl font-bold">⚪</p>
                    <p className="text-2xl font-bold mt-2 text-black">
                      {whiteVotes.length}
                    </p>
                    <p className="text-sm text-gray-600">Blanc</p>
                  </CardContent>
                </Card>
                <Card className="bg-red-900/50 border-red-700">
                  <CardContent className="pt-6 text-center">
                    <p className="text-4xl font-bold">❌</p>
                    <p className="text-2xl font-bold mt-2">{noVotes.length}</p>
                    <p className="text-sm text-gray-400">Absent</p>
                  </CardContent>
                </Card>
              </div>

              {/* Message résultat */}
              {isEqual && (
                <Card className="bg-yellow-900/30 border-yellow-700">
                  <CardContent className="pt-4 text-center">
                    <p className="text-xl font-bold">🤝 Égalité parfaite !</p>
                    <p className="text-yellow-300">
                      Tout le monde boit 1 gorgée
                    </p>
                  </CardContent>
                </Card>
              )}

              {/* Liste des résultats */}
              <div className="space-y-2">
                <h3 className="text-lg font-bold mb-3">📊 Détails</h3>
                {gameState.votes.map((vote) => (
                  <Card
                    key={vote.playerId}
                    className={`${
                      vote.sips === 0
                        ? "bg-green-900/30 border-green-700"
                        : vote.sips >= 3
                        ? "bg-red-900/30 border-red-700"
                        : "bg-orange-900/30 border-orange-700"
                    }`}
                  >
                    <CardContent className="py-3 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">
                          {vote.choice === "black"
                            ? "⚫"
                            : vote.choice === "white"
                            ? "⚪"
                            : "❌"}
                        </span>
                        <div>
                          <p className="font-bold">{vote.playerName}</p>
                          <p className="text-sm text-gray-400">
                            {vote.choice
                              ? `Équipe ${
                                  vote.choice === "black" ? "Noir" : "Blanc"
                                }`
                              : "N'a pas voté"}
                          </p>
                        </div>
                      </div>
                      <Badge
                        variant={vote.sips === 0 ? "default" : "destructive"}
                        className={vote.sips === 0 ? "bg-green-600" : ""}
                      >
                        {vote.sips === 0
                          ? "🎉 Gagnant"
                          : `🍺 ${vote.sips} gorgée${vote.sips > 1 ? "s" : ""}`}
                      </Badge>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {isHost && (
                <Button
                  size="lg"
                  className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
                  onClick={nextRound}
                >
                  ▶️ Manche suivante
                </Button>
              )}

              {!isHost && (
                <p className="text-center text-gray-400 py-2">
                  En attente que l'hôte lance la prochaine manche...
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return null;
}

export default function BlackOrWhitePage() {
  return (
    <GameProvider>
      <BlackOrWhiteGame />
    </GameProvider>
  );
}
