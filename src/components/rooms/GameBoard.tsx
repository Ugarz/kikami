import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@components/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@components/components/ui/card';
import { Input } from '@components/components/ui/input';
import { Label } from '@components/components/ui/label';
import { Badge } from '@components/components/ui/badge';
import { NAME_MAX_LENGTH } from '../../db/types';
import { displayCategoryLabel } from '../../utils/categories';
import { getRoomApiMessage } from './roomApiMessages';

interface Result {
  participantId: string;
  userName: string;
  title: string | null;
  artist: string | null;
  categoryId: string | null;
  ownerId: string | null;
  points: number;
}

interface GameState {
  status: string;
  round?: number;
  total?: number;
  phase?: 'answering' | 'reveal';
  remainingMs?: number;
  isOwner?: boolean;
  ownTrack?: { title: string; artist: string; categoryId: string } | null;
  answered?: boolean;
  answeredCount?: number;
  expected?: number;
  categories?: { id: string; label: string }[];
  participants?: { id: string; userName: string }[];
  remaining?: { categoryId: string; ownerId: string }[];
  solution?: { title: string; artist: string; categoryId: string; ownerId: string };
  results?: Result[];
  isLast?: boolean;
}

const selectClass = 'h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm';

function formatTime(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function GameBoard({ roomId, isHost, onFinished }: {
  roomId: string;
  isHost: boolean;
  onFinished: () => void;
}) {
  const [game, setGame] = useState<GameState | null>(null);
  const [deadline, setDeadline] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [form, setForm] = useState({ title: '', artist: '', categoryId: '', ownerId: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const round = useRef<number | undefined>(undefined);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch(`/api/rooms/${roomId}/game`, { signal });
      const data: GameState & { error?: string } = await response.json();
      if (!response.ok) throw new Error(getRoomApiMessage(data.error, 'Impossible de charger la partie.'));
      if (data.status !== 'PLAYING') {
        onFinished();
        return;
      }
      if (data.round !== round.current) {
        round.current = data.round;
        setForm({ title: '', artist: '', categoryId: '', ownerId: '' });
      }
      setDeadline(Date.now() + (data.remainingMs ?? 0));
      setGame(data);
      setError(null);
    } catch (err) {
      if (!signal?.aborted) setError(err instanceof Error ? err.message : 'Impossible de charger la partie.');
    }
  }, [roomId, onFinished]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    const poll = setInterval(() => void load(controller.signal), 1500);
    const tick = setInterval(() => setNow(Date.now()), 250);
    return () => {
      controller.abort();
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [load]);

  const post = async (path: string, body: unknown = {}) => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/rooms/${roomId}/${path}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(getRoomApiMessage(data.error, 'Action impossible.'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action impossible.');
    } finally {
      setBusy(false);
    }
  };

  if (!game) return <Card><CardHeader><CardTitle>Chargement de la partie…</CardTitle></CardHeader></Card>;

  const categories = game.categories ?? [];
  const participants = game.participants ?? [];
  const label = (id: string | null) => {
    const category = categories.find((c) => c.id === id);
    return category ? displayCategoryLabel(category.label) : '—';
  };
  const name = (id: string | null) => participants.find((p) => p.id === id)?.userName ?? '—';
  const remaining = Math.max(0, deadline - now);
  const header = (
    <CardHeader>
      <div className="flex items-center justify-between gap-3">
        <CardTitle>Tour {game.round} / {game.total}</CardTitle>
        {game.phase === 'answering' && <Badge variant="secondary" className="font-mono">{formatTime(remaining)}</Badge>}
      </div>
    </CardHeader>
  );
  const errorText = error && <p role="alert" className="text-sm text-destructive">{error}</p>;

  if (game.phase === 'answering') {
    if (game.isOwner || game.answered) {
      return (
        <Card>
          {header}
          <CardContent className="space-y-3">
            {game.ownTrack ? (
              <div className="rounded-xl bg-muted/50 p-4">
                <p className="text-sm text-muted-foreground">Ce morceau est le vôtre</p>
                <p className="font-heading text-xl font-semibold">{game.ownTrack.title}</p>
                <p className="text-muted-foreground">{game.ownTrack.artist}</p>
                <p className="mt-2 text-sm">{label(game.ownTrack.categoryId)}</p>
              </div>
            ) : <p className="text-muted-foreground">Réponse enregistrée.</p>}
            <p className="text-sm text-muted-foreground">En attente des autres joueurs…</p>
          </CardContent>
        </Card>
      );
    }
    const pairs = game.remaining ?? [];
    const categoryOptions = categories.filter((c) => pairs.some((p) => p.categoryId === c.id
      && (!form.ownerId || p.ownerId === form.ownerId)));
    const ownerOptions = participants.filter((o) => pairs.some((p) => p.ownerId === o.id
      && (!form.categoryId || p.categoryId === form.categoryId)));
    return (
      <Card>
        {header}
        <form onSubmit={(event) => { event.preventDefault(); void post('answer', form); }}>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="answer-title">Titre</Label>
                <Input id="answer-title" value={form.title} maxLength={NAME_MAX_LENGTH}
                  onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="answer-artist">Artiste</Label>
                <Input id="answer-artist" value={form.artist} maxLength={NAME_MAX_LENGTH}
                  onChange={(e) => setForm({ ...form, artist: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="answer-category">Catégorie</Label>
                <select id="answer-category" className={selectClass} value={form.categoryId}
                  onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                  <option value="">Choisir…</option>
                  {categoryOptions.map((c) => <option key={c.id} value={c.id}>{displayCategoryLabel(c.label)}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="answer-owner">Qui l’a proposé ?</Label>
                <select id="answer-owner" className={selectClass} value={form.ownerId}
                  onChange={(e) => setForm({ ...form, ownerId: e.target.value })}>
                  <option value="">Choisir…</option>
                  {ownerOptions.map((p) => <option key={p.id} value={p.id}>{p.userName}</option>)}
                </select>
              </div>
            </div>
            {errorText}
          </CardContent>
          <CardFooter className="justify-end">
            <Button type="submit" disabled={busy}>Valider</Button>
          </CardFooter>
        </form>
      </Card>
    );
  }

  const solution = game.solution!;
  return (
    <Card>
      {header}
      <CardContent className="space-y-4">
        <div className="rounded-xl bg-muted/50 p-4">
          <p className="font-heading text-xl font-semibold">{solution.title}</p>
          <p className="text-muted-foreground">{solution.artist}</p>
          <p className="mt-2 text-sm">{label(solution.categoryId)} · proposé par <strong>{name(solution.ownerId)}</strong></p>
        </div>
        <ul className="divide-y divide-border">
          {game.results?.map((result) => (
            <li key={result.participantId} className="flex items-start justify-between gap-3 py-2 text-sm">
              <div>
                <p className="font-medium">{result.userName}</p>
                <p className="text-muted-foreground">
                  {result.title || '—'} · {result.artist || '—'} · {label(result.categoryId)} · {name(result.ownerId)}
                </p>
              </div>
              <Badge variant={result.points > 0 ? 'default' : 'outline'}>+{result.points}</Badge>
            </li>
          ))}
        </ul>
        {errorText}
      </CardContent>
      <CardFooter>
        {isHost
          ? <Button onClick={() => void post('next')} disabled={busy}>{game.isLast ? 'Voir le classement' : 'Tour suivant'}</Button>
          : <p className="text-sm text-muted-foreground">En attente de l’hôte…</p>}
      </CardFooter>
    </Card>
  );
}
