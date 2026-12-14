import { useState, useEffect } from 'react';
import RoomManager from './RoomManager';
import RoomJoinForm from './RoomJoinForm';
import { Card, CardContent, CardHeader } from '@components/components/ui/card';
import { Skeleton } from '@components/components/ui/skeleton';

export default function RoomPage({ roomId }: { roomId: string }) {
  const [isRegistered, setIsRegistered] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);

  // Fonction pour rafraîchir l'état d'inscription
  const checkRegistration = () => {
    const userName = sessionStorage.getItem(`room_${roomId}_userName`);
    return userName !== null;
  };

  useEffect(() => {
    setIsRegistered(checkRegistration());
    setLoading(false);
  }, [roomId]);

  // Écouter les changements de sessionStorage (pour quand RoomJoinForm stocke les données)
  useEffect(() => {
    const handleStorageChange = () => {
      setIsRegistered(checkRegistration());
    };

    window.addEventListener('storage', handleStorageChange);
    
    // Vérifier périodiquement au cas où (sessionStorage dans le même onglet)
    const interval = setInterval(() => {
      const currentState = checkRegistration();
      if (currentState !== isRegistered) {
        setIsRegistered(currentState);
      }
    }, 1000);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      clearInterval(interval);
    };
  }, [roomId, isRegistered]);

  if (loading) {
    return (
      <Card className="mx-auto max-w-3xl">
        <CardHeader>
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-56" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    );
  }

  return isRegistered ? (
    <RoomManager roomId={roomId} />
  ) : (
    <RoomJoinForm roomId={roomId} />
  );
}
