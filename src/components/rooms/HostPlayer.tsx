import { useEffect, useRef, useState } from 'react';
import { Button } from '@components/components/ui/button';
import { previewDuration } from '../../utils/media';
import { getAudioPlaybackMessage, getRoomApiMessage } from './roomApiMessages';

function audioErrorMessage(element: HTMLAudioElement, unsupported = false): string {
  const code = element.error?.code ?? (unsupported ? 4 : null);
  return getAudioPlaybackMessage(code, element.canPlayType('audio/mp4; codecs="mp4a.40.2"') !== '');
}

export default function HostPlayer({ roomId, round }: { roomId: string; round: number }) {
  const audio = useRef<HTMLAudioElement>(null);
  const deadline = useRef(0);
  const duration = useRef(30);
  const [blocked, setBlocked] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    const controller = new AbortController();
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = () => {
      element.pause();
      setBlocked(false);
    };
    const onTime = () => {
      if (Date.now() >= deadline.current || element.currentTime >= duration.current) stop();
    };
    const onError = () => {
      if (active) {
        console.error('Audio preview failed, media error code:', element.error?.code ?? 'unknown');
        setMessage(audioErrorMessage(element));
      }
      stop();
    };
    element.addEventListener('timeupdate', onTime);
    element.addEventListener('ended', stop);
    element.addEventListener('error', onError);
    const start = Date.now();
    void (async () => {
      try {
        const params = new URLSearchParams({ roomId });
        const response = await fetch(`/api/media/preview?${params}`, { signal: controller.signal });
        const data: { previewUrl?: string; remainingMs?: number; durationSeconds?: number; round?: number; error?: string } =
          await response.json();
        if (!response.ok) throw new Error(getRoomApiMessage(data.error, 'Impossible de charger cet extrait.'));
        if (!active || data.round !== round || !data.previewUrl || typeof data.remainingMs !== 'number'
          || typeof data.durationSeconds !== 'number') throw new Error('Réponse de lecture invalide.');
        duration.current = previewDuration(data.durationSeconds);
        const remaining = Math.max(0, data.remainingMs - (Date.now() - start));
        if (!remaining) throw new Error('Le temps de lecture de cet extrait est écoulé.');
        deadline.current = Date.now() + remaining;
        const offset = Math.max(0, duration.current - remaining / 1000);
        const url = new URL(data.previewUrl);
        url.hash = `t=${offset.toFixed(3)},${duration.current}`;
        element.src = url.href;
        timer = setTimeout(stop, remaining);
        const play = async () => {
          if (!active || Date.now() >= deadline.current) return;
          element.currentTime = Math.max(0, duration.current - (deadline.current - Date.now()) / 1000);
          try {
            await element.play();
            if (active && Date.now() >= deadline.current) stop();
          } catch (error) {
            if (!active) return;
            if (error instanceof DOMException && error.name === 'NotAllowedError') setBlocked(true);
            else {
              console.error('Error playing preview:', error);
              setMessage(audioErrorMessage(element, error instanceof DOMException && error.name === 'NotSupportedError'));
            }
          }
        };
        element.addEventListener('loadedmetadata', () => void play(), { once: true, signal: controller.signal });
        element.load();
      } catch (error) {
        if (active && !controller.signal.aborted) {
          setMessage(error instanceof Error ? error.message : 'Impossible de charger cet extrait.');
        }
      }
    })();
    return () => {
      active = false;
      controller.abort();
      if (timer) clearTimeout(timer);
      element.removeEventListener('timeupdate', onTime);
      element.removeEventListener('ended', stop);
      element.removeEventListener('error', onError);
      element.pause();
      element.removeAttribute('src');
      element.load();
    };
  }, [roomId, round]);

  const resume = async () => {
    const element = audio.current;
    if (!element || Date.now() >= deadline.current) {
      setBlocked(false);
      setMessage('Le temps de lecture de cet extrait est écoulé.');
      return;
    }
    element.currentTime = Math.max(0, duration.current - (deadline.current - Date.now()) / 1000);
    try {
      await element.play();
      setBlocked(false);
      if (Date.now() >= deadline.current) element.pause();
    } catch (error) {
      console.error('Error playing preview:', error);
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        setMessage('Le navigateur bloque la lecture audio. Vérifiez ses autorisations.');
      } else {
        setMessage(audioErrorMessage(element, error instanceof DOMException && error.name === 'NotSupportedError'));
      }
    }
  };

  return (
    <div>
      <audio ref={audio} preload="metadata" />
      {blocked && <Button type="button" onClick={() => void resume()}>Activer le son</Button>}
      {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
    </div>
  );
}
