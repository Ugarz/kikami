import { useState } from 'react';
import { ArrowRight, CircleAlert, CircleCheck, LoaderCircle, Music2 } from 'lucide-react';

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

export default function RoomCreator() {
  const [name, setName] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [timeLimit, setTimeLimit] = useState(60);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ roomCode: string; roomUrl: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch('/api/createRoom', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name,
          maxPlayers,
          timeLimit,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(getRoomApiMessage(data.error, 'Impossible de créer le salon.'));
      }

      sessionStorage.setItem(`room_${data.room.id}_userName`, name);
      sessionStorage.setItem(`room_${data.room.id}_isHost`, 'true');

      setSuccess({
        roomCode: data.room.code,
        roomUrl: data.room.url,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (success) {
    return (
      <Card className="w-full">
        <CardHeader>
          <Badge variant="secondary" className="mb-1 w-fit">
            <CircleCheck aria-hidden="true" />
            Salon créé
          </Badge>
          <CardTitle>Votre partie est prête</CardTitle>
          <CardDescription>
            Partagez le code avec vos amis pour qu’ils puissent vous rejoindre.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Alert>
            <Music2 aria-hidden="true" />
            <AlertTitle>Code du salon</AlertTitle>
            <AlertDescription className="font-mono text-lg font-semibold tracking-widest text-foreground">
              {success.roomCode}
            </AlertDescription>
          </Alert>
        </CardContent>
        <CardFooter>
          <a href={success.roomUrl} className={buttonVariants({ size: 'lg' })}>
            Ouvrir le salon
            <ArrowRight aria-hidden="true" />
          </a>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Configurez votre salon</CardTitle>
        <CardDescription>
          Choisissez un nom et les paramètres de votre partie.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error && (
          <Alert variant="destructive" className="mb-6">
            <CircleAlert aria-hidden="true" />
            <AlertTitle>Création impossible</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form className="space-y-5" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="room-name">Nom du salon</Label>
            <Input
              type="text"
              id="room-name"
              name="name"
              placeholder="Ex. Les mélomanes"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="maxPlayers">Nombre maximum de joueurs</Label>
              <Input
                type="number"
                id="maxPlayers"
                name="maxPlayers"
                min="2"
                max="10"
                value={maxPlayers}
                onChange={(e) => setMaxPlayers(Number(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="timeLimit">Durée d’une manche (secondes)</Label>
              <Input
                type="number"
                id="timeLimit"
                name="timeLimit"
                min="10"
                max="300"
                value={timeLimit}
                onChange={(e) => setTimeLimit(Number(e.target.value))}
              />
            </div>
          </div>

          <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
            {isSubmitting ? (
              <>
                <LoaderCircle aria-hidden="true" className="animate-spin" />
                Création en cours…
              </>
            ) : (
              <>
                Créer le salon
                <ArrowRight aria-hidden="true" />
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
