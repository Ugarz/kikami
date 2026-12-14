import type { RoomStatus } from "../db/types";

export type Room = {
  id: string;
  code: string;
  name: string;
  maxPlayers: number | null;
  isAsync: boolean;
  status: RoomStatus | null;
  createdAt: Date | string;
};

// Type pour l'API (sans champs internes, avec URL)
export type ApiRoom = {
  id: string;
  code: string;
  name: string;
  maxPlayers: number | null;
  status: RoomStatus | null;
  url: string;
};

// Type pour la création de room (frontend)
export type CreateRoomData = {
  name: string;
  maxPlayers: number;
  timeLimit: number;
  userName: string;
  categories: string[];
};

// Type pour rejoindre une room (frontend)
export type JoinRoomData = {
  roomCode: string;
  userName: string;
};