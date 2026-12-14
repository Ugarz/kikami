import { useState, useEffect } from 'react';
import { ArrowRight, CircleAlert, LoaderCircle, TriangleAlert, UsersRound } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@components/components/ui/alert';
import { Badge } from '@components/components/ui/badge';
import { Button, buttonVariants } from '@components/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@components/components/ui/card';
import { Input } from '@components/components/ui/input';
import { Label } from '@components/components/ui/label';
import { Skeleton } from '@components/components/ui/skeleton';
import { getRoomApiMessage } from './roomApiMessages';

interface RoomInfo {
  room: {
    id: string;
    name: string;
    maxPlayers: number | null;
  };
  participants: { id: string; roomId: string; userName: string; isHost: boolean; joinedAt: string }[];
}

export default function RoomJoinForm({ roomId }: { roomId: string }) {
  const [userName, setUserName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [similarWarning, setSimilarWarning] = useState<string | null>(null);
  const [similarityCheckError, setSimilarityCheckError] = useState<string | null>(null);
  const [roomInfo, setRoomInfo] = useState<RoomInfo | null>(null);
  const [loadingRoomInfo, setLoadingRoomInfo] = useState(true);
  const [roomInfoError, setRoomInfoError] = useState<string | null>(null);

  // Vérifier l'état de la room au montage
  useEffect(() => {
    const fetchRoomInfo = async () => {
      try {
        const response = await fetch(`/api/rooms/${roomId}`);
        const data = await response.json();
        if (!response.ok) {
          throw new Error(getRoomApiMessage(data.error, 'Impossible de charger ce salon.'));
        }

        setRoomInfo(data);
        setRoomInfoError(null);
      } catch (err) {
        setRoomInfoError(
          err instanceof Error ? err.message : 'Impossible de charger ce salon.'
        );
      } finally {
        setLoadingRoomInfo(false);
      }
    };
    fetchRoomInfo();
  }, [roomId]);

  // Vérification de similarité en temps réel
  const checkSimilarity = async (username: string) => {
    if (!username.trim() || !roomId) {
      setSimilarWarning(null);
      setSimilarityCheckError(null);
      return;
    }

    try {
      setSimilarityCheckError(null);
      const response = await fetch(`/api/rooms/${roomId}/check-username?username=${encodeURIComponent(username)}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(getRoomApiMessage(data.error, 'La vérification du pseudo a échoué.'));
      }

      setSimilarityCheckError(null);
      if (data.isSimilar) {
        setSimilarWarning(data.message);
      } else {
        setSimilarWarning(null);
      }
    } catch {
      setSimilarWarning(null);
      setSimilarityCheckError('La vérification du pseudo est momentanément indisponible.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch(`/api/rooms/${roomId}/join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userName }),
        credentials: 'include',
      });

      const data = await response.json();

      if (!response.ok) {
        // Gérer l'erreur "déjà dans la room"
        if (data.error === 'You are already in this room') {
          if (data.participantId && data.isHost !== undefined) {
            sessionStorage.setItem(`room_${roomId}_userName`, data.userName || userName);
            sessionStorage.setItem(`room_${roomId}_isHost`, data.isHost ? 'true' : 'false');
            sessionStorage.setItem(`room_${roomId}_participantId`, data.participantId);
            sessionStorage.setItem(`room_${roomId}_clientId`, data.clientId || '');
            window.dispatchEvent(new Event('storage'));
          } else {
            setError(getRoomApiMessage(data.error, 'Impossible de rejoindre le salon.'));
          }
          return;
        }
        // Gérer l'erreur "pseudo déjà pris"
        if (data.error === 'Username already taken in this room') {
          setError('Ce pseudo est déjà utilisé dans ce salon.');
          return;
        }
        throw new Error(getRoomApiMessage(data.error, 'Impossible de rejoindre le salon.'));
      }

      // Succès : stocker les infos, RoomPage détectera le changement
      sessionStorage.setItem(`room_${roomId}_userName`, data.userName || userName);
      sessionStorage.setItem(`room_${roomId}_isHost`, data.isHost ? 'true' : 'false');
      sessionStorage.setItem(`room_${roomId}_participantId`, data.participantId);
      sessionStorage.setItem(`room_${roomId}_clientId`, data.clientId);
      window.dispatchEvent(new Event('storage'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Vérifier si la room est complète
  const isRoomFull = Boolean(
    roomInfo &&
    roomInfo.room.maxPlayers !== null &&
    roomInfo.participants.length >= roomInfo.room.maxPlayers
  );

  if (loadingRoomInfo) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (roomInfoError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Salon indisponible</CardTitle>
          <CardDescription>Nous n’avons pas pu charger les informations du salon.</CardDescription>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive">
            <CircleAlert aria-hidden="true" />
            <AlertTitle>Erreur de chargement</AlertTitle>
            <AlertDescription>{roomInfoError}</AlertDescription>
          </Alert>
        </CardContent>
        <CardFooter>
          <a href="/join" className={buttonVariants({ variant: 'outline' })}>
            Voir les autres salons
          </a>
        </CardFooter>
      </Card>
    );
  }

  if (isRoomFull && roomInfo) {
    return (
      <Card>
        <CardHeader>
          <Badge variant="destructive" className="mb-1 w-fit">Complet</Badge>
          <CardTitle>Ce salon a atteint sa limite</CardTitle>
          <CardDescription>
            {roomInfo.room.name} compte déjà {roomInfo.participants.length} joueurs sur{' '}
            {roomInfo.room.maxPlayers}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Essayez un autre salon ou contactez son hôte.
          </p>
        </CardContent>
        <CardFooter>
          <a href="/join" className={buttonVariants()}>
            Voir les autres salons
            <ArrowRight aria-hidden="true" />
          </a>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <Badge variant="outline" className="mb-1 w-fit">
          <UsersRound aria-hidden="true" />
          {roomInfo?.room.name ?? 'Salon'}
        </Badge>
        <CardTitle>Rejoindre la partie</CardTitle>
        <CardDescription>
          Entrez votre pseudo pour retrouver vos amis dans le salon.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error && (
          <Alert variant="destructive" className="mb-5">
            <CircleAlert aria-hidden="true" />
            <AlertTitle>Connexion impossible</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {similarWarning && !error && (
          <Alert className="mb-5">
            <TriangleAlert aria-hidden="true" />
            <AlertTitle>Pseudo ressemblant</AlertTitle>
            <AlertDescription>{similarWarning}</AlertDescription>
          </Alert>
        )}

        {similarityCheckError && (
          <Alert className="mb-5">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{similarityCheckError}</AlertDescription>
          </Alert>
        )}

        <form className="space-y-5" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="room-username">Votre pseudo</Label>
            <Input
              type="text"
              id="room-username"
              value={userName}
              onChange={(e) => {
                setUserName(e.target.value);
                checkSimilarity(e.target.value);
              }}
              autoComplete="nickname"
              required
            />
          </div>
          <Button
            type="submit"
            disabled={isSubmitting || !userName.trim()}
            className="w-full"
          >
            {isSubmitting ? (
              <>
                <LoaderCircle aria-hidden="true" className="animate-spin" />
                Connexion en cours…
              </>
            ) : (
              <>
                Rejoindre la partie
                <ArrowRight aria-hidden="true" />
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
