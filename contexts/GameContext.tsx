// contexts/GameContext.tsx
'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useSocket } from './SocketContext';
import type { BlackOrWhiteGameState, VoteChoice, GameResult } from '@/types/games';

interface GameContextType {
  gameState: BlackOrWhiteGameState | null;
  vote: (choice: VoteChoice) => void;
  startGame: () => void;
  nextRound: () => void;
  hasVoted: boolean;
  myVote: VoteChoice;
}

const GameContext = createContext<GameContextType | null>(null);

export const useGame = () => {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGame must be used within GameProvider');
  }
  return context;
};

interface GameProviderProps {
  children: ReactNode;
}

export const GameProvider = ({ children }: GameProviderProps) => {
  const { socket } = useSocket();
  const [gameState, setGameState] = useState<BlackOrWhiteGameState | null>(null);
  const [myVote, setMyVote] = useState<VoteChoice>(null);
  const [hasVoted, setHasVoted] = useState(false);

  useEffect(() => {
    if (!socket) return;

    // Recevoir l'état du jeu
    socket.on('game:state', (state: BlackOrWhiteGameState) => {
      setGameState(state);
      
      // Reset vote quand nouvelle manche commence
      if (state.status === 'playing' && state.isVotingActive) {
        setHasVoted(false);
        setMyVote(null);
      }
    });

    // Recevoir les résultats
    socket.on('game:results', (results: GameResult) => {
      console.log('Résultats:', results);
    });

    return () => {
      socket.off('game:state');
      socket.off('game:results');
    };
  }, [socket]);

  const vote = (choice: VoteChoice) => {
    if (!socket || hasVoted || !choice) return;
    
    socket.emit('game:vote', choice);
    setMyVote(choice);
    setHasVoted(true);
  };

  const startGame = () => {
    if (!socket) return;
    socket.emit('game:start-round');
  };

  const nextRound = () => {
    if (!socket) return;
    socket.emit('game:next-round');
  };

  return (
    <GameContext.Provider value={{ gameState, vote, startGame, nextRound, hasVoted, myVote }}>
      {children}
    </GameContext.Provider>
  );
};