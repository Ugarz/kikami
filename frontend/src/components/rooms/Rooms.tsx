import type { ApiRoom } from "../../types/room";
import { useEffect, useState } from "react";

const Rooms = () => {
    const [rooms, setRooms] = useState<ApiRoom[]>([]);

    useEffect(() => {
        const fetchRooms = async () => {
            try {
                const response = await fetch('/api/getRooms');
                const data = await response.json();
                setRooms(data);
            } catch (error) {
                console.error('Error fetching rooms:', error);
            }
        };

        fetchRooms();
    }, []);

    return (
        <div>
            <h2>Rooms</h2>
            <ul>
                {rooms.map((room: ApiRoom) => (
                    <li key={room.id}>{room.name} (Code: {room.code}) - <a href={room.url} target="_blank" rel="noopener noreferrer">Rejoindre</a></li>
                ))}
            </ul>
        </div>

    )
}

export default Rooms