import { useState, useEffect, useCallback, useRef } from 'react';
import {
  ArrowRight,
  CircleAlert,
  LoaderCircle,
  Copy,
  Pencil,
  ShieldCheck,
  Trash2,
} from 'lucide-react';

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
import { QRCodeSVG } from 'qrcode.react';
import TrackPreparation from './TrackPreparation';
import GameBoard from './GameBoard';
import Leaderboard from './Leaderboard';
import Report from './Report';
import { clearDrafts } from './preparationDrafts';

interface Room {
  id: string;
  code: string;
  name: string;
  maxPlayers: number | null;
  status: string | null;
  mode: 'adult' | 'kids';
}

interface Participant {
  id: string;
  userName: string;
  isHost: boolean;
  isReady: boolean;
  joinedAt: string;
}

interface RoomData {
  room: Room;
  participants: Participant[];
  categories: { id: string; label: string }[];
  current: { id: string; userName: string; isHost: boolean; resumeToken: string | null } | null;
  submissions: { categoryId: string; title: string; artist: string; provider: 'itunes' | null;
    providerTrackId: string | null; artworkUrl: string | null }[];
  progress: { participantId: string; completed: number }[];
}

const roomStatusLabels: Record<string, string> = {
  CREATION: 'En attente',
  SUBMISSION: 'Choix des morceaux',
  PLAYING: 'En cours',
  FINISHED: 'Terminée',
};

export type RoomView = 'lobby' | 'prepare' | 'play';

const viewForStatus = (status: string | null): RoomView =>
  status === 'SUBMISSION' ? 'prepare' : status === 'PLAYING' || status === 'FINISHED' ? 'play' : 'lobby';

const pathForView = (code: string, view: RoomView) => (view === 'lobby' ? `/room/${code}` : `/room/${code}/${view}`);

