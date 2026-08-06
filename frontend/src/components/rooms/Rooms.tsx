import type { Room } from "../../types/room";
import { useEffect, useState } from "react";

const Rooms = () => {
    const [rooms, setRooms] = useState<Room[]>([]);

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
                {rooms.map((room: Room) => (
                    <li key={room.id}>{room.name} - <a href={room.url} target="_blank" rel="noopener noreferrer">Visit</a></li>
                ))}
            </ul>
        </div>

    )
}

export default Rooms