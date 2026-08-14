import { useState } from 'react';

export default function RoomJoiner() {
  const [roomCode, setRoomCode] = useState('');
  const [userName, setUserName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [roomUrl, setRoomUrl] = useState<string | null>(null);
  const [isHost, setIsHost] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch('/api/joinRoom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomCode, userName }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data.room && data.room.url) {
          // L'utilisateur est déjà dans la room
          setRoomUrl(data.room.url);
          setIsHost(false);
        } else {
          throw new Error(data.error || 'Failed to join room');
        }
        return;
      }

      setRoomUrl(data.room.url);
      setIsHost(data.isHost);
      
      // Stocker les informations dans sessionStorage
      sessionStorage.setItem(`room_${data.room.id}_userName`, userName);
      sessionStorage.setItem(`room_${data.room.id}_isHost`, data.isHost ? 'true' : 'false');
      sessionStorage.setItem(`room_${data.room.id}_participantId`, data.participantId || '');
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
            onChange={(e) => setUserName(e.target.value)}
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
