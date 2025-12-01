// types/index.ts

export interface Player {
  id: string;
  name: string;
  avatar?: string; // URL de l'image ou undefined pour générer un avatar lettre
  isHost: boolean;
}

export interface Room {
  id: string;
  code: string; // Code à 6 chiffres pour rejoindre
  hostId: string;
  players: Player[];
  status: 'waiting' | 'playing' | 'finished';
  currentGame?: string;
}

export type GameType = 'game1' | 'game2' | 'game3';

export interface ClientToServerEvents {
  'room:get': (roomCode: string) => void;
  'room:create': (playerName: string, avatar?: string) => void;
  'room:join': (roomCode: string, playerName: string, avatar?: string) => void;
  'room:leave': () => void;
  'game:select': (gameType: GameType) => void;
  'game:start': (gameType: GameType) => void;
}

export interface ServerToClientEvents {
  'room:created': (room: Room, player: Player) => void;
  'room:joined': (room: Room, player: Player) => void;
  'room:updated': (room: Room) => void;
  'room:error': (message: string) => void;
  'player:joined': (player: Player) => void;
  'player:left': (playerId: string) => void;
  'game:started': (gameType: GameType) => void;
}
