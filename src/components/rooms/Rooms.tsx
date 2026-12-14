import type { ApiRoom } from "../../types/room";
import { useEffect, useState } from "react";
import { ArrowUpRight, CircleAlert, Music2 } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@components/components/ui/alert";
import { Badge } from "@components/components/ui/badge";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@components/components/ui/card";
import { Skeleton } from "@components/components/ui/skeleton";
import { buttonVariants } from "@components/components/ui/button";
import { getRoomApiMessage } from "./roomApiMessages";

const Rooms = () => {
    const [rooms, setRooms] = useState<ApiRoom[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchRooms = async () => {
            try {
                const response = await fetch('/api/getRooms');
                const data = await response.json();

                if (!response.ok) {
                    throw new Error(getRoomApiMessage(data.error, 'Impossible de charger les salons.'));
                }
                if (!Array.isArray(data)) {
                    throw new Error('La réponse des salons est invalide.');
                }

                setRooms(data);
                setError(null);
            } catch (err) {
                setError(err instanceof Error ? err.message : 'Impossible de charger les salons.');
            } finally {
                setLoading(false);
            }
        };

        fetchRooms();
    }, []);

    if (loading) {
        return (
            <Card>
                <CardHeader>
                    <Skeleton className="h-6 w-40" />
                    <Skeleton className="h-4 w-56" />
                </CardHeader>
                <CardContent className="space-y-3">
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                </CardContent>
            </Card>
        );
    }

    if (error) {
        return (
            <Alert variant="destructive">
                <CircleAlert aria-hidden="true" />
                <AlertTitle>Impossible de charger les salons</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
            </Alert>
        );
    }

    if (rooms.length === 0) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle>Aucun salon disponible</CardTitle>
                    <CardDescription>
                        Créez une partie et invitez vos amis à vous rejoindre.
                    </CardDescription>
                </CardHeader>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader>
                <div className="flex items-center justify-between gap-3">
                    <div className="space-y-1">
                        <CardTitle>Salons ouverts</CardTitle>
                        <CardDescription>Rejoignez une partie en cours.</CardDescription>
                    </div>
                    <Badge variant="secondary">{rooms.length}</Badge>
                </div>
            </CardHeader>
            <CardContent>
                <ul className="divide-y divide-border">
                    {rooms.map((room) => (
                        <li key={room.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex min-w-0 items-start gap-3">
                                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                    <Music2 aria-hidden="true" className="size-4" />
                                </span>
                                <div className="min-w-0">
                                    <p className="truncate font-medium text-card-foreground">{room.name}</p>
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        Code <span className="font-mono font-semibold tracking-wider text-foreground">{room.code}</span>
                                        <span aria-hidden="true"> · </span>
                                        {room.maxPlayers === null ? 'Sans limite de joueurs' : `${room.maxPlayers} joueurs max.`}
                                    </p>
                                </div>
                            </div>
                            <a
                                href={room.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={buttonVariants({ variant: "outline", size: "sm" })}
                            >
                                Rejoindre
                                <ArrowUpRight aria-hidden="true" />
                            </a>
                        </li>
                    ))}
                </ul>
            </CardContent>
        </Card>
    );
}

export default Rooms