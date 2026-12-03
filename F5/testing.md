# Testing (Beta)

We tested the beta in two ways:

1. **Automated tests.** They check each concept, the reactions, and the endpoints against a real MongoDB.
2. **A manual run of our user journey on the deployed app** at https://transpose.mit-sdg.dev/. It covers the parts the automated tests can't reach: the interface, the real Spotify and YouTube APIs, and the deployment itself.

The end of this page lists what neither covers.

## Automated tests

[README: Running the tests](../README.md#running-the-tests) explains how to run them. The results below are from the code at commit [`9d3bfee`](https://github.com/elliefeng36/transpose/commit/9d3bfee), run on Dec 2, 2026. The run used `bun run test:memory` with an in-memory MongoDB and the placeholder keys from `.env.example`.

**110 passed, 0 failed, 163 `expect()` calls, across 13 files.**

What they check:

- **Each concept's principle and its refusals.** Examples:
    - SongRegistering rejects links that aren't songs.
    - Playlisting refuses a song that's already on the playlist.
    - PlaylistSharing refuses invites from people who aren't on the playlist.
    - Matching never answers a match that was rejected.
- **How the concepts handle the outside world.** Examples:
    - Matching and CatalogSearching back off when a platform reports it's out of quota.
    - A failed search is retried later rather than remembered.
    - Song registration still succeeds when the search for the other platform's link fails.
- **The endpoints, through the same HTTP handler the server uses.** [`Library.test.ts`](../src/tests/Library.test.ts) and [`Accounts.test.ts`](../src/tests/Accounts.test.ts) check:
    - Signed-out requests are refused.
    - The session stays in an `HttpOnly` cookie, and requests from another site are refused.
    - A wrong password doesn't start a session.
    - Members can add songs but not remove them.
    - Invitations can be declined.
- **Setup goes through concept actions.** Tests create songs, playlists, and shares by calling the concepts, not by writing to the database. Two SongRegistering tests count the stored songs directly, to check that no extra song was created.

Spotify, YouTube, and Soundiiz are faked in every test, so the tests show our logic is right, not that those services behave the way we expect. The manual run covers that.

<details>
<summary>Every test in this run (110)</summary>

**[`Accounts.test.ts`](../src/tests/Accounts.test.ts)**: 2 passed

- account endpoints verify credentials before issuing a session
- sessions expire at the configured lifetime

**[`SongRegistering.test.ts`](../src/tests/SongRegistering.test.ts)**: 30 passed

- should record the title, artist, isrc, and platform of a spotify link
- should record a youtube link with no isrc
- should find the youtube counterpart of a spotify link
- should find the spotify counterpart of a youtube link
- should keep only its own link when the other platform has no match
- should still register when searching the other platform fails
- should return the same song for another form of its default link, without asking the platform again
- should return the same song for one of its other links
- should attach another release with the same isrc to the existing song
- should reject a link that isn't a song link, without calling the platform
- should reject a link to a song the platform doesn't know
- should let a platform lookup failure through as a plain error
- should add a link to the song
- should not add a link the song already has
- should answer the song that already has the link, and leave this one alone
- should do nothing for an unknown song
- should reject a link that isn't a song link
- should reject a link to a song the platform doesn't know
- should forget the song
- should do nothing for an unknown song
- should answer the default when it is on that platform
- should answer one of the other links when the default is not on that platform
- should answer nothing when the song has no link on that platform
- should match on title
- should match on artist, ignoring case
- should order matches by title
- should answer song, platform, title, and artist
- should treat regex characters literally
- should answer nothing for blank text
- should answer no rows

**[`Matching.test.ts`](../src/tests/Matching.test.ts)**: 7 passed

- answers the first song the search found
- moves on to the next song when the answer is rejected, without searching again
- gives the corrected answer to later finds
- has no answer once every song is rejected, and still doesn't search again
- doesn't skip the new answer when the old one is rejected twice
- never answers a rejected song, even one that wasn't the answer yet
- changes nothing when the match is unknown

**[`CatalogSearching.test.ts`](../src/tests/CatalogSearching.test.ts)**: 8 passed

- keeps the tracks the search found, best first, each with its link
- answers the same text again without asking Spotify, whatever its case and spacing
- keeps a search that found nothing, so it isn't asked again either
- forgets a search a day later, so the next one asks again
- asks again after a search that failed
- stops asking Spotify while it says to slow down, then asks again
- refuses blank text without asking Spotify
- has no results for a search it doesn't know

**[`Playlisting.test.ts`](../src/tests/Playlisting.test.ts)**: 12 passed

- should create a new playlist with title and owner
- should refuse if a playlist with the same title already exists
- should add a song to the playlist attributed to the user
- should allow different users to add songs to the playlist
- should refuse if playlist does not exist
- should refuse if song is already in the playlist
- should remove an existing song from the playlist
- should refuse if playlist does not exist
- should refuse if song is not in the playlist
- \_getPlaylist should return [] when title does not exist
- \_getSongs should return [] when playlist does not exist or has no songs
- \_getSongsAddedByUser should return [] when user has not added songs or playlist missing

**[`PlaylistSharing.test.ts`](../src/tests/PlaylistSharing.test.ts)**: 3 passed

- initializes the owner and enforces playlist visibility and song editing permissions
- rejects duplicate and unauthorized invites and supports declining and leaving
- clears memberships and pending invitations when the owner stops sharing

**[`Transposing.test.ts`](../src/tests/Transposing.test.ts)**: 8 passed

- adds the YouTube link to a song registered from Spotify
- adds the Spotify link to a song registered from YouTube
- gives each of two songs registered in one request its own Spotify link
- gives each of two songs registered in one request its own YouTube link
- doesn't search again when the same link is registered twice
- keeps only the song's own link when the other platform has no match
- still registers the song when the search fails, and retries next time
- stops searching a platform once its quota runs out, until it resets

**[`Library.test.ts`](../src/tests/Library.test.ts)**: 6 passed

- answers NOT_SIGNED_IN without a session, and keeps the session in an HttpOnly cookie
- refuses a request from another site
- shares a playlist by invitation, and lets members add by link but not remove
- lets someone add the other platform's link by hand, and shows it on the playlist
- searches Spotify for songs nobody has brought in, and adds one by its link
- lets an invitee decline

**[`playback.test.ts`](../src/tests/playback.test.ts)**: 12 passed

- queueOf keeps the page's songs in order
- plays the song, keeping the dock's player choice within the same playlist
- starts another playlist afresh
- follows the playing playlist's songs
- stops when the playing song is gone
- ignores another playlist, and nothing playing
- counts a read made for a link added from the dock
- steps through the playlist in order and wraps when stepped by hand
- stops at the end when a song ends by itself, unless repeating
- shuffles to a different song, and keeps going past the end
- plays one song over by hand, but lets it end
- has nowhere to go in an empty playlist, or when nothing plays

**[`PlaylistExport.test.ts`](../src/tests/PlaylistExport.test.ts)**: 5 passed

- exports the ordered tracklist to spotify
- exports the ordered tracklist to youtube
- unavailable playlists do not send track metadata to Soundiiz
- invalid input, empty playlists and oversized playlists are rejected locally
- provider failures and unsafe response links are rejected

**[`playlist-csv.test.ts`](../src/tests/playlist-csv.test.ts)**: 4 passed

- YouTube CSV handles quoted metadata and skips missing videos in file order
- imports Exportify track URIs and skips other Spotify items
- imports video URLs and deduplicates equivalent YouTube links
- rejects malformed or unsupported files before creating a playlist

**[`link-parsing-utils.test.ts`](../src/tests/link-parsing-utils.test.ts)**: 4 passed

- should parse every Spotify link form
- should parse every YouTube link form
- should reject albums, playlists, channels, other sites, and garbage
- should build the original url for each platform

**[`platform-apis.test.ts`](../src/tests/platform-apis.test.ts)**: 9 passed

- reads the title and channel from oEmbed, without the API key
- takes the artist from a Topic channel's name
- returns null for a video that doesn't exist, without spending quota
- asks videos.list when oEmbed can't describe the video
- returns null when videos.list doesn't have the video either
- reports the quota when the fallback has run out of it
- puts the artist's Topic upload first, then the artist's VEVO upload, then YouTube's order
- keeps YouTube's order for other artists' Topic and VEVO uploads
- returns nothing when YouTube finds nothing

</details>

## Manual run on the deployed app

This follows the [F3 user journey](../F3/user_journey.md) as the beta implements it, plus the error and access-control cases around it. Here's how the journey changed since F3: [design notes](../design/design-notes.md#the-f3-user-journey-in-the-beta).

**Setup:** two browser windows that don't share cookies, such as a normal window and a private window. Window 1 is **Sasha**, a Spotify listener, and window 2 is **Yasmin**, a YouTube listener. Usernames and playlist names are unique across all of Transpose, so add a suffix to each (written `-X` below) to avoid colliding with earlier runs.

Run by:
Date:
Commit deployed:

### Accounts

| #   | Window | Do this                                                                                     | Expect                                                                                                                                    | Result                                                                                                                  |
| --- | ------ | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 1   | 1      | Open https://transpose.mit-sdg.dev/                                                         | The **Sign in** page, with username and password fields                                                                                   | Success                                                                                                                 |
| 2   | 1      | Click **Create an account**, enter username `ab` and any password, click **CREATE ACCOUNT** | "Usernames are 3–32 letters, numbers, dashes, or underscores." No account is created.                                                     | Success                                                                                                                 |
| 3   | 1      | Username `sasha-X`, password `short`                                                        | "Passwords are 8–128 characters."                                                                                                         | Success                                                                                                                 |
| 4   | 1      | Username `sasha-X`, a password of 8+ characters                                             | Signed in. **MY PLAYLISTS** shows "No playlists yet. Start one, or accept an invite from a friend." **USER sasha-X** is in the top right. | Success                                                                                                                 |
| 4.5 | 1      | Username `sasha-x`, password `password`                                                     | "That username is taken. Try another, or sign in."                                                                                        | Success (note that usernames are not case-sensitive -- perhaps I should flag that to users when they create an account) |
| 5   | 1      | Click **USER sasha-x**, choose **SPOTIFY** under **DEFAULT PLAYER**                         | Spotify is selected                                                                                                                       | Success                                                                                                                 |
| 6   | 1      | Click **SIGN OUT**. Sign in as `sasha-x` with the wrong password                            | "That username and password don't match."                                                                                                 | Success                                                                                                                 |
| 7   | 1      | Sign in with the right password                                                             | Back on **MY PLAYLISTS**, signed in                                                                                                       | Success                                                                                                                 |
| 9   | 2      | Create `yasmin-x` instead, and set **DEFAULT PLAYER** to **YOUTUBE**                        | Signed in as yasmin-X, with YouTube selected                                                                                              | Success                                                                                                                 |

### Creating a playlist and adding songs (Sasha)

| #   | Window | Do this                                                                                                                      | Expect                                                                                                        | Result  |
| --- | ------ | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------- |
| 10  | 1      | Click **+** (New playlist)                                                                                                   | The **New playlist** popup. **CREATE** is disabled until a name is typed.                                     | Success |
| 11  | 1      | Name it `Europe trip X`, click **CREATE**                                                                                    | The new playlist opens, showing "No songs yet. Add one by searching, or paste a Spotify or YouTube link."     | Success |
| 12  | 1      | Go back to **MY PLAYLISTS**, click **+**, and try `Europe trip X` again                                                      | "There's already a playlist with that name on Transpose. Try another name."                                   | Success |
| 12  | 1      | Go back to **MY PLAYLISTS**, click **+**, and try `Europe trip x` again                                                      | This should work -- playlist titles ARE case-sensitive.                                                       | Success |
| 13  | 1      | Open `Europe trip X`, click **+** (Add song), paste `https://open.spotify.com/track/003vvx7Niy0yvhvHt4a68B` (Mr. Brightside) | An **Add from this Spotify link** option appears                                                              | Success |
| 14  | 1      | Choose it                                                                                                                    | "Added Mr. Brightside." The song appears with its length.                                                     | Success |
| 15  | 1      | Click **+** again and type `all too well`                                                                                    | **ON TRANSPOSE** results first (if anyone has added it), then Spotify results, each with its album and length | Success |
| 16  | 1      | Add a Spotify result                                                                                                         | "Added …" and the song appears on the playlist                                                                | Success |
| 17  | 1      | Click **+** and type `mr brightside`                                                                                         | Mr. Brightside is marked **IN THIS PLAYLIST** and can't be added again                                        | Success |
| 18  | 1      | Paste the Mr. Brightside link from step 13 again and choose **Add from this Spotify link**                                   | "That song is already in this playlist."                                                                      | Success |
| 19  | 1      | Paste a Spotify **album** link and choose **Add from this Spotify link**                                                     | "That link isn't a song we can find. Paste a link to a single track or video."                                | Success |
| 20  | 1      | Paste a YouTube **playlist** link and choose **Add from this YouTube link**                                                  | "That link isn't a song we can find. Paste a link to a single track or video."                                | Success |

### Sharing (Sasha invites Yasmin)

| #   | Window | Do this                                                                                                               | Expect                                                                                                                                                                                                                                                                                                                                   | Result                                                                                                                                                              |
| --- | ------ | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 20  | 1      | On `Europe trip X`, click the **Invite a friend** icon and enter a username nobody has                                | "No one has that username."                                                                                                                                                                                                                                                                                                              | Success                                                                                                                                                             |
| 21  | 1      | Invite `yasmin-X`                                                                                                     | "Invited yasmin-X to Europe trip X."                                                                                                                                                                                                                                                                                                     | Success                                                                                                                                                             |
| 22  | 1      | Invite `yasmin-X` again                                                                                               | "They're already on this playlist, or already invited."                                                                                                                                                                                                                                                                                  | Success                                                                                                                                                             |
| 23  | 2      | Look at the navigation bar                                                                                            | **INVITES** shows a badge with 1. If it doesn't, open **INVITES**.                                                                                                                                                                                                                                                                       | Success. **Known issue:** the number of invites doesn't live-update--it updates on reload.                                                                          |
| 24  | 2      | Open **INVITES** and click the invite                                                                                 | A popup with owner sasha-X, "sasha-X is inviting you to add songs to Europe trip X", and **YES** / **NO**                                                                                                                                                                                                                                | Success. Known issue: I don't like the UI of the playlist title in this popup.                                                                                      |
| 25  | 2      | Click **YES**                                                                                                         | "You joined Europe trip X." The playlist is on Yasmin's **MY PLAYLISTS**, with sasha-X as a collaborator, and bolded. sasha-X is bolded because they're the owner -- perhaps this should also be explicitly explained to the user somewhere.                                                                                             | Success.                                                                                                                                                            |
| 26  | 2      | Open `Europe trip X`                                                                                                  | Sasha's songs are there. **No remove (trash) icons**, because members can add but not remove.                                                                                                                                                                                                                                            | Success. In future, we should edit it so that the owner chooses which members can or can't remove, instead of simply setting all members to being unable to remove. |
| 27  | 2      | Click **+** and paste a YouTube link to a song that isn't on the playlist yet. Choose **Add from this YouTube link**. | "Added …" and the song appears                                                                                                                                                                                                                                                                                                           | Success                                                                                                                                                             |
| 28  | 1      | Look at `Europe trip X` without reloading                                                                             | **Known issue:** Yasmin's song isn't shown yet                                                                                                                                                                                                                                                                                           | This does occur, as expected.                                                                                                                                       |
| 28  | 1      | Try to add the same song that Yasmin just added                                                                       | **Known issue:** Yasmin's song IS in Transpose, so it appears at the top when you look it up--but it's NOT grayed out, because that part of the page doesn't know that Yasmin just added that song. When I click on that song and try to add it, however, I am told, at the bottom of the page, "That song is already in this playlist." | This does occur, as expected.                                                                                                                                       |
| 29  | 1      | Go to **MY PLAYLISTS** and open `Europe trip X` again                                                                 | Yasmin's song is there                                                                                                                                                                                                                                                                                                                   | Success                                                                                                                                                             |
| 30  | 1      | On **MY PLAYLISTS**, search for `yasmin`, then for `zzzz`                                                             | `Europe trip X` is listed for `yasmin`. For `zzzz`: "No playlists match “zzzz”."                                                                                                                                                                                                                                                         | Success                                                                                                                                                             |

### Playing

| #   | Window | Do this                                                                                                                                                    | Expect                                                                                                            | Result                                                                                                                                                  |
| --- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 31  | 2      | Click Mr. Brightside                                                                                                                                       | It plays in a YouTube player. The row says **PLAYING**. This means Transpose found Mr. Brightside's YouTube link. | Success. For future, we may wish to edit the colors, so that the color for the selected song is slightly easier to distinguish from the original color. |
| 32  | 1      | Click Mr. Brightside                                                                                                                                       | It plays in a Spotify player                                                                                      | Success                                                                                                                                                 |
| 33  | 2      | Click **SWITCH TO SPOTIFY** on the player                                                                                                                  | The same song plays on Spotify                                                                                    | Success                                                                                                                                                 |
| 34  | 2      | Go to **MY PLAYLISTS** while it's playing                                                                                                                  | It keeps playing, and the player links back to the playlist                                                       | Success                                                                                                                                                 |
| 35  | 1, 2   | If any song plays on the "wrong" platform with "Not on … yet, so this plays on …", click **ADD … LINK** and paste that song's link on the missing platform | "Added the … link for …" and the song now plays on the default player. If every song has both links, write "n/a". | Success                                                                                                                                                 |

### Access control and removing

| #   | Window | Do this                                                                        | Expect                                                               | Result  |
| --- | ------ | ------------------------------------------------------------------------------ | -------------------------------------------------------------------- | ------- |
| 36  | 1      | Copy the address of `Europe trip X` (it ends in `#/playlist/…`)                |                                                                      | Success |
| 37  | 2      | **SIGN OUT**, create a third account `outsider-X`, and open the copied address | "Not available": "This playlist doesn't exist, or you aren't on it." | Success |
| 38  | 2      | **SIGN OUT** and open the copied address again                                 | The **Sign in** page, with nothing from the playlist                 | Success |
| 39  | 1      | On `Europe trip X`, click the trash icon on a song, then **REMOVE**            | "Removed …" and the song is gone                                     | Success |

### Export and import (Sasha)

| #   | Window | Do this                                                                                                                                            | Expect                                                                                                           | Result  |
| --- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------- |
| 40  | 1      | On `Europe trip X`, click the **Export** icon                                                                                                      | The **Export** popup explains Soundiiz, with **TO SPOTIFY** and **TO YOUTUBE**                                   | Success |
| 41  | 1      | Click **TO SPOTIFY**, then **OPEN SOUNDIIZ**                                                                                                       | Soundiiz opens in a new tab with the playlist's tracks. You don't need to finish the transfer.                   | Success |
| 42  | 1      | Create an empty playlist `Empty X` and open it                                                                                                     | The **Export** icon is disabled                                                                                  | Success |
| 43  | 1      | Click **+** on **MY PLAYLISTS**, and drag a file that isn't a CSV (an image, say) onto "Or drag and drop the downloaded CSV here."                 | "Choose a playlist .csv file."                                                                                   | Success |
| 44  | 1      | Export a short Spotify playlist with [Exportify](https://exportify.app/), choose that CSV, name the playlist `Import X`, click **IMPORT PLAYLIST** | "Importing track 1 of N…" while it runs, then "Imported N of N tracks." The new playlist opens with those songs. | Success |

## What these tests don't cover

- **No automated tests for the interface.** The React app is only checked by hand, in the run above.
- **The real Spotify and YouTube APIs are only checked by hand.** Matching sometimes misses a YouTube match when the titles differ (it missed "Do-Re-Mi" from _The Sound of Music_ and "Wait For Me" from _Hadestown_). The automated tests can't catch that, because they fake the search.
- **Known issues, listed in the [development plan](development_plan.md#whats-left-before-the-final-demo):**
    - **No live updates.** A collaborator's change appears only after the playlist is reopened (step 28).
    - **Sharing actions without endpoints.** PlaylistSharing's `setPermissions`, `removeMember`, `leave`, and `stopSharing` are tested at the concept level, but nothing in the app uses them yet.
    - **No way to fix a wrong match.** Matching's `reject` is tested, but nothing in the app uses it.
- **Duplicate songs from different YouTube uploads.** If a song is already on Transpose and someone pastes a different YouTube upload of it, Transpose creates a second song with no Spotify link. [notes/duplicate-songs.md](../notes/duplicate-songs.md) traces why this happens and compares three fixes, each prototyped with tests. None is in place: the app still builds SongRegistering with no counterpart search ([src/build.ts](../src/build.ts)). So this can still happen, and no test in this run catches it.
- **Playlist names are unique across all of Transpose**, not per user, so two people can't both have a "Road Trip" (step 12). The Playlisting spec says so, and we'll see whether it bothers anyone in user testing.
