// contexts/SocketContext.tsx (modif)
'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@/types';

type SocketType = Socket<ServerToClientEvents, ClientToServerEvents>;

interface SocketContextType {
  socket: SocketType | null;
  isConnected: boolean;
  getStoredPlayerId: () => string | null;
}

const SocketContext = createContext<SocketContextType>({
  socket: null,
  isConnected: false,
  getStoredPlayerId: () => null,
});

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within SocketProvider');
  }
  return context;
};

interface SocketProviderProps {
  children: ReactNode;
}

export const SocketProvider = ({ children }: SocketProviderProps) => {
  const [socket, setSocket] = useState<SocketType | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const socketInstance: SocketType = io(process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:3001');

    socketInstance.on('connect', () => {
      console.log('Socket connecté:', socketInstance.id);
      setIsConnected(true);
    });

    socketInstance.on('disconnect', () => {
      console.log('Socket déconnecté');
      setIsConnected(false);
    });

    // Réception de player:info — on stocke le playerId pour reconnexions
    socketInstance.on('player:info', ({ playerId, roomCode }: { playerId: string; roomCode?: string }) => {
      try {
        localStorage.setItem('playerId', playerId);
        if (roomCode) localStorage.setItem('roomCode', roomCode);
      } catch (e) {
        console.warn('Impossible de stocker playerId en localStorage', e);
      }
      console.log('player:info reçu, playerId stocké:', playerId);
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
    };
  }, []);

  const getStoredPlayerId = () => {
    try {
      return localStorage.getItem('playerId');
    } catch (e) {
      return null;
    }
  };

  return (
    <SocketContext.Provider value={{ socket, isConnected, getStoredPlayerId }}>
      {children}
    </SocketContext.Provider>
  );
};
