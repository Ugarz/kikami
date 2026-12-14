# kikami
"Kikami" is a small side project to play with your friends. The main objective is to guess what song your friends have put in the custom categories.
1. create a room (with categories)
2. open the room to your friends
3. everyone adds a song to each category (thanks to ISRC standard)
4. when everyone is ready the game can start
5. there will be a round for each song x category x player, in each round we ask for the title, artist, category and the player who put this song in this category.
6. when the game is over we can see stats over the game and a podium.


# Music identification
1. first look in local SQLite database for music metadata
    1. if we have information use it
    2. if we don't have information, look in Spotify api for metadata and ISRC, then save it to local database.
2. look for a 30s extract through spotify api
3. use metadata for title, artist, cover, links, isrc


# Third party services
- [SonoVault](https://sonovault.now/isrc) in free tier (1,000 requests / month)
- [MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API) to fetch muisc metadata
- [MusicBrainz db dumps](https://metabrainz.org/datasets/postgres-dumps#musicbrainz) MusicBrainz provide databases dumps to use with a [musicbrainz-docker](https://github.com/metabrainz/musicbrainz-docker) Docker container

## Frontend

Kikami uses Astro for its pages and layouts, Tailwind CSS v4 for styling, and shadcn/ui components for the shared design system. React is used for interactive room flows; those components are hydrated as Astro islands.

The shadcn/ui configuration is in `components.json`, and generated components live in `src/components/components/ui`.

## Development

Run these commands from the project root:

| Command | Action |
| :-- | :-- |
| `pnpm install` | Install dependencies |
| `pnpm dev` | Start the Astro development server |
| `pnpm build` | Build the application |
| `pnpm preview` | Preview the production build |

Room creation requires a database with the current Drizzle schema. For a new
database, configure `DB_FILE_NAME` and run `pnpm drizzle-kit migrate` before
starting the application. Older databases with a different migration history or
an existing `room_participants` table require a separate compatibility
migration; do not force `drizzle-kit push`, which can delete participant data.

The host selects at least one category when creating a room. Custom categories
are shared across rooms, while each room keeps its own selection. The latest
room created can be recovered from the home page in the same browser, provided
its cookies have not been cleared. Room links and QR codes use the room code.
Automatic home-page recovery applies to rooms created after this feature was
introduced; older rooms can still be opened using their existing link or code.
For local development, Astro listens on the local network and automatically
uses a private IPv4 address in invitation links opened through localhost. The
phone and development machine must be on the same network, and the port must
be reachable. If several network interfaces are present, set
`KIKAMI_NETWORK_HOST` to the desired private IPv4 address before starting Astro.
Restart the development server if its network address changes.

With at least two participants, the host can close invitations and begin
preparation. Each participant privately enters a title and artist per category
and can edit them until the host starts the game. Starting requires every
participant to complete every category. Gameplay is not yet implemented: future
rounds will ask for the title, artist, category and submitting player, with a
progressive scoring system to be defined. Music service integration and audio
previews are also planned. The legacy round-duration database column is retained
for compatibility but is no longer used.
