import { useEffect, useState } from 'react';
import { ArrowRight, CircleAlert, CircleCheck, LoaderCircle, Music2, Plus } from 'lucide-react';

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
import { getRoomApiMessage } from './roomApiMessages';
import { slugify, type CategoryInput } from '../../utils/categories';
import { LABEL_MAX_LENGTH, NAME_MAX_LENGTH, type RoomMode } from '../../db/types';

export default function RoomCreator() {
  const [name, setName] = useState('');
  const [userName, setUserName] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [timeLimit, setTimeLimit] = useState(120);
  const [mode, setMode] = useState<RoomMode>('adult');
  const [catalog, setCatalog] = useState<CategoryInput[]>([]);
  const [customs, setCustoms] = useState<CategoryInput[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [customLabel, setCustomLabel] = useState('');
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ roomCode: string; roomUrl: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const loadCatalog = async () => {
      setLoadingCatalog(true);
      setCatalogError(null);
      try {
        const response = await fetch(`/api/categories?mode=${mode}`, { signal: controller.signal });
        if (!response.ok) throw new Error('Impossible de charger les catégories.');
        const data = await response.json();
        const valid = Array.isArray(data.categories) && data.categories.every(
          (item: CategoryInput) => typeof item?.slug === 'string' && typeof item?.label === 'string');
        if (!valid) throw new Error('Le catalogue des catégories est invalide.');
        const slugs = new Set<string>([...data.categories.map((item: CategoryInput) => item.slug), ...customs.map((item) => item.slug)]);
        setCatalog(data.categories);
        setSelected((items) => items.filter((item) => slugs.has(item)));
      } catch (err) {
        if (!controller.signal.aborted) {
          setCatalogError(err instanceof Error && !(err instanceof TypeError) && !(err instanceof SyntaxError)
            ? err.message : 'Impossible de charger les catégories.');
        }
      } finally {
        if (!controller.signal.aborted) setLoadingCatalog(false);
      }
    };
    void loadCatalog();
    return () => controller.abort();
  }, [catalogAttempt, mode]);

  const addCategory = () => {
    const label = customLabel.trim();
    if (!label || label.length > LABEL_MAX_LENGTH) {
      setCategoryError(`Saisissez une catégorie de ${LABEL_MAX_LENGTH} caractères maximum.`);
      return;
    }
    const slug = slugify(label);
    if (!slug) {
      setCategoryError('Saisissez une catégorie contenant des lettres ou des chiffres.');
      return;
    }
    if (!catalog.some((item) => item.slug === slug) && !customs.some((item) => item.slug === slug)) {
      setCustoms((items) => [...items, { slug, label }]);
    }
    setSelected((items) => items.includes(slug) ? items : [...items, slug]);
    setCustomLabel('');
    setCategoryError(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (selected.length === 0 || loadingCatalog || catalogError) return;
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
          userName,
          maxPlayers,
          timeLimit,
          mode,
          categories: [...catalog, ...customs].filter((item) => selected.includes(item.slug)),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(getRoomApiMessage(data.error, 'Impossible de créer le salon.'));
      }

      setSuccess({
        roomCode: data.room.code,
        roomUrl: data.room.url,
      });
    } catch (err) {
      setError(err instanceof Error && !(err instanceof TypeError) && !(err instanceof SyntaxError)
        ? err.message : 'Une erreur est survenue.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (success) {
    return (
      <Card className="w-full">
        <CardHeader>
          <Badge variant="secondary" className="mb-1 w-fit">
            <CircleCheck aria-hidden="true" />
            Salon créé
          </Badge>
          <CardTitle>Votre partie est prête</CardTitle>
          <CardDescription>
            Partagez le code avec vos amis pour qu’ils puissent vous rejoindre.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Alert>
            <Music2 aria-hidden="true" />
            <AlertTitle>Code du salon</AlertTitle>
            <AlertDescription className="font-mono text-lg font-semibold tracking-widest text-foreground">
              {success.roomCode}
            </AlertDescription>
          </Alert>
        </CardContent>
        <CardFooter>
          <a href={success.roomUrl} className={buttonVariants({ size: 'lg' })}>
            Ouvrir le salon
            <ArrowRight aria-hidden="true" />
          </a>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Configurez votre salon</CardTitle>
        <CardDescription>
          Choisissez un nom et les paramètres de votre partie.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {error && (
          <Alert variant="destructive" className="mb-6">
            <CircleAlert aria-hidden="true" />
            <AlertTitle>Création impossible</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form className="space-y-5" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="room-name">Nom du salon</Label>
            <Input
              type="text"
              id="room-name"
              name="name"
              placeholder="Ex. Les mélomanes"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={NAME_MAX_LENGTH}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="host-name">Votre pseudo</Label>
            <Input
              id="host-name"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              maxLength={NAME_MAX_LENGTH}
              autoComplete="nickname"
              required
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="maxPlayers">Nombre maximum de joueurs</Label>
              <Input
                type="number"
                id="maxPlayers"
                name="maxPlayers"
                min="2"
                max="10"
                value={maxPlayers}
                onChange={(e) => setMaxPlayers(Number(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="timeLimit">Durée d’un tour</Label>
              <select
                id="timeLimit"
                name="timeLimit"
                value={timeLimit}
                onChange={(e) => setTimeLimit(Number(e.target.value))}
                className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
              >
                {[1, 2, 3, 4, 5].map((minutes) => (
                  <option key={minutes} value={minutes * 60}>{minutes} min</option>
                ))}
              </select>
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Mode de jeu</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {([['adult', 'Adulte', 'Toutes les catégories, y compris pour adultes.'],
                ['kids', 'Enfants', 'Uniquement des catégories adaptées à tous les âges.']] as const).map(([value, title, help]) => (
                <label key={value} className="flex items-start gap-2 rounded-xl border border-border p-3 text-sm">
                  <input type="radio" name="mode" className="mt-1 accent-primary" value={value}
                    checked={mode === value} onChange={() => setMode(value)} />
                  <span><span className="font-medium">{title}</span><br /><span className="text-muted-foreground">{help}</span></span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-3" disabled={loadingCatalog || Boolean(catalogError) || isSubmitting}>
            <legend className="text-sm font-medium">Catégories</legend>
            <p className="text-sm text-muted-foreground" id="category-help">
              Choisissez au moins une catégorie. Les catégories personnalisées ne servent que pour ce salon.
            </p>
            {loadingCatalog ? (
              <p className="text-sm text-muted-foreground">Chargement des catégories…</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2" aria-describedby="category-help">
                {[...catalog, ...customs].map(({ slug, label }) => (
                  <label key={slug} className="flex items-start gap-2 rounded-xl border border-border p-3 text-sm">
                    <input
                      type="checkbox"
                      className="mt-1 accent-primary"
                      checked={selected.includes(slug)}
                      onChange={(e) => setSelected((items) => e.target.checked
                        ? [...items, slug] : items.filter((item) => item !== slug))}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            )}
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {selected.length} {selected.length > 1 ? 'sélectionnées' : 'sélectionnée'}
            </p>
            <div className="space-y-2">
              <Label htmlFor="custom-category">Ajouter une catégorie personnalisée</Label>
              <div className="flex gap-2">
                <Input
                  id="custom-category"
                  value={customLabel}
                  onChange={(e) => setCustomLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCategory();
                    }
                  }}
                  maxLength={LABEL_MAX_LENGTH}
                  placeholder="Une chanson qui me rappelle l’été"
                  aria-describedby={categoryError ? 'category-error' : undefined}
                />
                <Button type="button" variant="outline" onClick={addCategory}>
                  <Plus aria-hidden="true" />
                  Ajouter
                </Button>
              </div>
              {slugify(customLabel) && (
                <p className="text-xs text-muted-foreground">Identifiant : {slugify(customLabel)}</p>
              )}
              {categoryError && <p id="category-error" role="alert" className="text-sm text-destructive">{categoryError}</p>}
            </div>
          </fieldset>
          {catalogError && (
            <Alert variant="destructive">
              <CircleAlert aria-hidden="true" />
              <AlertTitle>Impossible de charger les catégories</AlertTitle>
              <AlertDescription>{catalogError}</AlertDescription>
              <Button type="button" variant="outline" onClick={() => setCatalogAttempt((attempt) => attempt + 1)}>
                Réessayer
              </Button>
            </Alert>
          )}

          <Button type="submit" disabled={isSubmitting || loadingCatalog || Boolean(catalogError) || selected.length === 0} className="w-full sm:w-auto">
            {isSubmitting ? (
              <>
                <LoaderCircle aria-hidden="true" className="animate-spin" />
                Création en cours…
              </>
            ) : (
              <>
                Créer le salon
                <ArrowRight aria-hidden="true" />
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
