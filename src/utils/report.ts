export interface ReportAnswer {
  player: string;
  answered: boolean;
  title: string;
  artist: string;
  category: string;
  owner: string;
  correct: { title: boolean; artist: boolean; category: boolean; owner: boolean };
  points: number;
}

export interface ReportTrack {
  id: string;
  categoryId: string;
  category: string;
  title: string;
  artist: string;
  owner: string;
  answers: ReportAnswer[];
}

export function groupByCategory(tracks: ReportTrack[]): { categoryId: string; category: string; tracks: ReportTrack[] }[] {
  const groups = new Map<string, { categoryId: string; category: string; tracks: ReportTrack[] }>();
  for (const track of tracks) {
    const group = groups.get(track.categoryId) ?? { categoryId: track.categoryId, category: track.category, tracks: [] };
    group.tracks.push(track);
    groups.set(track.categoryId, group);
  }
  return [...groups.values()];
}
