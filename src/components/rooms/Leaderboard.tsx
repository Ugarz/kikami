import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { Badge } from '@components/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@components/components/ui/card';
import { getRoomApiMessage } from './roomApiMessages';

interface Score {
  participantId: string;
  userName: string;
  points: number;
  rank: number;
}

export default function Leaderboard({ roomId }: { roomId: string }) {
  const [data, setData] = useState<{ scores: Score[]; winners: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/rooms/${roomId}/leaderboard`, { signal: controller.signal }).then(async (response) => {
      const body = await response.json();
      if (!response.ok) throw new Error(getRoomApiMessage(body.error, 'Impossible de charger le classement.'));
      setData(body);
    }).catch((err: unknown) => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Impossible de charger le classement.');
    });
    return () => controller.abort();
  }, [roomId]);

  if (error) return <p role="alert" className="text-sm text-destructive">{error}</p>;
  if (!data) return <Card><CardHeader><CardTitle>Chargement du classement…</CardTitle></CardHeader></Card>;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Trophy aria-hidden="true" className="size-5 text-primary" />Classement final</CardTitle>
        <CardDescription>
          {data.winners.length === 0
            ? 'Aucun point marqué.'
            : data.winners.length === 1
              ? `Bravo ${data.winners[0]}, vous remportez la partie !`
              : `Égalité entre ${data.winners.join(', ')} !`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="divide-y divide-border">
          {data.scores.map((score) => (
            <li key={score.participantId} className="flex items-center justify-between gap-3 py-3">
              <span className="flex items-center gap-3">
                <span className="w-6 text-center font-heading font-semibold">{score.rank}</span>
                <span className="font-medium">{score.userName}</span>
                {data.winners.includes(score.userName) && <Badge>Gagnant</Badge>}
              </span>
              <span className="font-semibold">{score.points} pts</span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
