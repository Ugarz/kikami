import type { Room } from '../../types/room';

export function GET() : Response {
  // Creating a new room with the provided parameters
  const rooms: Room[] = [
    {
      "id": 1,
      "name": "first room",
      "url": "/game/1",
    }
  ];
  return new Response(
    JSON.stringify(rooms),
    );
}