import { ArrowRight, UsersRound } from "lucide-react";
import { useEffect, useState } from "react";

import { buttonVariants } from "@components/components/ui/button";

export default function HomeActions() {
  const [room, setRoom] = useState<{ name: string; url: string } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/my-room', { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error('Failed to find last room');
      const data = await response.json();
      setRoom(data.room);
    }).catch((err: unknown) => {
      if (!controller.signal.aborted) {
        console.error('Failed to find last room:', err);
        setError(true);
      }
    });
    return () => controller.abort();
  }, []);

  return (
    <div className="mt-8 flex flex-col gap-3">
      {room && <a href={room.url} className={buttonVariants({ size: "lg" })}>Retrouver {room.name}<ArrowRight aria-hidden="true" /></a>}
      {error && <p role="alert" className="text-sm text-destructive">Impossible de retrouver votre dernier salon. Rechargez la page pour réessayer.</p>}
      <div className="flex flex-col gap-3 sm:flex-row">
      <a
        href="/create"
        className={buttonVariants({
          size: "lg",
        })}
      >
        Créer une partie
        <ArrowRight aria-hidden="true" className="size-4" />
      </a>
      <a
        href="/join"
        className={buttonVariants({
          variant: "outline",
          size: "lg",
        })}
      >
        <UsersRound aria-hidden="true" className="size-4" />
        Rejoindre une partie
      </a>
      </div>
    </div>
  );
}
