import { useState } from 'react';
import { Button } from '@components/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@components/components/ui/card';
import { Input } from '@components/components/ui/input';
import { Label } from '@components/components/ui/label';
import { NAME_MAX_LENGTH } from '../../db/types';
import { displayCategoryLabel } from '../../utils/categories';
import { getRoomApiMessage } from './roomApiMessages';

type Selection = { categoryId: string; title: string; artist: string };

export default function TrackPreparation({ roomId, categories, submissions, onSaved }: {
  roomId: string;
  categories: { id: string; label: string }[];
  submissions: Selection[];
  onSaved: () => void;
}) {
  const [values, setValues] = useState<Record<string, { title: string; artist: string }>>(() =>
    Object.fromEntries(categories.map((category) => {
      const saved = submissions.find((submission) => submission.categoryId === category.id);
      return [category.id, { title: saved?.title ?? '', artist: saved?.artist ?? '' }];
    })));
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const save = async (categoryId: string) => {
    setSaving(categoryId);
    setError(null);
    setSaved(null);
    try {
      const response = await fetch(`/api/rooms/${roomId}/submissions`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categoryId, ...values[categoryId] }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(getRoomApiMessage(data.error, 'Impossible d’enregistrer ce morceau.'));
      setSaved(categoryId);
      onSaved();
    } catch (err) {
      setError(getRoomApiMessage(err instanceof Error ? err.message : null, 'Impossible d’enregistrer ce morceau.'));
    } finally {
      setSaving(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Préparer vos morceaux</CardTitle>
        <CardDescription>Choisissez un titre et un artiste par catégorie. Vos choix restent secrets, même pour l’hôte.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {categories.map((category) => {
          const value = values[category.id];
          return (
            <form key={category.id} className="space-y-3 rounded-xl border p-4" onSubmit={(event) => {
              event.preventDefault();
              void save(category.id);
            }}>
              <h3 className="font-semibold">{displayCategoryLabel(category.label)}</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor={`title-${category.id}`}>Titre</Label>
                  <Input id={`title-${category.id}`} value={value.title} required maxLength={NAME_MAX_LENGTH} disabled={saving === category.id}
                    onChange={(event) => {
                      setSaved(null);
                      setValues((current) => ({ ...current, [category.id]: { ...value, title: event.target.value } }));
                    }} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`artist-${category.id}`}>Artiste</Label>
                  <Input id={`artist-${category.id}`} value={value.artist} required maxLength={NAME_MAX_LENGTH} disabled={saving === category.id}
                    onChange={(event) => {
                      setSaved(null);
                      setValues((current) => ({ ...current, [category.id]: { ...value, artist: event.target.value } }));
                    }} />
                </div>
              </div>
              <Button type="submit" disabled={saving !== null || !value.title.trim() || !value.artist.trim()}>
                {saving === category.id ? 'Enregistrement…' : 'Enregistrer'}
              </Button>
              {saved === category.id && <span className="ml-3 text-sm" role="status">Enregistré</span>}
            </form>
          );
        })}
      </CardContent>
    </Card>
  );
}
