// app/room/[code]/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/Avatar";
import { useSocket } from "@/contexts/SocketContext";
import { Copy, Crown, Users, LogOut, Gamepad2 } from "lucide-react";
import type { Room, Player, GameType } from "@/types";

export default function RoomPage() {
  const params = useParams();
  const router = useRouter();
  const { socket, isConnected } = useSocket();
  const [room, setRoom] = useState<Room | null>(null);
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null);

  const roomCode = params.code as string;

  useEffect(() => {
    if (!socket || !isConnected) return;

    // récupère stored id depuis localStorage via context helper ou directement
    const storedId = (() => {
      try {
        return localStorage.getItem("playerId");
      } catch (e) {
        return null;
      }
    })();

    socket.emit("room:get", roomCode, storedId);

    socket.on("room:created", (createdRoom: Room, player: Player) => {
      setRoom(createdRoom);
      setCurrentPlayer(player);
    });

    socket.on("room:joined", (joinedRoom: Room, player: Player) => {
      setRoom(joinedRoom);
      setCurrentPlayer(player);
    });

    socket.on("room:updated", (updatedRoom: Room) => {
      setRoom(updatedRoom);

      setCurrentPlayer((prev) => {
        if (!prev) return prev;
        return updatedRoom.players.find((p) => p.id === prev.id) || prev;
      });
    });

    socket.on("player:joined", (player: Player) => {
      console.log("Nouveau joueur:", player);
    });

    socket.on("player:left", (playerId: string) => {
      console.log("Joueur parti:", playerId);
    });

    socket.on("game:started", (gameType: GameType) => {
      console.log("Jeu lancé:", gameType);
      if (gameType === "game1") {
        router.push("/game/black-or-white");
      }
    });

    return () => {
      socket.off("room:created");
      socket.off("room:joined");
      socket.off("room:updated");
      socket.off("player:joined");
      socket.off("player:left");
      socket.off("game:started");
    };
  }, [socket, isConnected]);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(roomCode);
    // TODO: Ajouter un toast de confirmation
  };

  const handleLeaveRoom = () => {
    if (!socket) return;
    socket.emit("room:leave");
    router.push("/");
  };

  const handleSelectGame = (gameType: GameType) => {
    if (!socket || !currentPlayer?.isHost) return;
    console.log(`Jeu sélectionné: ${gameType}`);
    socket.emit("game:start", gameType);

    // Redirection vers le jeu
    if (gameType === "game1") {
      router.push("/game/black-or-white");
    }
    // TODO: Ajouter les redirections pour game2 et game3
  };

  if (!room) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <p className="text-center">Chargement de la partie...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isHost = currentPlayer?.isHost ?? false;

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 p-4">
      <div className="max-w-2xl mx-auto space-y-4">
        {/* En-tête avec code et actions */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <CardTitle className="text-2xl">Salle d'attente</CardTitle>
                <CardDescription>
                  Partagez le code avec vos amis
                </CardDescription>
              </div>
              <Button variant="outline" size="icon" onClick={handleLeaveRoom}>
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <div className="flex-1 bg-muted rounded-lg p-4 text-center">
                <p className="text-3xl font-bold tracking-widest">{roomCode}</p>
              </div>
              <Button variant="outline" size="icon" onClick={handleCopyCode}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Liste des joueurs */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              <CardTitle>Joueurs ({room.players.length})</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {room.players.map((player) => (
                <div
                  key={player.id}
                  className="flex items-center gap-3 p-3 rounded-lg bg-muted/50"
                >
                  <Avatar name={player.name} avatar={player.avatar} size="sm" />
                  <div className="flex-1">
                    <p className="font-medium">{player.name}</p>
                  </div>
                  {player.isHost && (
                    <Badge variant="secondary" className="gap-1">
                      <Crown className="h-3 w-3" />
                      Hôte
                    </Badge>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Sélection du jeu (visible uniquement pour l'hôte) */}
        {isHost && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Gamepad2 className="h-5 w-5" />
                <CardTitle>Choisir un jeu</CardTitle>
              </div>
              <CardDescription>
                Sélectionnez un jeu pour commencer la partie
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button
                className="w-full h-20 text-lg"
                variant="outline"
                onClick={() => handleSelectGame("game1")}
              >
                ⚫⚪ Noir ou Blanc
              </Button>
              <Button
                className="w-full h-20 text-lg"
                variant="outline"
                onClick={() => handleSelectGame("game2")}
              >
                🎲 Jeu 2
              </Button>
              <Button
                className="w-full h-20 text-lg"
                variant="outline"
                onClick={() => handleSelectGame("game3")}
              >
                🎮 Jeu 3
              </Button>
            </CardContent>
          </Card>
        )}

        {!isHost && (
          <Card>
            <CardContent className="pt-6">
              <p className="text-center text-muted-foreground">
                En attente que l'hôte lance la partie...
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
