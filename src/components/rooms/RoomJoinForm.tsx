import { useState, useEffect } from 'react';

interface RoomInfo {
  room: {
    id: string;
    name: string;
    maxPlayers: number;
  };
  participants: { id: string; roomId: string; userName: string; isHost: boolean; joinedAt: string }[];
}

export default function RoomJoinForm({ roomId }: { roomId: string }) {
  const [userName, setUserName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [similarWarning, setSimilarWarning] = useState<string | null>(null);
  const [roomInfo, setRoomInfo] = useState<RoomInfo | null>(null);
  const [loadingRoomInfo, setLoadingRoomInfo] = useState(true);

  // Vérifier l'état de la room au montage
  useEffect(() => {
    const fetchRoomInfo = async () => {
      try {
        const response = await fetch(`/api/rooms/${roomId}`);
        if (response.ok) {
          const data = await response.json();
          setRoomInfo(data);
        }
      } catch (err) {
        console.error('Error fetching room info:', err);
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
      return;
    }

    try {
      const response = await fetch(`/api/rooms/${roomId}/check-username?username=${encodeURIComponent(username)}`);
      const data = await response.json();
      
      if (data.isSimilar) {
        setSimilarWarning(data.message);
      } else {
        setSimilarWarning(null);
      }
    } catch (error) {
      console.error('Error checking username similarity:', error);
      setSimilarWarning(null);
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
            setError(data.error);
          }
          return;
        }
        // Gérer l'erreur "pseudo déjà pris"
        if (data.error === 'Username already taken in this room') {
          setError('Ce pseudo est déjà pris dans cette room');
          return;
        }
        throw new Error(data.error || 'Failed to join room');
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
  const isRoomFull = roomInfo && roomInfo.participants.length >= roomInfo.room.maxPlayers;

  if (loadingRoomInfo) {
    return <div>Chargement...</div>;
  }

  // Si la room est complète, afficher un message
  if (isRoomFull) {
    return (
      <div style={{
        maxWidth: '400px',
        margin: '50px auto',
        padding: '30px',
        background: '#fff3e0',
        borderRadius: '12px',
        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
        textAlign: 'center',
        border: '1px solid #ff9800'
      }}>
        <h2 style={{ color: '#ff9800', marginBottom: '20px' }}>
          Room complète
        </h2>
        <p style={{ marginBottom: '20px' }}>
          La room "{roomInfo?.room.name}" a atteint son nombre maximum de joueurs 
          ({roomInfo?.participants.length}/{roomInfo?.room.maxPlayers}).
        </p>
        <p style={{ marginBottom: '25px', fontSize: '14px', color: '#666' }}>
          Essayez de rejoindre une autre room ou contactez l'hôte.
        </p>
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
          Voir les autres rooms
        </button>
      </div>
    );
  }

  return (
    <div style={{
      maxWidth: '400px',
      margin: '50px auto',
      padding: '30px',
      background: 'white',
      borderRadius: '12px',
      boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
      textAlign: 'center'
    }}>
      <h2 style={{ color: '#333', marginBottom: '20px' }}>
        Rejoindre la room
      </h2>
      
      {roomInfo && (
        <p style={{ color: '#666', marginBottom: '5px' }}>
          Room: <strong>{roomInfo.room.name}</strong>
        </p>
      )}
      <p style={{ color: '#666', marginBottom: '25px' }}>
        Entrez votre pseudo pour rejoindre cette partie
      </p>

      {error && (
        <div style={{
          color: '#f44336',
          background: '#ffebee',
          padding: '10px',
          borderRadius: '6px',
          marginBottom: '15px'
        }}>
          {error}
        </div>
      )}

      {similarWarning && !error && (
        <div style={{
          color: '#ff9800',
          background: '#fff3e0',
          padding: '10px',
          borderRadius: '6px',
          marginBottom: '15px',
          fontSize: '14px'
        }}>
          ⚠️ {similarWarning}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <input
          type="text"
          value={userName}
          onChange={(e) => {
            setUserName(e.target.value);
            checkSimilarity(e.target.value);
          }}
          placeholder="Votre pseudo"
          required
          style={{
            width: '100%',
            padding: '12px',
            marginBottom: '15px',
            border: '1px solid #ddd',
            borderRadius: '6px',
            fontSize: '16px'
          }}
        />

        <button
          type="submit"
          disabled={isSubmitting || !userName.trim()}
          style={{
            width: '100%',
            padding: '12px',
            background: isSubmitting ? '#999' : '#4CAF50',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            fontSize: '16px',
            cursor: isSubmitting ? 'not-allowed' : 'pointer'
          }}
        >
          {isSubmitting ? 'Rejoindre...' : 'Rejoindre la partie'}
        </button>
      </form>
    </div>
  );
}
