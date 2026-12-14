import { useState } from 'react';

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
        console.error(data.error)
        throw new Error(data.error || 'Failed to create room');
      }

      // Stocker les informations dans sessionStorage
      // Le créateur de la room est automatiquement l'hôte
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
      <div id="container">
        <h2>Room créée avec succès !</h2>
        <p>
          Code de la room: <strong>{success.roomCode}</strong>
        </p>
        <p>Partagez ce code avec vos amis pour qu'ils rejoignent la partie.</p>
        <p>
          <a href={success.roomUrl}>Aller à la room</a>
        </p>
      </div>
    );
  }

  return (
    <div id="container">
      <h2>Création d'une room</h2>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <form onSubmit={handleSubmit}>
        <div>
          <input
            type="text"
            placeholder="Nom de la room"
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div>
          <label htmlFor="maxPlayers">Nombre de joueurs maximum</label>
          <input
            type="number"
            id="maxPlayers"
            name="maxPlayers"
            min="2"
            max="10"
            value={maxPlayers}
            onChange={(e) => setMaxPlayers(Number(e.target.value))}
          />
        </div>
        <div>
          <label htmlFor="timeLimit">Durée limite par manche (en secondes)</label>
          <input
            type="number"
            id="timeLimit"
            name="timeLimit"
            min="10"
            max="300"
            value={timeLimit}
            onChange={(e) => setTimeLimit(Number(e.target.value))}
          />
        </div>
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Création...' : 'Créer'}
        </button>
      </form>
    </div>
  );
}
