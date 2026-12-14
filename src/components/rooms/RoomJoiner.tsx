import { useState } from 'react';

export default function RoomJoiner() {
  const [roomCode, setRoomCode] = useState('');
  const [userName, setUserName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [similarWarning, setSimilarWarning] = useState<string | null>(null);
  const [roomUrl, setRoomUrl] = useState<string | null>(null);
  const [isHost, setIsHost] = useState<boolean>(false);

  // Vérification de similarité en temps réel
  const checkSimilarity = async (username: string, code: string) => {
    if (!username.trim() || !code.trim()) {
      setSimilarWarning(null);
      return;
    }

    try {
      const response = await fetch(`/api/check-username-by-code?roomCode=${encodeURIComponent(code)}&username=${encodeURIComponent(username)}`);
      const data = await response.json();
      
      if (data.isSimilar) {
        setSimilarWarning(data.message);
      } else {
        setSimilarWarning(null);
      }
    } catch (error) {
      setSimilarWarning(null);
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

      setRoomUrl(data.room.url);
      setIsHost(data.isHost);
      
      // Stocker les informations dans sessionStorage
      sessionStorage.setItem(`room_${data.room.id}_userName`, userName);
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
      <div>
        <h2>Room rejointe avec succès !</h2>
        {isHost && <p>Tu es l'hôte de cette room.</p>}
        <p>
          <a href={roomUrl}>Aller à la room</a>
        </p>
      </div>
    );
  }

  return (
    <div>
      <h2>Rejoindre une room</h2>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      {similarWarning && !error && (
        <p style={{ color: '#ff9800', fontSize: '14px' }}>
          ⚠️ {similarWarning}
        </p>
      )}
      <form onSubmit={handleSubmit}>
        <div>
          <label htmlFor="roomCode">Code de la room</label>
          <input
            type="text"
            id="roomCode"
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            maxLength={4}
            placeholder="ex: KIKA"
            required
          />
        </div>
        <div>
          <label htmlFor="userName">Votre pseudo</label>
          <input
            type="text"
            id="userName"
            value={userName}
            onChange={(e) => {
              setUserName(e.target.value);
              checkSimilarity(e.target.value, roomCode);
            }}
            required
          />
        </div>
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Rejoindre...' : 'Rejoindre'}
        </button>
      </form>
    </div>
  );
}
