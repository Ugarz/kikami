import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@components/components/ui/card';
import { displayCategoryLabel } from '../../utils/categories';

interface ReportData {
  categories: { id: string; label: string; tracks: { title: string; artist: string; owner: string }[] }[];
}

export default function Report({ roomId }: { roomId: string }) {
  const [data, setData] = useState<ReportData | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/rooms/${roomId}/report`, { signal: controller.signal })
      .then(async (response) => (response.ok ? setData(await response.json()) : undefined))
      .catch(() => undefined);
    return () => controller.abort();
  }, [roomId]);

  if (!data) return null;
  return (
    <div className="space-y-4">
      <h2 className="font-heading text-xl font-semibold">Récapitulatif des morceaux</h2>
      {data.categories.map((category) => (
        <Card key={category.id}>
          <CardHeader><CardTitle className="text-base">{displayCategoryLabel(category.label)}</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-muted-foreground">
                <tr><th className="py-1 pr-3 font-medium">Titre</th><th className="py-1 pr-3 font-medium">Artiste</th><th className="py-1 font-medium">Proposé par</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {category.tracks.map((track, index) => (
                  <tr key={index}><td className="py-2 pr-3">{track.title}</td><td className="py-2 pr-3">{track.artist}</td><td className="py-2">{track.owner}</td></tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
