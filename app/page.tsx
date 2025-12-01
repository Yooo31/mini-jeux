// app/page.tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar } from '@/components/Avatar';
import { useSocket } from '@/contexts/SocketContext';
import { Camera, Users, LogIn } from 'lucide-react';
import type { Room, Player } from '@/types';

export default function HomePage() {
  const router = useRouter();
  const { socket, isConnected } = useSocket();
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [avatar, setAvatar] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatar(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCreateRoom = () => {
    if (!socket || !playerName.trim()) return;
    
    setIsLoading(true);
    
    socket.emit('room:create', playerName.trim(), avatar || undefined);
    
    socket.once('room:created', (room: Room, player: Player) => {
      setIsLoading(false);
      router.push(`/room/${room.code}`);
    });

    socket.once('room:error', (message: string) => {
      setIsLoading(false);
      alert(message);
    });
  };

  const handleJoinRoom = () => {
    if (!socket || !playerName.trim() || !roomCode.trim()) return;
    
    setIsLoading(true);
    
    socket.emit('room:join', roomCode.trim().toUpperCase(), playerName.trim(), avatar || undefined);
    
    socket.once('room:joined', (room: Room, player: Player) => {
      setIsLoading(false);
      router.push(`/room/${room.code}`);
    });

    socket.once('room:error', (message: string) => {
      setIsLoading(false);
      alert(message);
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-3xl font-bold">Mini-Jeux Multijoueur</CardTitle>
          <CardDescription>Créez ou rejoignez une partie</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Section Profil */}
          <div className="mb-6 space-y-4">
            <div className="flex flex-col items-center gap-4">
              <Avatar name={playerName || 'J'} avatar={avatar} size="lg" />
              <Label htmlFor="avatar-upload" className="cursor-pointer">
                <div className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition">
                  <Camera className="h-4 w-4" />
                  <span>Changer la photo</span>
                </div>
                <input
                  id="avatar-upload"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleImageUpload}
                />
              </Label>
            </div>

            <div className="space-y-2">
              <Label htmlFor="player-name">Pseudo</Label>
              <Input
                id="player-name"
                placeholder="Entrez votre pseudo"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                maxLength={20}
              />
            </div>
          </div>

          {/* Tabs Créer/Rejoindre */}
          <Tabs defaultValue="create" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="create">Créer</TabsTrigger>
              <TabsTrigger value="join">Rejoindre</TabsTrigger>
            </TabsList>

            <TabsContent value="create" className="space-y-4">
              <p className="text-sm text-muted-foreground text-center">
                Créez une nouvelle partie et invitez vos amis
              </p>
              <Button
                className="w-full"
                size="lg"
                onClick={handleCreateRoom}
                disabled={!isConnected || !playerName.trim() || isLoading}
              >
                <Users className="mr-2 h-5 w-5" />
                Créer une partie
              </Button>
            </TabsContent>

            <TabsContent value="join" className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="room-code">Code de la partie</Label>
                <Input
                  id="room-code"
                  placeholder="XXXXXX"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  maxLength={6}
                  className="text-center text-lg tracking-widest"
                />
              </div>
              <Button
                className="w-full"
                size="lg"
                onClick={handleJoinRoom}
                disabled={!isConnected || !playerName.trim() || !roomCode.trim() || isLoading}
              >
                <LogIn className="mr-2 h-5 w-5" />
                Rejoindre
              </Button>
            </TabsContent>
          </Tabs>

          {!isConnected && (
            <p className="text-sm text-red-500 text-center mt-4">
              Connexion au serveur...
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
