# kikami
"Kikami" is a small side project to play with your friends. The main objective is to guess what song your friends have put in the custom categories.
1. create a room (with categories)
2. open the room to your friends
3. everyone adds a song to each category (thanks to ISRC standard)
4. when everyone is ready the game can start
5. there will be a round for each song x category x player, in each round we ask for the title, artist, category and the player who put this song in this category.
6. when the game is over we can see stats over the game and a podium.


# Music previews

The server searches the iTunes catalogue and resolves previews at playback
time. Set `ITUNES_COUNTRY` to an ISO 3166-1 alpha-2 country code to change the
catalogue; it defaults to `FR`. Search and playback require network access.
Unavailable previews and rate limits are reported to the user; there is no
automatic provider fallback.

Apple's [public Search API terms](https://performance-partners.apple.com/search-api)
restrict previews to promotion and prohibit independent entertainment use.
Use in this quiz requires an applicable separate authorization from Apple.
Do not store or cache preview audio.

Each participant selects a track per category. Previews are limited to 30 seconds.
The host can adjust the volume and replay the preview from the beginning as
often as desired while the round is open. Each playback is limited to
30 seconds and the remaining answer time. The volume is saved
in the host browser. If autoplay is blocked, the host can enable sound
manually. Reloading or reconnecting does not automatically restart the preview;
the host can replay it while the round remains open. Browser or operating
system suspension can delay a client-side stop; media end boundaries and
deadline checks also limit playback. Some devices control volume only through
their physical controls.
The host browser must support AAC audio. Some embedded browsers, including
the VS Code integrated browser, may not support it; use the room's resume link
to continue in Firefox or Chrome instead.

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
preparation. Each participant privately selects a track per category and can
edit it until the host starts the game. Starting requires every participant to
complete every category. Tracks saved before media selection was introduced
must be selected again; existing in-progress rounds remain playable but may
have no preview. Each round asks for the title, artist, category and submitting
player, then reveals the solution and scores.

Room and game updates use server-sent events. Run a single Node.js process:
notifications are held in memory and are not shared across instances. Proxies
must allow long-lived streaming responses without buffering. If the room stream
disconnects, the browser reconnects and periodically refreshes until it returns.
Unsaved music searches and selections are kept in the current tab's session
storage across reloads, not across tab closure or devices. Saved selections
remain on the server. Browsers that block session storage cannot restore drafts.

Apply new migrations to an existing compatible database with
`pnpm drizzle-kit migrate` before starting the updated application. Back up
important data first. The application does not apply migrations automatically.
