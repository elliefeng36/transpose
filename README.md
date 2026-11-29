# transpose

Repo for our 6.104 team project Transpose

## Demos

[F4 Alpha Demo Video](https://drive.google.com/file/d/1BBqm1RSFZoyQO1t3SuKTbCt4GMJRqyF5/view?usp=sharing)

## Running the app

You need [Bun](https://bun.sh) and Docker (for MongoDB). Copy `.env.example` to `.env` and fill in the Spotify and YouTube keys.

```sh
bun install
bun run dev
```

`bun run dev` starts MongoDB in Docker and serves the app at http://localhost:3000, reloading as you edit. Open that exact address: the server refuses API requests from any other origin, including http://127.0.0.1:3000. Set `PORT`, `HOST`, or `PUBLIC_ORIGIN` to change it.

The session lives in a `Secure`, `HttpOnly` cookie. Browsers accept `Secure` cookies over plain http only on localhost. We've checked it in Chrome; if signing in doesn't stick in another browser, try Chrome.

## Where things are

| Path                                        | What it is                                                                                                          |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `design/concepts/`, `src/concepts/`         | Concept specs and their implementations                                                                             |
| `design/compositions/`, `src/compositions/` | Reactions and endpoints. `Sessions` is signing in and out; `Library` is playlists, songs, and invites               |
| `src/edge.ts`                               | How the endpoints meet the browser: `/api`, the session cookie, and which errors become which HTTP statuses         |
| `src/main.ts`                               | The web server: the React app at `/`, the endpoints under `/api`, playlist export, and `/health`                    |
| `src/web/`                                  | The React app (`App.tsx` is the shell; `pages.tsx`, `sheets.tsx` for popups, `player.tsx` for the embedded players) |
| `generated/wire.ts`                         | The typed API contract the web app's client uses. Run `bun run generate` after changing an endpoint                 |
| `src/sandbox/`                              | A separate page for poking at song registration and matching by hand (`bun run sandbox`)                            |

`bun run check` checks the design documents against the code and type-checks everything; `bun test` runs the tests (`bun run test:memory` uses an in-memory MongoDB instead of Docker).
