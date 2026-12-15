import { useEffect, useRef, useState } from 'react';
import { Button } from '@components/components/ui/button';
import { Label } from '@components/components/ui/label';
import { previewDuration } from '../../utils/media';
import { getAudioPlaybackMessage, getRoomApiMessage } from './roomApiMessages';

const VOLUME_KEY = 'kikami_host_volume';

function audioErrorMessage(element: HTMLAudioElement, unsupported = false): string {
  const code = element.error?.code ?? (unsupported ? 4 : null);
  return getAudioPlaybackMessage(code, element.canPlayType('audio/mp4; codecs="mp4a.40.2"') !== '');
}

export default function HostPlayer({ roomId, round, roundDeadline }: {
  roomId: string; round: number; roundDeadline: number;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const deadline = useRef(roundDeadline);
  const replay = useRef<() => void>(() => {});
  const rescheduleRound = useRef<() => void>(() => {});
  const [volume, setVolume] = useState(100);
  const [volumeError, setVolumeError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [expired, setExpired] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(VOLUME_KEY);
      if (saved !== null) {
        const value = Number(saved);
        if (!Number.isFinite(value) || value < 0 || value > 100) throw new Error('Invalid saved volume');
        if (audio.current) audio.current.volume = value / 100;
        setVolume(value);
      }
    } catch (error) {
      console.error('Unable to load host volume:', error);
      setVolumeError('Le volume mémorisé est indisponible sur cet appareil.');
    }
  }, []);

  useEffect(() => {
    if (audio.current) audio.current.volume = volume / 100;
  }, [volume]);

  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    const controller = new AbortController();
    let active = true;
    let ready = false;
    let duration = 30;
    let initialDeadline = 0;
    let clipDeadline = 0;
    let sequence = 0;
    let clipTimer: ReturnType<typeof setTimeout> | undefined;
    let roundTimer: ReturnType<typeof setTimeout> | undefined;
    let metadataTimer: ReturnType<typeof setTimeout> | undefined;
    let metadataHandler: (() => void) | undefined;

    const clearMetadata = () => {
      if (metadataTimer) clearTimeout(metadataTimer);
      if (metadataHandler) element.removeEventListener('loadedmetadata', metadataHandler);
      metadataHandler = undefined;
    };

    const stop = () => {
      sequence++;
      if (clipTimer) clearTimeout(clipTimer);
      element.pause();
      if (active) setBlocked(false);
    };
    const scheduleRoundEnd = () => {
      if (roundTimer) clearTimeout(roundTimer);
      roundTimer = setTimeout(() => {
        stop();
        if (active) setExpired(true);
      }, Math.max(0, deadline.current - Date.now()));
    };
    const play = async (initial: boolean) => {
      const now = Date.now();
      const remaining = Math.min(deadline.current - now, initial ? initialDeadline - now : duration * 1000);
      if (remaining <= 0) {
        if (deadline.current <= now) setExpired(true);
        return;
      }
      stop();
      const attempt = sequence;
      setMessage(null);
      try {
        element.currentTime = initial ? Math.max(0, duration - (initialDeadline - now) / 1000) : 0;
        clipDeadline = now + remaining;
        clipTimer = setTimeout(() => {
          if (attempt === sequence) stop();
        }, remaining);
        await element.play();
        if (active && attempt === sequence && Date.now() >= clipDeadline) stop();
      } catch (error) {
        if (!active || attempt !== sequence) return;
        if (clipTimer) clearTimeout(clipTimer);
        if (error instanceof DOMException && error.name === 'NotAllowedError') {
          setBlocked(true);
        } else {
          console.error('Error playing preview:', error);
          setMessage(audioErrorMessage(element, error instanceof DOMException && error.name === 'NotSupportedError'));
        }
      }
    };
    const onTime = () => {
      if (Date.now() >= Math.min(deadline.current, clipDeadline) || element.currentTime >= duration) stop();
    };
    const onError = () => {
      if (!active) return;
      clearMetadata();
      ready = false;
      setLoading(false);
      console.error('Audio preview failed, media error code:', element.error?.code ?? 'unknown');
      setMessage(audioErrorMessage(element));
      stop();
    };
    const load = async (replayAfterLoad: boolean) => {
      if (Date.now() >= deadline.current) {
        setExpired(true);
        return;
      }
      setLoading(true);
      setMessage(null);
      ready = false;
      clearMetadata();
      stop();
      const start = Date.now();
      try {
        const params = new URLSearchParams({ roomId, round: String(round) });
        const response = await fetch(`/api/media/preview?${params}`, { signal: controller.signal });
        const data: {
          previewUrl?: string; roundRemainingMs?: number; initialRemainingMs?: number;
          durationSeconds?: number; round?: number; error?: string;
        } = await response.json();
        if (!response.ok) throw new Error(getRoomApiMessage(data.error, 'Impossible de charger cet extrait.'));
        if (!active) return;
        if (data.round !== round || !data.previewUrl || typeof data.roundRemainingMs !== 'number'
          || !Number.isFinite(data.roundRemainingMs) || typeof data.initialRemainingMs !== 'number'
          || !Number.isFinite(data.initialRemainingMs) || typeof data.durationSeconds !== 'number') {
          throw new Error('Réponse de lecture invalide.');
        }
        duration = previewDuration(data.durationSeconds);
        const elapsed = Date.now() - start;
        deadline.current = Math.min(deadline.current, Date.now() + Math.max(0, data.roundRemainingMs - elapsed));
        initialDeadline = Date.now() + Math.max(0, data.initialRemainingMs - elapsed);
        scheduleRoundEnd();
        if (Date.now() >= deadline.current) {
          setExpired(true);
          setLoading(false);
          return;
        }
        const url = new URL(data.previewUrl);
        url.hash = `t=0,${duration}`;
        metadataHandler = () => {
          if (!active) return;
          clearMetadata();
          ready = true;
          setLoading(false);
          if (replayAfterLoad) void play(false);
          else if (Date.now() < initialDeadline) void play(true);
        };
        element.addEventListener('loadedmetadata', metadataHandler);
        metadataTimer = setTimeout(() => {
          clearMetadata();
          setLoading(false);
          setMessage('Le chargement de cet extrait a expiré. Réessayez.');
        }, Math.min(10000, Math.max(0, deadline.current - Date.now())));
        element.src = url.href;
        element.load();
      } catch (error) {
        if (active && !controller.signal.aborted) {
          setLoading(false);
          setMessage(error instanceof Error ? error.message : 'Impossible de charger cet extrait.');
        }
      }
    };

    element.addEventListener('timeupdate', onTime);
    element.addEventListener('ended', stop);
    element.addEventListener('error', onError);
    rescheduleRound.current = scheduleRoundEnd;
    scheduleRoundEnd();
    replay.current = () => {
      if (Date.now() >= deadline.current) {
        stop();
        setExpired(true);
      } else if (ready) {
        void play(false);
      } else {
        void load(true);
      }
    };
    void load(false);
    return () => {
      active = false;
      controller.abort();
      if (clipTimer) clearTimeout(clipTimer);
      if (roundTimer) clearTimeout(roundTimer);
      clearMetadata();
      replay.current = () => {};
      rescheduleRound.current = () => {};
      element.removeEventListener('timeupdate', onTime);
      element.removeEventListener('ended', stop);
      element.removeEventListener('error', onError);
      element.pause();
      element.removeAttribute('src');
      element.load();
    };
  }, [roomId, round]);

  useEffect(() => {
    deadline.current = Math.min(deadline.current, roundDeadline);
    rescheduleRound.current();
  }, [roundDeadline]);

  const changeVolume = (value: number) => {
    if (audio.current) audio.current.volume = value / 100;
    setVolume(value);
    try {
      localStorage.setItem(VOLUME_KEY, String(value));
      setVolumeError(null);
    } catch (error) {
      console.error('Unable to save host volume:', error);
      setVolumeError('Le volume ne peut pas être mémorisé sur cet appareil.');
    }
  };

  return (
    <div className="space-y-2">
      <audio ref={audio} preload="metadata" />
      <div className="flex items-center gap-3">
        <Label htmlFor="host-volume">Volume</Label>
        <input id="host-volume" type="range" min="0" max="100" step="1" value={volume}
          onChange={(event) => changeVolume(event.currentTarget.valueAsNumber)} />
        <output htmlFor="host-volume">{volume} %</output>
      </div>
      <Button type="button" onClick={() => replay.current()} disabled={loading || expired}>
        {blocked ? 'Activer le son' : 'Relancer l’extrait'}
      </Button>
      {volumeError && <p role="alert" className="text-sm text-destructive">{volumeError}</p>}
      {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
    </div>
  );
}
