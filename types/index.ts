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
  "room:get": (roomCode: string, playerId?: string | null) => void;
  'room:create': (playerName: string, avatar?: string) => void;
  'room:join': (roomCode: string, playerName: string, avatar?: string) => void;
  'room:leave': () => void;
  'game:select': (gameType: GameType) => void;
  'game:start': (gameType: GameType) => void;
  'game:get-state': () => void;
  'game:start-round': () => void;
  'game:vote': (choice: string) => void;
  'game:next-round': () => void;
  'game:leave': () => void;
}

export interface ServerToClientEvents {
  'room:created': (room: Room, player: Player) => void;
  'room:joined': (room: Room, player: Player) => void;
  'room:updated': (room: Room) => void;
  'room:error': (message: string) => void;
  'player:joined': (player: Player) => void;
  'player:left': (playerId: string) => void;
  'player:info': (info: { playerId: string; roomCode?: string }) => void;
  'game:started': (gameType: GameType) => void;
  'game:state': (state: any) => void;
  'game:results': (results: any) => void;
}