export default function RoomManager({ roomId, invitationOrigin, view }: { roomId: string; invitationOrigin: string | null; view: RoomView }) {
  const [roomData, setRoomData] = useState<RoomData | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingName, setEditingName] = useState<string>('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [kicked, setKicked] = useState<boolean>(false);
  const [resumeCopied, setResumeCopied] = useState(false);
  const refreshRoom = useRef<() => void>(() => {});
  const isHost = Boolean(roomData?.current?.isHost);
  const handleGameFinished = useCallback(() => refreshRoom.current(), []);

  useEffect(() => {
    const controller = new AbortController();
    let fetching = false;
    let pending = false;
    let participantId: string | undefined;
    let fallback: ReturnType<typeof setInterval> | undefined;
    const clearPreparation = () => {
      if (!participantId) return;
      try {
        clearDrafts(sessionStorage, roomId, participantId);
      } catch (error) {
        console.error('Unable to clear preparation drafts:', error);
      }
    };
    const fetchRoomData = async () => {
      if (fetching) { pending = true; return; }
      fetching = true;
      try {
        const response = await fetch(`/api/rooms/${roomId}`, { signal: controller.signal });
        if (!response.ok) {
          if (response.status === 404) {
            clearPreparation();
            window.location.href = '/';
            return;
          }
          const errorData = await response.json();
          throw new Error(getRoomApiMessage(errorData.error, 'Impossible de charger le salon.'));
        }

        const data: RoomData = await response.json();
        if (!data.current) {
          clearPreparation();
          setKicked(true);
          setRoomData(null);
          return;
        }
        participantId = data.current.id;
        if (data.room.status !== 'SUBMISSION') clearPreparation();
        const target = viewForStatus(data.room.status);
        if (target !== view) {
          window.location.replace(pathForView(data.room.code, target));
          return;
        }
        setRoomData(data);
        setError(null);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(getRoomApiMessage(err instanceof Error ? err.message : null, 'Impossible de charger le salon.'));
        }
      } finally {
        fetching = false;
        if (!controller.signal.aborted) {
          setInitialLoading(false);
          if (pending) { pending = false; void fetchRoomData(); }
        }
      }
    };

    refreshRoom.current = () => void fetchRoomData();
    void fetchRoomData();
    const source = new EventSource(`/api/rooms/${roomId}/room-events`);
    source.addEventListener('open', () => {
      setConnected(true);
      clearInterval(fallback);
      fallback = undefined;
    });
    source.addEventListener('room', () => void fetchRoomData());
    source.addEventListener('removed', () => {
      source.close();
      clearPreparation();
      setConnected(false);
      setKicked(true);
      setRoomData(null);
    });
    source.addEventListener('deleted', () => {
      source.close();
      clearPreparation();
      window.location.href = '/';
    });
    const disconnected = () => {
      setConnected(false);
      fallback ??= setInterval(() => void fetchRoomData(), 10000);
    };
    source.addEventListener('error', disconnected);
    source.addEventListener('unavailable', disconnected);
    return () => {
      controller.abort();
      source.close();
      clearInterval(fallback);
      refreshRoom.current = () => {};
    };
  }, [roomId, view]);

  const handleReady = async (ready: boolean) => {
    try {
      setActionLoading('ready');
      setError(null);
      const response = await fetch(`/api/rooms/${roomId}/ready`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ready }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(getRoomApiMessage(data.error, 'Impossible de mettre à jour votre statut.'));
      refreshRoom.current();
    } catch (err) {
      setError(getRoomApiMessage(err instanceof Error ? err.message : null, 'Impossible de mettre à jour votre statut.'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleCopyResume = async () => {
    const token = roomData?.current?.resumeToken;
    if (!token) return;
    const url = `${window.location.origin}/resume/${token}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('Copiez votre lien de reprise :', url);
    }
    setResumeCopied(true);
    setTimeout(() => setResumeCopied(false), 2000);
  };

  const handleStage = async (action: 'prepare' | 'start') => {
    try {
      setActionLoading(action);
      setError(null);
      const response = await fetch(`/api/rooms/${roomId}/stage`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(getRoomApiMessage(data.error, 'Impossible de changer l’étape.'));
      refreshRoom.current();
    } catch (err) {
      setError(getRoomApiMessage(err instanceof Error ? err.message : null, 'Impossible de changer l’étape.'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteRoom = async () => {
    if (!roomData || !isHost) return;
    
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce salon ?')) {
      return;
    }

    try {
      setActionLoading('delete');
      const response = await fetch(`/api/rooms/${roomId}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(getRoomApiMessage(data.error, 'Impossible de supprimer le salon.'));
      }

      if (roomData.current) {
        try {
          clearDrafts(sessionStorage, roomId, roomData.current.id);
        } catch (error) {
          console.error('Unable to clear preparation drafts:', error);
        }
      }
      // Rediriger vers la page d'accueil
      window.location.href = '/';
    } catch (err) {
      setError(getRoomApiMessage(err instanceof Error ? err.message : null, 'Impossible de supprimer le salon.'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleUpdateRoomName = async () => {
    if (!roomData || !isHost || !editingName.trim()) return;

    try {
      setActionLoading('rename');
      const response = await fetch(`/api/rooms/${roomId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: editingName.trim() }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(getRoomApiMessage(data.error, 'Impossible de modifier le salon.'));
      }

      refreshRoom.current();
      setEditingName('');
    } catch (err) {
      setError(getRoomApiMessage(err instanceof Error ? err.message : null, 'Impossible de modifier le salon.'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleRemoveParticipant = async (participantId: string, participantName: string) => {
    if (!roomData || !isHost) return;
    
    if (!confirm(`Retirer ${participantName} du salon ?`)) {
      return;
    }

    try {
      setActionLoading(`remove_${participantId}`);
      const response = await fetch(
        `/api/rooms/${roomId}/participants/${participantId}`,
        {
          method: 'DELETE',
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(getRoomApiMessage(data.error, 'Impossible de retirer ce participant.'));
      }

      refreshRoom.current();
    } catch (err) {
      setError(getRoomApiMessage(err instanceof Error ? err.message : null, 'Impossible de retirer ce participant.'));
    } finally {
      setActionLoading(null);
    }
  };

  if (initialLoading) {
    return (
      <div className="mx-auto max-w-4xl">
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-64" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-32 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (kicked) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <Badge variant="destructive" className="mb-1 w-fit">Accès retiré</Badge>
          <CardTitle>Vous avez été retiré du salon</CardTitle>
          <CardDescription>
            L’hôte vous a retiré de cette partie. Vous pouvez rejoindre un autre salon ou réessayer.
          </CardDescription>
        </CardHeader>
        <CardFooter className="flex flex-col items-stretch gap-3 sm:flex-row">
          <a href="/join" className={buttonVariants({ variant: 'outline' })}>
            Rejoindre un autre salon
            <ArrowRight aria-hidden="true" />
          </a>
          <Button onClick={() => window.location.reload()}>Rejoindre à nouveau</Button>
        </CardFooter>
      </Card>
    );
  }

  if (error && !roomData) {
    return (
      <div className="mx-auto max-w-4xl">
        <Alert variant="destructive">
          <CircleAlert aria-hidden="true" />
          <AlertTitle>Impossible de charger le salon</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!roomData) {
    return (
      <Card className="mx-auto max-w-4xl">
        <CardHeader>
          <CardTitle>Salon introuvable</CardTitle>
          <CardDescription>Ce salon n’est plus disponible.</CardDescription>
        </CardHeader>
        <CardFooter>
          <a href="/join" className={buttonVariants()}>
            Voir les salons
            <ArrowRight aria-hidden="true" />
          </a>
        </CardFooter>
      </Card>
    );
  }

  const { room, participants, categories } = roomData;
  const playerLimit = room.maxPlayers ?? '∞';
  const shareUrl = invitationOrigin ? `${invitationOrigin}/room/${room.code}` : '';
  const me = roomData.current;
  const allReady = participants.length >= 2 && participants.every((participant) => participant.isReady);
  const myProgress = roomData.progress.find((p) => p.participantId === me?.id)?.completed ?? 0;
  const myReady = participants.find((p) => p.id === me?.id)?.isReady ?? false;
  const canRemove = isHost && view !== 'play' && room.status !== 'PLAYING';

  const resumeButton = me?.resumeToken && (
    <Button variant="ghost" size="sm" onClick={() => void handleCopyResume()}>
      <Copy aria-hidden="true" />
      {resumeCopied ? 'Lien copié' : 'Copier mon lien pour revenir dans la partie'}
    </Button>
  );

  const errorAlert = error && (
    <Alert variant="destructive"><AlertTitle>Action impossible</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>
  );

  if (view === 'play') {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-4">
        {errorAlert}
        {room.status === 'PLAYING'
          ? <GameBoard roomId={roomId} isHost={isHost} onFinished={handleGameFinished} />
          : (
            <>
              <Leaderboard roomId={roomId} />
              <div className="flex flex-col gap-3 sm:flex-row">
                <a href="/" className={buttonVariants({ variant: 'outline' })}>Retour à l’accueil</a>
                <a href="/create" className={buttonVariants()}>Créer une nouvelle partie</a>
              </div>
              <Report roomId={roomId} />
            </>
          )}
        {room.status === 'PLAYING' && <div>{resumeButton}</div>}
      </div>
    );
  }

  const participantList = (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1">
            <CardTitle>Participants</CardTitle>
            <CardDescription>{participants.length} sur {playerLimit} joueurs</CardDescription>
          </div>
          <Badge variant="outline" className="gap-1.5">
            {connected ? 'En direct' : 'Reconnexion…'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-border">
          {participants.map((participant) => (
            <li key={participant.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
                  {participant.userName.slice(0, 1).toUpperCase()}
                </span>
                <span className="font-medium">{participant.userName}</span>
                {participant.isHost && <Badge variant="secondary">Hôte</Badge>}
                {view === 'prepare' && (
                  <>
                    <span className="text-sm text-muted-foreground">
                      {roomData.progress.find((p) => p.participantId === participant.id)?.completed ?? 0}/{categories.length}
                    </span>
                    {participant.isReady && <Badge>Prêt(e)</Badge>}
                  </>
                )}
              </div>
              {canRemove && !participant.isHost && (
                <Button variant="outline" size="sm" onClick={() => handleRemoveParticipant(participant.id, participant.userName)}
                  disabled={actionLoading === `remove_${participant.id}`}>
                  {actionLoading === `remove_${participant.id}`
                    ? <LoaderCircle aria-hidden="true" className="animate-spin" />
                    : <Trash2 aria-hidden="true" />}
                  Retirer
                </Button>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );

  const hostAdmin = isHost && (
    <Card>
      <CardHeader>
        <CardTitle>Administration du salon</CardTitle>
        <CardDescription>Réservé à l’hôte.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="room-name">Renommer le salon</Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input id="room-name" type="text" value={editingName} onChange={(e) => setEditingName(e.target.value)}
              placeholder="Nouveau nom du salon" />
            <Button onClick={handleUpdateRoomName} disabled={actionLoading === 'rename' || !editingName.trim()} className="shrink-0">
              {actionLoading === 'rename' ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <Pencil aria-hidden="true" />}
              Renommer
            </Button>
          </div>
        </div>
        <Button variant="destructive" onClick={handleDeleteRoom} disabled={actionLoading === 'delete'}>
          {actionLoading === 'delete' ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <Trash2 aria-hidden="true" />}
          Supprimer le salon
        </Button>
      </CardContent>
    </Card>
  );

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      {errorAlert}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <CardTitle className="text-2xl sm:text-3xl">{room.name}</CardTitle>
              {isHost && (
                <CardDescription>
                  Code <span className="font-mono font-semibold tracking-widest text-foreground">{room.code}</span>
                </CardDescription>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{room.status ? roomStatusLabels[room.status] ?? room.status : 'Statut inconnu'}</Badge>
              <Badge variant="outline">{room.mode === 'kids' ? 'Mode enfants' : 'Mode adulte'}</Badge>
              {isHost && <Badge><ShieldCheck aria-hidden="true" />Hôte</Badge>}
            </div>
          </div>
        </CardHeader>
        {isHost && view === 'lobby' && (
          <CardContent className="rounded-xl bg-muted/50 p-4 mx-4">
            <p className="text-sm text-muted-foreground">Lien à partager</p>
            <p className="mt-1 break-all font-mono text-sm font-medium text-foreground">{shareUrl || 'Adresse réseau indisponible'}</p>
            {shareUrl && <QRCodeSVG value={shareUrl} size={160} marginSize={2} title="QR code d’invitation" className="mt-3 max-w-full rounded bg-white" />}
          </CardContent>
        )}
        {view === 'lobby' && (
          <CardContent className="pt-4">
            <p className="mb-2 text-sm text-muted-foreground">Catégories</p>
            <ul className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <li key={category.id}><Badge variant="secondary">{category.label}</Badge></li>
              ))}
            </ul>
          </CardContent>
        )}
      </Card>

      {view === 'lobby' && (
        isHost
          ? <Card><CardHeader><CardTitle>Préparer la partie</CardTitle>
            <CardDescription>Au moins deux joueurs sont nécessaires. Les inscriptions fermeront à cette étape.</CardDescription></CardHeader>
            <CardFooter><Button onClick={() => void handleStage('prepare')} disabled={participants.length < 2 || actionLoading !== null}>Préparer la partie</Button></CardFooter>
          </Card>
          : <p className="text-sm text-muted-foreground">En attente de l’hôte pour préparer la partie…</p>
      )}

      {view === 'prepare' && (
        <>
          {me && <TrackPreparation roomId={roomId} participantId={me.id} categories={categories} submissions={roomData.submissions}
            onSaved={() => refreshRoom.current()} />}
          <Card>
            <CardHeader>
              <CardTitle>{myReady ? 'Vous êtes prêt(e)' : 'Prêt à jouer ?'}</CardTitle>
              <CardDescription>
                {myProgress < categories.length
                  ? `Renseignez toutes les catégories (${myProgress}/${categories.length}) pour vous déclarer prêt(e).`
                  : 'Modifier un morceau vous remettra en attente.'}
              </CardDescription>
            </CardHeader>
            <CardFooter className="gap-3">
              <Button variant={myReady ? 'outline' : 'default'} onClick={() => void handleReady(!myReady)}
                disabled={(!myReady && myProgress < categories.length) || actionLoading !== null}>
                {myReady ? 'Je ne suis plus prêt(e)' : 'Je suis prêt(e)'}
              </Button>
              {isHost && (
                <Button onClick={() => void handleStage('start')} disabled={!allReady || actionLoading !== null}>
                  Lancer la partie
                </Button>
              )}
            </CardFooter>
          </Card>
        </>
      )}

      {participantList}
      {hostAdmin}
      {resumeButton && (
        <div className="space-y-1">
          {resumeButton}
          <p className="text-xs text-muted-foreground">
            Ouvrez ce lien sur n’importe quel appareil pour retrouver votre place si vous êtes déconnecté(e).
          </p>
        </div>
      )}
    </div>
  );
}
