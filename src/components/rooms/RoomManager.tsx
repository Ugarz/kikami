import { useState, useEffect } from 'react';

interface Room {
  id: string;
  code: string;
  name: string;
  maxPlayers: number;
  isAsync: boolean;
  status: string;
  createdAt: string;
}

interface Participant {
  id: string;
  roomId: string;
  userId: string;
  userName: string;
  isHost: boolean;
  joinedAt: string;
}

interface RoomData {
  room: Room;
  participants: Participant[];
}

export default function RoomManager({ roomId }: { roomId: string }) {
  const [roomData, setRoomData] = useState<RoomData | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingName, setEditingName] = useState<string>('');
  const [isHost, setIsHost] = useState<boolean>(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [kicked, setKicked] = useState<boolean>(false);

  // Récupérer l'état d'hôte depuis sessionStorage
  useEffect(() => {
    const storedHostStatus = sessionStorage.getItem(`room_${roomId}_isHost`);
    if (storedHostStatus === 'true') {
      setIsHost(true);
    }
  }, [roomId]);

  // Récupérer les données de la room
  useEffect(() => {
    const fetchRoomData = async (isInitial: boolean = false) => {
      try {
        if (isInitial) {
          setInitialLoading(true);
        } else {
          setRefreshing(true);
        }
        const response = await fetch(`/api/rooms/${roomId}`);
        
        if (!response.ok) {
          // Si la room n'existe plus (supprimée), rediriger
          if (response.status === 404) {
            sessionStorage.removeItem(`room_${roomId}_userName`);
            sessionStorage.removeItem(`room_${roomId}_isHost`);
            sessionStorage.removeItem(`room_${roomId}_participantId`);
            window.location.href = '/';
            return;
          }
          throw new Error('Room not found');
        }

        const data = await response.json();
        setRoomData(data);
        
        // Vérifier si l'utilisateur actuel est l'hôte
        const currentUserName = sessionStorage.getItem(`room_${roomId}_userName`);
        if (currentUserName) {
          // Vérifier si l'utilisateur est toujours dans la room
          const isStillInRoom = data.participants.some(
            (p: Participant) => p.userName === currentUserName
          );
          
          if (!isStillInRoom) {
            // L'utilisateur a été retiré de la room
            sessionStorage.removeItem(`room_${roomId}_userName`);
            sessionStorage.removeItem(`room_${roomId}_isHost`);
            sessionStorage.removeItem(`room_${roomId}_participantId`);
            // Ne pas recharger la page, juste afficher un message
            setKicked(true);
            setRoomData(null);
            return;
          }
          
          const hostParticipant = data.participants.find(
            (p: Participant) => p.isHost && p.userName === currentUserName
          );
          if (hostParticipant) {
            setIsHost(true);
            sessionStorage.setItem(`room_${roomId}_isHost`, 'true');
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load room');
      } finally {
        setInitialLoading(false);
        setRefreshing(false);
      }
    };

    // Chargement initial
    fetchRoomData(true);
    
    // Rafraîchir toutes les 5 secondes pour voir les nouveaux participants (sans affichage de chargement)
    const interval = setInterval(() => fetchRoomData(false), 5000);
    return () => clearInterval(interval);
  }, [roomId]);

  const handleDeleteRoom = async () => {
    if (!roomData || !isHost) return;
    
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette room ?')) {
      return;
    }

    try {
      setActionLoading('delete');
      const response = await fetch(`/api/rooms/${roomId}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to delete room');
      }

      // Rediriger vers la page d'accueil
      window.location.href = '/';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete room');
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
        throw new Error(data.error || 'Failed to update room name');
      }

      setRoomData({
        ...roomData,
        room: { ...roomData.room, name: editingName.trim() },
      });
      setEditingName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update room name');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRemoveParticipant = async (participantId: string, participantName: string) => {
    if (!roomData || !isHost) return;
    
    if (!confirm(`Retirer ${participantName} de la room ?`)) {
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
        throw new Error(data.error || 'Failed to remove participant');
      }

      // Rafraîchir les données
      const refreshResponse = await fetch(`/api/rooms/${roomId}`);
      if (refreshResponse.ok) {
        const refreshedData = await refreshResponse.json();
        setRoomData(refreshedData);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove participant');
    } finally {
      setActionLoading(null);
    }
  };

  if (initialLoading) {
    return <div>Chargement de la room...</div>;
  }

  if (error) {
    return <div style={{ color: 'red' }}>{error}</div>;
  }

  if (!roomData) {
    return <div>Room introuvable</div>;
  }

  // Si l'utilisateur a été retiré de la room
  if (kicked) {
    return (
      <div style={{
        maxWidth: '500px',
        margin: '50px auto',
        padding: '30px',
        background: '#ffebee',
        borderRadius: '12px',
        textAlign: 'center',
        border: '1px solid #f44336'
      }}>
        <h2 style={{ color: '#f44336', marginBottom: '20px' }}>
          Vous avez été retiré de la room
        </h2>
        <p style={{ marginBottom: '20px' }}>
          L'hôte vous a retiré de cette partie.
        </p>
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
          <button
            onClick={() => window.location.href = '/join'}
            style={{
              padding: '12px 24px',
              background: '#4CAF50',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer'
            }}
          >
            Rejoindre une autre room
          </button>
          <button
            onClick={() => {
              // Nettoyer et revenir au formulaire
              sessionStorage.removeItem(`room_${roomId}_userName`);
              sessionStorage.removeItem(`room_${roomId}_isHost`);
              sessionStorage.removeItem(`room_${roomId}_participantId`);
              window.dispatchEvent(new Event('storage'));
            }}
            style={{
              padding: '12px 24px',
              background: '#2196F3',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer'
            }}
          >
            Rejoindre à nouveau
          </button>
        </div>
      </div>
    );
  }

  const { room, participants } = roomData;

  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: '20px' }}>
        <h1>Room: {room.name}</h1>
        <p>Code: <strong>{room.code}</strong></p>
        <p>
          Statut: {room.status} | Joueurs: {participants.length}/{room.maxPlayers}
        </p>
        
        {isHost && (
          <div style={{ marginTop: '10px' }}>
            <span style={{ 
              background: '#4CAF50', 
              color: 'white', 
              padding: '4px 8px', 
              borderRadius: '4px',
              fontSize: '12px'
            }}>
              HÔTE
            </span>
          </div>
        )}
      </div>

      {/* Actions de l'hôte */}
      {isHost && (
        <div style={{ 
          background: '#f5f5f5', 
          padding: '15px', 
          borderRadius: '8px',
          marginBottom: '20px'
        }}>
          <h3>Actions de l'hôte</h3>
          
          {/* Modifier le nom */}
          <div style={{ marginBottom: '10px' }}>
            <input
              type="text"
              value={editingName}
              onChange={(e) => setEditingName(e.target.value)}
              placeholder="Nouveau nom de la room"
              style={{ padding: '8px', marginRight: '10px', borderRadius: '4px' }}
            />
            <button
              onClick={handleUpdateRoomName}
              disabled={actionLoading === 'rename' || !editingName.trim()}
              style={{ padding: '8px 16px', borderRadius: '4px' }}
            >
              {actionLoading === 'rename' ? 'Enregistrement...' : 'Renommer'}
            </button>
          </div>

          {/* Supprimer la room */}
          <button
            onClick={handleDeleteRoom}
            disabled={actionLoading === 'delete'}
            style={{
              padding: '8px 16px',
              background: '#f44336',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
          >
            {actionLoading === 'delete' ? 'Suppression...' : 'Supprimer la room'}
          </button>
        </div>
      )}

      {/* Liste des participants */}
      <div style={{ marginTop: '30px' }}>
        <h3>
          Participants ({participants.length}/{room.maxPlayers})
          {refreshing && (
            <span style={{ 
              marginLeft: '10px', 
              fontSize: '12px',
              color: '#999'
            }}>
              (rafraîchissement...)
            </span>
          )}
        </h3>
        
        {participants.length === 0 ? (
          <p>Aucun participant pour l'instant.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {participants.map((participant) => (
              <li
                key={participant.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '10px',
                  borderBottom: '1px solid #eee',
                  background: participant.isHost ? '#f0fff0' : 'white'
                }}
              >
                <span>
                  <strong>{participant.userName}</strong>
                  {participant.isHost && (
                    <span style={{ 
                      marginLeft: '10px', 
                      color: '#4CAF50',
                      fontSize: '12px'
                    }}>
                      (Hôte)
                    </span>
                  )}
                </span>
                
                {isHost && !participant.isHost && (
                  <button
                    onClick={() => handleRemoveParticipant(
                      participant.id, 
                      participant.userName
                    )}
                    disabled={actionLoading === `remove_${participant.id}`}
                    style={{
                      background: '#ff9800',
                      color: 'white',
                      border: 'none',
                      borderRadius: '4px',
                      padding: '4px 8px',
                      cursor: 'pointer'
                    }}
                  >
                    {actionLoading === `remove_${participant.id}` 
                      ? 'Retrait...' 
                      : 'Retirer'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Lien pour partager */}
      <div style={{ marginTop: '30px', padding: '15px', background: '#f0f0f0', borderRadius: '8px' }}>
        <p>
          <strong>Partager cette room:</strong> {window.location.href}
        </p>
        <p>
          <strong>Code:</strong> {room.code}
        </p>
      </div>
    </div>
  );
}
