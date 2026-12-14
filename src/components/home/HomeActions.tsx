import { ArrowRight, UsersRound } from "lucide-react";

import { buttonVariants } from "@components/components/ui/button";

export default function HomeActions() {
  return (
    <div className="mt-8 flex flex-col gap-3 sm:flex-row">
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
  );
}
