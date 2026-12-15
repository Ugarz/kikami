import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';
import { Button } from '@components/components/ui/button';
import { Card, CardContent } from '@components/components/ui/card';
import { groupByCategory, type ReportTrack } from '../../utils/report';

interface ReportData {
  participants: string[];
  tracks: ReportTrack[];
}

function Verdict({ ok, children }: { ok: boolean; children: string }) {
  return (
    <span className={ok ? 'text-green-600' : 'text-muted-foreground'}>
      {ok ? <Check aria-label="Correct" className="mr-1 inline size-3" /> : <X aria-label="Incorrect" className="mr-1 inline size-3" />}
      {children || '—'}
    </span>
  );
}

interface Anchor {
  trackId: string;
  rect: DOMRect;
  pinned: boolean;
}

const MARGIN = 8;
const POPOVER_WIDTH = 340;

function AnswersContent({ track }: { track: ReportTrack }) {
  return (
    <>
      <p className="font-medium">
        {track.title} · {track.artist} · {track.category} · {track.owner}
      </p>
      <ul className="space-y-2">
        {track.answers.map((answer) => (
          <li key={answer.player} className="rounded-md bg-muted/50 p-2">
            <div className="flex items-center justify-between">
              <span className="font-medium">{answer.player}</span>
              <span>{answer.points} pt{answer.points > 1 ? 's' : ''}</span>
            </div>
            {answer.answered ? (
              <div className="mt-1 grid grid-cols-1 gap-x-2 gap-y-0.5 min-[400px]:grid-cols-2">
                <Verdict ok={answer.correct.title}>{answer.title}</Verdict>
                <Verdict ok={answer.correct.artist}>{answer.artist}</Verdict>
                <Verdict ok={answer.correct.category}>{answer.category}</Verdict>
                <Verdict ok={answer.correct.owner}>{answer.owner}</Verdict>
              </div>
            ) : <p className="text-muted-foreground">Pas de réponse</p>}
          </li>
        ))}
      </ul>
    </>
  );
}

// Rendered in a portal with fixed positioning so the table never clips it
function AnswersPopover({ track, anchor, onClose }: { track: ReportTrack; anchor: Anchor; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<React.CSSProperties>({ visibility: 'hidden' });
  const [sheet, setSheet] = useState(false);

  useLayoutEffect(() => {
    const isSheet = window.innerWidth < 640;
    setSheet(isSheet);
    if (isSheet) return setStyle({});
    const width = Math.min(POPOVER_WIDTH, window.innerWidth - 2 * MARGIN);
    const height = ref.current?.offsetHeight ?? 0;
    const left = Math.min(Math.max(MARGIN, anchor.rect.left), window.innerWidth - width - MARGIN);
    const below = window.innerHeight - anchor.rect.bottom - MARGIN;
    const above = anchor.rect.top - MARGIN;
    const placeBelow = height <= below || below >= above;
    const maxHeight = Math.max(160, placeBelow ? below : above);
    const top = placeBelow ? anchor.rect.bottom + 4 : Math.max(MARGIN, anchor.rect.top - Math.min(height, maxHeight) - 4);
    setStyle({ left, top, width, maxHeight });
  }, [anchor, track]);

  const panel = (
    <div ref={ref} role="dialog" aria-label={`Réponses pour ${track.title}`} style={style}
      className={sheet
        ? 'fixed inset-x-0 bottom-0 z-50 max-h-[80vh] space-y-3 overflow-y-auto rounded-t-2xl border border-border bg-popover p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-sm text-popover-foreground shadow-2xl'
        : 'fixed z-50 space-y-2 overflow-y-auto rounded-xl border border-border bg-popover p-3 text-xs text-popover-foreground shadow-lg'}>
      <AnswersContent track={track} />
      {(sheet || anchor.pinned) && (
        <Button type="button" variant="outline" className="w-full" onClick={onClose}>Fermer</Button>
      )}
    </div>
  );
  return createPortal(
    sheet ? (
      <>
        <div className="fixed inset-0 z-40 bg-black/40" onClick={onClose} aria-hidden="true" />
        {panel}
      </>
    ) : panel,
    document.body,
  );
}

export default function Report({ roomId }: { roomId: string }) {
  const [data, setData] = useState<ReportData | null>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/rooms/${roomId}/report`, { signal: controller.signal })
      .then(async (response) => (response.ok ? setData(await response.json()) : undefined))
      .catch(() => undefined);
    return () => controller.abort();
  }, [roomId]);

  useEffect(() => {
    if (!anchor) return;
    const close = () => setAnchor(null);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    const onScroll = (e: Event) => {
      if (!(e.target instanceof Element && e.target.closest('[role="dialog"]'))) close();
    };
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [anchor]);

  const tracks = data?.tracks ?? [];
  const groups = useMemo(() => groupByCategory(tracks), [tracks]);
  if (!data) return null;

  const open = (track: ReportTrack, element: HTMLElement, pinned: boolean) =>
    setAnchor({ trackId: track.id, rect: element.getBoundingClientRect(), pinned });
  const current = anchor ? tracks.find((track) => track.id === anchor.trackId) : undefined;

  return (
    <div className="space-y-4">
      <h2 className="font-heading text-xl font-semibold">Récapitulatif des morceaux</h2>
      <p className="text-sm text-muted-foreground">Touchez ou survolez un morceau pour voir les réponses de chacun.</p>
      <Card>
        <CardContent>
          {tracks.length === 0 ? <p className="py-4 text-sm text-muted-foreground">Aucun morceau.</p> : (
            <table className="w-full text-left text-sm">
              <thead className="text-muted-foreground">
                <tr><th className="py-2 pr-3 font-medium">Morceau</th><th className="py-2 font-medium">Proposé par</th></tr>
              </thead>
              <tbody>
                {groups.map((group) => (
                  <Fragment key={group.categoryId}>
                    <tr><th colSpan={2} scope="colgroup" className="bg-muted/50 px-2 py-1.5 text-left text-xs font-semibold uppercase tracking-wide">
                      {group.category}
                    </th></tr>
                    {group.tracks.map((track) => (
                      <tr key={track.id} tabIndex={0} aria-expanded={anchor?.trackId === track.id}
                        className="min-h-11 cursor-pointer border-b border-border outline-none focus-visible:bg-muted/50 hover:bg-muted/30 active:bg-muted/50"
                        onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !anchor?.pinned) open(track, e.currentTarget, false); }}
                        onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !anchor?.pinned) setAnchor(null); }}
                        onFocus={(e) => { if (!anchor?.pinned) open(track, e.currentTarget, false); }}
                        onBlur={() => { if (!anchor?.pinned) setAnchor(null); }}
                        onClick={(e) => (anchor?.pinned && anchor.trackId === track.id ? setAnchor(null) : open(track, e.currentTarget, true))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            if (anchor?.pinned && anchor.trackId === track.id) setAnchor(null);
                            else open(track, e.currentTarget, true);
                          }
                        }}>
                        <td className="py-2.5 pr-3 pl-2">
                          <span className="block font-medium">{track.title}</span>
                          <span className="block text-muted-foreground">{track.artist}</span>
                        </td>
                        <td className="py-2.5 pr-2 align-top">{track.owner}</td>
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
      {anchor && current && <AnswersPopover track={current} anchor={anchor} onClose={() => setAnchor(null)} />}
    </div>
  );
}
