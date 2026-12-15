import { useState } from 'react';
import { Button } from '@components/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@components/components/ui/card';
import { Input } from '@components/components/ui/input';
import { Label } from '@components/components/ui/label';
import type { MediaTrack } from '../../utils/media';
import { getRoomApiMessage } from './roomApiMessages';

type Selection = {
  categoryId: string; title: string; artist: string; provider: 'itunes' | null;
  providerTrackId: string | null; artworkUrl: string | null; previewSeconds: number;
};

type CategoryState = {
  query: string; results: MediaTrack[]; track: MediaTrack | null; previewSeconds: number; searched: boolean;
};

export default function TrackPreparation({ roomId, categories, submissions, onSaved }: {
  roomId: string;
  categories: { id: string; label: string }[];
  submissions: Selection[];
  onSaved: () => void;
}) {
  const [values, setValues] = useState<Record<string, CategoryState>>(() =>
    Object.fromEntries(categories.map((category) => {
      const saved = submissions.find((submission) => submission.categoryId === category.id);
      const track: MediaTrack | null = saved?.provider === 'itunes' && saved.providerTrackId
        ? { id: saved.providerTrackId, provider: 'itunes', title: saved.title, artist: saved.artist,
          artworkUrl: saved.artworkUrl, durationSeconds: null }
        : null;
      return [category.id, { query: saved ? `${saved.title} ${saved.artist}` : '',
        results: [], track, previewSeconds: saved?.previewSeconds ?? 30, searched: false }];
    })));
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const update = (categoryId: string, changes: Partial<CategoryState>) =>
    setValues((current) => ({ ...current, [categoryId]: { ...current[categoryId], ...changes } }));

  const search = async (categoryId: string) => {
    setBusy(categoryId);
    setError(null);
    try {
      const params = new URLSearchParams({ roomId, q: values[categoryId].query });
      const response = await fetch(`/api/media/search?${params}`);
      const data: { tracks?: MediaTrack[]; error?: string } = await response.json();
      if (!response.ok) throw new Error(getRoomApiMessage(data.error, 'Recherche impossible.'));
      update(categoryId, { results: data.tracks ?? [], searched: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Recherche impossible.');
    } finally {
      setBusy(null);
    }
  };

  const save = async (categoryId: string) => {
    const value = values[categoryId];
    if (!value.track) return;
    setBusy(categoryId);
    setError(null);
    setSaved(null);
    try {
      const response = await fetch(`/api/rooms/${roomId}/submissions`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categoryId, provider: value.track.provider,
          providerTrackId: value.track.id, previewSeconds: value.previewSeconds }),
      });
      const data: { error?: string } = await response.json();
      if (!response.ok) throw new Error(getRoomApiMessage(data.error, 'Impossible d’enregistrer ce morceau.'));
      setSaved(categoryId);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’enregistrer ce morceau.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Préparer vos morceaux</CardTitle>
        <CardDescription>Choisissez un morceau par catégorie. Vos choix restent secrets, même pour l’hôte.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {categories.map((category) => {
          const value = values[category.id];
          return (
            <section key={category.id} className="space-y-3 rounded-xl border p-4">
              <h3 className="font-semibold">{category.label}</h3>
              <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void search(category.id); }}>
                <Label className="sr-only" htmlFor={`search-${category.id}`}>Rechercher un morceau</Label>
                <Input id={`search-${category.id}`} value={value.query} maxLength={200}
                  onChange={(event) => update(category.id, { query: event.target.value })} />
                <Button type="submit" disabled={busy !== null || value.query.trim().length < 2}>Rechercher</Button>
              </form>
              {value.searched && value.results.length === 0 && <p>Aucun extrait disponible pour cette recherche.</p>}
              {value.results.length > 0 && (
                <ul className="space-y-1">
                  {value.results.map((track) => (
                    <li key={track.id}>
                      <Button type="button" variant="outline" className="h-auto whitespace-normal text-left"
                        onClick={() => { update(category.id, { track, results: [], searched: false }); setSaved(null); }}>
                        {track.title} — {track.artist}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              {value.track && <p>Choix : {value.track.title} — {value.track.artist}</p>}
              {!value.track && value.query && <p className="text-sm text-muted-foreground">Sélectionnez un résultat pour ce morceau.</p>}
              <div className="space-y-1">
                <Label htmlFor={`duration-${category.id}`}>Durée de l’extrait (10–30 s)</Label>
                <Input id={`duration-${category.id}`} type="number" min={10} max={30} step={1} value={value.previewSeconds}
                  onChange={(event) => { update(category.id, { previewSeconds: event.target.valueAsNumber }); setSaved(null); }} />
              </div>
              <Button type="button" onClick={() => void save(category.id)}
                disabled={busy !== null || !value.track || !Number.isInteger(value.previewSeconds)
                  || value.previewSeconds < 10 || value.previewSeconds > 30}>
                {busy === category.id ? 'Chargement…' : 'Enregistrer'}
              </Button>
              {saved === category.id && <span className="ml-3 text-sm" role="status">Enregistré</span>}
            </section>
          );
        })}
      </CardContent>
    </Card>
  );
}
