import { useEffect, useState } from 'react';
import RoomManager, { type RoomView } from './RoomManager';
import RoomJoinForm from './RoomJoinForm';
import { Card, CardContent, CardHeader } from '@components/components/ui/card';
import { Skeleton } from '@components/components/ui/skeleton';

export default function RoomPage({ roomId, invitationOrigin, view = 'lobby' }: { roomId: string; invitationOrigin: string | null; view?: RoomView }) {
  const [registered, setRegistered] = useState<boolean | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/rooms/${roomId}`, { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error('Failed to fetch room');
      const data = await response.json();
      setRegistered(Boolean(data.current));
    }).catch((err: unknown) => {
      if (!controller.signal.aborted) {
        console.error('Failed to fetch room:', err);
        setError(true);
      }
    });
    return () => controller.abort();
  }, [roomId]);

  if (error) return <p role="alert">Impossible de charger le salon. Rechargez la page pour réessayer.</p>;
  if (registered === null) return (
    <Card className="mx-auto max-w-3xl"><CardHeader><Skeleton className="h-6 w-40" /></CardHeader>
      <CardContent><Skeleton className="h-20 w-full" /></CardContent></Card>
  );
  return registered
    ? <RoomManager roomId={roomId} invitationOrigin={invitationOrigin} view={view} />
    : <RoomJoinForm roomId={roomId} onJoin={() => setRegistered(true)} />;
}
