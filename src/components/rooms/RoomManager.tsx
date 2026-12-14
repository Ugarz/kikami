import { useState, useEffect } from 'react';
import {
  ArrowRight,
  CircleAlert,
  LoaderCircle,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UsersRound,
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
import { displayCategoryLabel } from '../../utils/categories';
import { QRCodeSVG } from 'qrcode.react';
import TrackPreparation from './TrackPreparation';

interface Room {
  id: string;
  code: string;
  name: string;
  maxPlayers: number | null;
  status: string | null;
}

interface Participant {
  id: string;
  userName: string;
  isHost: boolean;
  joinedAt: string;
}

interface RoomData {
  room: Room;
  participants: Participant[];
  categories: { id: string; label: string }[];
  current: { id: string; userName: string; isHost: boolean } | null;
  submissions: { categoryId: string; title: string; artist: string }[];
  progress: { participantId: string; completed: number }[];
}

const roomStatusLabels: Record<string, string> = {
  CREATION: 'En attente',
  SUBMISSION: 'Choix des morceaux',
  PLAYING: 'En cours',
  FINISHED: 'Terminée',
};

export default function RoomManager({ roomId, invitationOrigin }: { roomId: string; invitationOrigin: string | null }) {
  const [roomData, setRoomData] = useState<RoomData | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingName, setEditingName] = useState<string>('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [kicked, setKicked] = useState<boolean>(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const isHost = Boolean(roomData?.current?.isHost);

  // Récupérer les données de la room
  useEffect(() => {
    const controller = new AbortController();
    let fetching = false;
    const fetchRoomData = async () => {
      if (fetching) return;
      fetching = true;
      try {
        setRefreshing(true);
        const response = await fetch(`/api/rooms/${roomId}`, { signal: controller.signal });
        
        if (!response.ok) {
          // Si la room n'existe plus (supprimée), rediriger
          if (response.status === 404) {
            window.location.href = '/';
            return;
          }
          const errorData = await response.json();
          throw new Error(getRoomApiMessage(errorData.error, 'Impossible de charger le salon.'));
        }

        const data: RoomData = await response.json();
        if (!data.current) {
          setKicked(true);
          setRoomData(null);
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
          setRefreshing(false);
        }
      }
    };

    // Chargement initial
    void fetchRoomData();
    
    // Rafraîchir toutes les 5 secondes pour voir les nouveaux participants (sans affichage de chargement)
    const interval = setInterval(() => void fetchRoomData(), 5000);
    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [roomId, refreshVersion]);

  const handleStage = async (action: 'prepare' | 'start') => {
    try {
      setActionLoading(action);
      setError(null);
      const response = await fetch(`/api/rooms/${roomId}/stage`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(getRoomApiMessage(data.error, 'Impossible de changer l’étape.'));
      setRefreshVersion((version) => version + 1);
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

      setRoomData({
        ...roomData,
        room: { ...roomData.room, name: editingName.trim() },
      });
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

      // Rafraîchir les données
      const refreshResponse = await fetch(`/api/rooms/${roomId}`);
      const refreshedData = await refreshResponse.json();
      if (!refreshResponse.ok) {
        throw new Error(getRoomApiMessage(refreshedData.error, 'Impossible de recharger le salon.'));
      }
      setRoomData(refreshedData);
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
  const allReady = participants.length >= 2 && categories.length > 0
    && participants.every((participant) => roomData.progress.find((p) => p.participantId === participant.id)?.completed === categories.length);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      {error && <Alert variant="destructive"><AlertTitle>Action impossible</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <Badge variant="outline">Salon</Badge>
              <CardTitle className="text-2xl sm:text-3xl">{room.name}</CardTitle>
              <CardDescription>
                Code <span className="font-mono font-semibold tracking-widest text-foreground">{room.code}</span>
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">
                {room.status ? roomStatusLabels[room.status] ?? room.status : 'Statut inconnu'}
              </Badge>
              {isHost && (
                <Badge>
                  <ShieldCheck aria-hidden="true" />
                  Hôte
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-muted/50 p-4">
            <p className="text-sm text-muted-foreground">Participants</p>
            <p className="mt-1 flex items-center gap-2 font-heading text-2xl font-semibold">
              <UsersRound aria-hidden="true" className="size-5 text-primary" />
              {participants.length}
              <span className="text-base font-normal text-muted-foreground">/ {playerLimit}</span>
            </p>
          </div>
          <div className="rounded-xl bg-muted/50 p-4">
            <p className="text-sm text-muted-foreground">Lien à partager</p>
            <p className="mt-1 break-all font-mono text-sm font-medium text-foreground">
              {shareUrl || 'Adresse réseau indisponible'}
            </p>
            {shareUrl && <QRCodeSVG value={shareUrl} size={160} marginSize={2} title="QR code d’invitation" className="mt-3 max-w-full rounded bg-white" />}
            {!shareUrl && <p className="mt-2 text-sm text-muted-foreground">Configurez une adresse réseau pour partager le salon par QR code.</p>}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Catégories</CardTitle>
        </CardHeader>
        <CardContent>
          {categories.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune catégorie n’a été configurée pour ce salon.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <li key={category.id}><Badge variant="secondary">{displayCategoryLabel(category.label)}</Badge></li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {room.status === 'CREATION' && isHost && (
        <Card><CardHeader><CardTitle>Préparer la partie</CardTitle>
          <CardDescription>Au moins deux joueurs sont nécessaires. Les inscriptions fermeront à cette étape.</CardDescription></CardHeader>
          <CardFooter><Button onClick={() => void handleStage('prepare')} disabled={participants.length < 2 || actionLoading !== null}>Préparer la partie</Button></CardFooter>
        </Card>
      )}
      {room.status === 'SUBMISSION' && (
        <>
          <TrackPreparation roomId={roomId} categories={categories} submissions={roomData.submissions}
            onSaved={() => setRefreshVersion((version) => version + 1)} />
          {isHost && <Card><CardHeader><CardTitle>Lancer la partie</CardTitle>
            <CardDescription>Chaque joueur doit avoir enregistré un morceau pour chaque catégorie.</CardDescription></CardHeader>
            <CardFooter><Button onClick={() => void handleStage('start')} disabled={!allReady || actionLoading !== null}>Lancer la partie</Button></CardFooter>
          </Card>}
        </>
      )}
      {room.status === 'PLAYING' && <Card><CardHeader><CardTitle>Partie lancée</CardTitle>
        <CardDescription>Les manches seront disponibles prochainement.</CardDescription></CardHeader></Card>}

      {isHost && (
        <Card>
          <CardHeader>
            <CardTitle>Actions de l’hôte</CardTitle>
            <CardDescription>Gérez le nom et les participants de votre salon.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="room-name">Renommer le salon</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="room-name"
                  type="text"
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value)}
                  placeholder="Nouveau nom du salon"
                />
                <Button
                  onClick={handleUpdateRoomName}
                  disabled={actionLoading === 'rename' || !editingName.trim()}
                  className="shrink-0"
                >
                  {actionLoading === 'rename' ? (
                    <LoaderCircle aria-hidden="true" className="animate-spin" />
                  ) : (
                    <Pencil aria-hidden="true" />
                  )}
                  {actionLoading === 'rename' ? 'Enregistrement…' : 'Renommer'}
                </Button>
              </div>
            </div>
            <Button
              variant="destructive"
              onClick={handleDeleteRoom}
              disabled={actionLoading === 'delete'}
            >
              {actionLoading === 'delete' ? (
                <LoaderCircle aria-hidden="true" className="animate-spin" />
              ) : (
                <Trash2 aria-hidden="true" />
              )}
              {actionLoading === 'delete' ? 'Suppression…' : 'Supprimer le salon'}
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1">
              <CardTitle>Participants</CardTitle>
              <CardDescription>{participants.length} sur {playerLimit} joueurs</CardDescription>
            </div>
            <Badge variant="outline" className="gap-1.5">
              <RefreshCw aria-hidden="true" className={refreshing ? 'size-3 animate-spin' : 'size-3'} />
              {refreshing ? 'Actualisation' : 'En direct'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {participants.length === 0 ? (
            <p className="rounded-xl bg-muted/50 px-4 py-6 text-center text-sm text-muted-foreground">
              Aucun participant pour le moment. Partagez le code pour démarrer.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {participants.map((participant) => (
                <li
                  key={participant.id}
                  className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
                      {participant.userName.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="font-medium">{participant.userName}</span>
                    {participant.isHost && <Badge variant="secondary">Hôte</Badge>}
                    {room.status === 'SUBMISSION' && <span className="text-sm text-muted-foreground">
                      {roomData.progress.find((p) => p.participantId === participant.id)?.completed ?? 0}/{categories.length}
                    </span>}
                  </div>
                  {isHost && !participant.isHost && (room.status === 'CREATION' || room.status === 'SUBMISSION') && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleRemoveParticipant(participant.id, participant.userName)}
                      disabled={actionLoading === `remove_${participant.id}`}
                    >
                      {actionLoading === `remove_${participant.id}` ? (
                        <LoaderCircle aria-hidden="true" className="animate-spin" />
                      ) : (
                        <Trash2 aria-hidden="true" />
                      )}
                      {actionLoading === `remove_${participant.id}` ? 'Retrait…' : 'Retirer'}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
        <CardFooter className="border-t flex-col items-start gap-1">
          <p className="text-sm font-medium">Code à partager</p>
          <p className="font-mono text-lg font-semibold tracking-widest text-primary">{room.code}</p>
          {shareUrl && <p className="break-all text-xs text-muted-foreground">{shareUrl}</p>}
        </CardFooter>
      </Card>
    </div>
  );
}
