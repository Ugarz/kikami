import { useState } from 'react';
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
import { getRoomApiMessage } from './roomApiMessages';

export default function RoomJoiner() {
  const [roomCode, setRoomCode] = useState('');
  const [userName, setUserName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [similarWarning, setSimilarWarning] = useState<string | null>(null);
  const [similarityCheckError, setSimilarityCheckError] = useState<string | null>(null);
  const [roomUrl, setRoomUrl] = useState<string | null>(null);
  const [isHost, setIsHost] = useState<boolean>(false);

  // Vérification de similarité en temps réel
  const checkSimilarity = async (username: string, code: string) => {
    if (!username.trim() || !code.trim()) {
      setSimilarWarning(null);
      setSimilarityCheckError(null);
      return;
    }

    try {
      setSimilarityCheckError(null);
      const response = await fetch(`/api/check-username-by-code?roomCode=${encodeURIComponent(code)}&username=${encodeURIComponent(username)}`);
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
      const response = await fetch('/api/joinRoom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomCode, userName }),
        credentials: 'include',
      });

      const data = await response.json();

      if (!response.ok) {
        // Gérer l'erreur "déjà dans la room"
        if (data.error === 'You are already in this room') {
          if (data.participantId && data.isHost !== undefined && data.room) {
            sessionStorage.setItem(`room_${data.room.id}_userName`, data.userName || userName);
            sessionStorage.setItem(`room_${data.room.id}_isHost`, data.isHost ? 'true' : 'false');
            sessionStorage.setItem(`room_${data.room.id}_participantId`, data.participantId);
            sessionStorage.setItem(`room_${data.room.id}_clientId`, data.clientId || '');
            setRoomUrl(data.room.url);
            setIsHost(data.isHost);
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

      setRoomUrl(data.room.url);
      setIsHost(data.isHost);
      
      // Stocker les informations dans sessionStorage
      sessionStorage.setItem(`room_${data.room.id}_userName`, data.userName);
      sessionStorage.setItem(`room_${data.room.id}_isHost`, data.isHost ? 'true' : 'false');
      sessionStorage.setItem(`room_${data.room.id}_participantId`, data.participantId || '');
      sessionStorage.setItem(`room_${data.room.id}_clientId`, data.clientId || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (roomUrl) {
    return (
      <Card>
        <CardHeader>
          <Badge variant="secondary" className="mb-1 w-fit">
            <UsersRound aria-hidden="true" />
            Salon rejoint
          </Badge>
          <CardTitle>Vous êtes prêt à jouer</CardTitle>
          <CardDescription>
            {isHost ? 'Vous êtes l’hôte de ce salon.' : 'Vous avez rejoint le salon.'}
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <a href={roomUrl} className={buttonVariants({ size: 'lg' })}>
            Ouvrir le salon
            <ArrowRight aria-hidden="true" />
          </a>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Rejoindre un salon</CardTitle>
        <CardDescription>
          Saisissez le code reçu et choisissez le pseudo que vos amis verront.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error && (
          <Alert variant="destructive" className="mb-5">
            <CircleAlert aria-hidden="true" />
            <AlertTitle>Impossible de rejoindre</AlertTitle>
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
            <Label htmlFor="roomCode">Code du salon</Label>
            <Input
              type="text"
              id="roomCode"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              maxLength={4}
              placeholder="Ex. KIKA"
              autoComplete="off"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="userName">Votre pseudo</Label>
            <Input
              type="text"
              id="userName"
              value={userName}
              onChange={(e) => {
                setUserName(e.target.value);
                checkSimilarity(e.target.value, roomCode);
              }}
              autoComplete="nickname"
              required
            />
          </div>
          <Button type="submit" disabled={isSubmitting} className="w-full">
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
