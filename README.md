# Transpose

Transpose lets friends on Spotify and YouTube build one shared playlist. Paste a song link from either platform, and Transpose finds the same song on the other one. Everyone then listens on their own platform.

**Live app:** https://transpose.mit-sdg.dev/

## Beta (F5) deliverables

| Deliverable      | Where                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source code      | [`src/`](src/). See [Where things are](#where-things-are) below.                                                                                                                                                                                                                                                                                                                              |
| Concept tests    | [`src/tests/`](src/tests/). See [Running the tests](#running-the-tests) below. [`F5/testing.md`](F5/testing.md) has the saved results, a manual run of our user journey on the deployed app, and what the tests don't cover.                                                                                                                                                                                                                                                                                                                |
| Updated designs  | [`design/`](design/). [`design/design-notes.md`](design/design-notes.md) explains how the design changed since F3 and why, including how the F3 user journey works now. Concept specs are in [`design/concepts/`](design/concepts/), reactions and endpoints in [`design/compositions/`](design/compositions/), and shared types in [`design/types.md`](design/types.md). [`generated/transpose.md`](generated/transpose.md) is the API documentation generated from them. The UI wireframes are in [`F5/wire framing.pdf`](F5/wire%20framing.pdf). |
| Development plan | [`F5/development_plan.md`](F5/development_plan.md)                                                                                                                                                                                                                                                                                                                                            |
| Deployed app     | https://transpose.mit-sdg.dev/                                                                                                                                                                                                                                                                                                                                                                |
| Screen recording | https://youtu.be/Ub7kKgTbs18                                                                                                                                                                                                                                                                                                                                                                  |

## Project history

The `F2` through `F5` folders preserve the project at each checkpoint. We don't edit a folder after its checkpoint, so the earlier folders show how the design evolved, not how it is now. **F5 is the current stage.** The current development plan is in [`F5/`](F5/), and the current designs are in [`design/`](design/).

| Folder                                   | Checkpoint      | Contents                                                                                                                                         |
| ---------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`F2/`](F2/)                             | Problem framing | Problem framing                                                                                                                                  |
| [`F3/`](F3/)                             | Concept design  | First concepts and reactions, user journey, design summary, visual design study, development plan                                                |
| [`F4/`](F4/)                             | Alpha           | Design summary, development plan, and the [alpha demo video](https://drive.google.com/file/d/1BBqm1RSFZoyQO1t3SuKTbCt4GMJRqyF5/view?usp=sharing) |
| [`F5/`](F5/)                             | Beta (current)  | Development plan, testing, UI wireframes                                                                                                                  |
| [`mentor meetings/`](mentor%20meetings/) |                 | Agendas and notes from our weekly mentor meetings                                                                                                |
| [`notes/`](notes/)                       |                 | Design notes, such as [duplicate songs](notes/duplicate-songs.md), and our running to-do list                                                    |
| [`embeds/`](embeds/)                     | F3              | Our test of embedding Spotify and YouTube players                                                                                                |
| [`team.md`](team.md)                     |                 | Who we are                                                                                                                                       |

## Running the app

You need [Bun](https://bun.sh) and Docker (for MongoDB). Copy `.env.example` to `.env` and fill in the Spotify and YouTube keys.

```sh
bun install
bun run dev
```

`bun run dev` starts MongoDB in Docker and serves the app at http://localhost:3000, reloading as you edit. Open that exact address: the server refuses API requests from any other origin, including http://127.0.0.1:3000. Set `PORT`, `HOST`, or `PUBLIC_ORIGIN` to change it.

The session lives in a `Secure`, `HttpOnly` cookie. Browsers accept `Secure` cookies over plain http only on localhost. We've checked it in Chrome; if signing in doesn't stick in another browser, try Chrome.

## Running the tests

The tests don't need Docker or real API keys. They fake every call to Spotify and YouTube. After `bun install`, and with `.env` copied from `.env.example`:

```sh
bun run test:memory   # runs every test against an in-memory MongoDB
bun test              # the same tests against the Docker MongoDB (start it with `bun run db:up`)
bun run check         # checks the design documents against the code and type-checks everything
```

| Concept or composition                                 | Tests                                                                                                                                |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Authenticating, Sessioning, and the Sessions endpoints | [`Accounts.test.ts`](src/tests/Accounts.test.ts)                                                                                     |
| SongRegistering                                        | [`SongRegistering.test.ts`](src/tests/SongRegistering.test.ts)                                                                       |
| Matching                                               | [`Matching.test.ts`](src/tests/Matching.test.ts)                                                                                     |
| CatalogSearching                                       | [`CatalogSearching.test.ts`](src/tests/CatalogSearching.test.ts)                                                                     |
| Playlisting                                            | [`Playlisting.test.ts`](src/tests/Playlisting.test.ts)                                                                               |
| PlaylistSharing                                        | [`PlaylistSharing.test.ts`](src/tests/PlaylistSharing.test.ts)                                                                       |
| Transposing reactions                                  | [`Transposing.test.ts`](src/tests/Transposing.test.ts)                                                                               |
| Library endpoints                                      | [`Library.test.ts`](src/tests/Library.test.ts): sign-in required, cross-site requests refused, sharing and permissions, adding songs |

The other test files cover helpers outside the concepts: playback, playlist export and CSV import, link parsing, and the platform API clients.

## Where things are

| Path                                        | What it is                                                                                                          |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `design/concepts/`, `src/concepts/`         | Concept specs and their implementations                                                                             |
| `design/compositions/`, `src/compositions/` | Reactions and endpoints. `Sessions` is signing in and out; `Library` is playlists, songs, and invites               |
| `src/edge.ts`                               | How the endpoints meet the browser: `/api`, the session cookie, and which errors become which HTTP statuses         |
| `src/main.ts`                               | The web server: the React app at `/`, the endpoints under `/api`, playlist export, and `/health`                    |
| `src/web/`                                  | The React app (`App.tsx` is the shell; `pages.tsx`, `sheets.tsx` for popups, `player.tsx` for the embedded players) |
| `src/tests/`                                | The tests                                                                                                           |
| `generated/wire.ts`                         | The typed API contract the web app's client uses. Run `bun run generate` after changing an endpoint                 |
| `src/sandbox/`                              | A separate page for poking at song registration and matching by hand (`bun run sandbox`)                            |
