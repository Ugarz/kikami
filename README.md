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

# Astro Starter Kit: Basics

```sh
pnpm create astro@latest -- --template basics
```

> 🧑‍🚀 **Seasoned astronaut?** Delete this file. Have fun!

## 🚀 Project Structure

Inside of your Astro project, you'll see the following folders and files:

```text
/
├── public/
│   └── favicon.svg
├── src
│   ├── assets
│   │   └── astro.svg
│   ├── components
│   │   └── Welcome.astro
│   ├── layouts
│   │   └── Layout.astro
│   └── pages
│       └── index.astro
└── package.json
```

To learn more about the folder structure of an Astro project, refer to [our guide on project structure](https://docs.astro.build/en/basics/project-structure/).

## 🧞 Commands

All commands are run from the root of the project, from a terminal:

| Command                   | Action                                           |
| :------------------------ | :----------------------------------------------- |
| `pnpm install`             | Installs dependencies                            |
| `pnpm dev`             | Starts local dev server at `localhost:4321`      |
| `pnpm build`           | Build your production site to `./dist/`          |
| `pnpm preview`         | Preview your build locally, before deploying     |
| `pnpm astro ...`       | Run CLI commands like `astro add`, `astro check` |
| `pnpm astro -- --help` | Get help using the Astro CLI                     |

## 👀 Want to learn more?

Feel free to check [our documentation](https://docs.astro.build) or jump into our [Discord server](https://astro.build/chat).
