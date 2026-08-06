import type { APIRoute } from 'astro';

export function POST(context : APIRoute) : Response{
  console.log("creating a room", context)

  // Creating a new room with the provided parameters
  return new Response("room created");
}