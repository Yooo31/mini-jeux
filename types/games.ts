export type GameStatus = 'rules' | 'playing' | 'results';

export type VoteChoice = 'black' | 'white' | null;

export interface GameVote {
  playerId: string;
  playerName: string;
  choice: VoteChoice;
  sips: number;
}

export interface BlackOrWhiteGameState {
  status: GameStatus;
  round: number;
  votes: GameVote[];
  timeLeft: number;
  isVotingActive: boolean;
}

export interface GameResult {
  blackCount: number;
  whiteCount: number;
  results: GameVote[];
}
