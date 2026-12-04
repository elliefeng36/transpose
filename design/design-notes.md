# Design Notes

How our design changed between the concept design in [F3](../F3/) and the beta, and why. The current specs are in [concepts/](concepts/) and [compositions/](compositions/). For problems we diagnosed along the way, see [notes/](../notes/).

## Concepts

F3 had four concepts: SongRegistering, SongTransposing, Playlisting, and PlaylistSharing. The beta has seven.

| F3                | Beta                                                                                                                         |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| SongRegistering   | [SongRegistering](concepts/SongRegistering.md)                                                                               |
| SongTransposing   | [Matching](concepts/Matching.md), plus the [Transposing](compositions/Transposing.md) reactions                              |
| Playlisting       | [Playlisting](concepts/Playlisting.md)                                                                                       |
| PlaylistSharing   | [PlaylistSharing](concepts/PlaylistSharing.md)                                                                               |
| (none)            | [Authenticating](concepts/Authenticating.md) and [Sessioning](concepts/Sessioning.md)                                        |
| (none)            | [CatalogSearching](concepts/CatalogSearching.md)                                                                             |

### SongTransposing became Matching plus reactions (Nov 21)

In F3, SongTransposing both stored songs' cross-platform links and searched for them. We split that up:

- **SongRegistering** only records a song and the links it's given.
- **Matching** finds a song's counterpart on another platform from its title and artist.
- **The [Transposing](compositions/Transposing.md) reactions** connect the two. When a song is registered from Spotify with no YouTube link, they ask Matching to find one and attach it, and the same from YouTube to Spotify.

Deciding to look for the other platform's link is the application's choice, not part of what it means to register a song, so it belongs in a reaction. Making Matching its own concept also gave us somewhere to handle YouTube's limit of about 100 searches a day:

- Matching remembers every answer, so the same search is never paid for twice.
- It stops searching a platform that reports its quota is used up, until the quota resets.
- It can be told an answer is wrong and move to the next candidate.

### Accounts (alpha, Nov 23)

F3 had no accounts. We added Authenticating, which handles usernames and passwords, and Sessioning, which keeps a signed-in session. Together they tell PlaylistSharing who is viewing or editing a playlist, so the server can check permissions. The session lives in an `HttpOnly` cookie, so the browser's scripts can't read it.

### CatalogSearching (Nov 29)

At the alpha, adding a song nobody had added before meant finding its link on Spotify or YouTube and pasting it. Our mentor suggested a search that fills in as you type. CatalogSearching searches Spotify's catalog by part of a title or artist. It remembers each search for a day and stops calling Spotify when Spotify asks it to slow down, so typing doesn't burn through our API quota. The add-song box shows songs already on Transpose first, then Spotify results.

### Platforms are generic (Nov 30)

SongRegistering and Matching used to name Spotify and YouTube directly. Now they take a platform identifier, and the application supplies each platform's link and search adapters ([types.md](types.md)). Our mentor asked us to make sure we weren't locked into two services. The app still provides only Spotify and YouTube.

### Collaborators can invite (Nov 30)

In F3 and at the alpha, only a playlist's owner could invite people. Now any member can invite. A friend who joins can bring in their own friends without going through the owner. The owner still controls permissions: members can add songs but not remove them unless the owner allows it.

## Features

### Playing songs inside Transpose

The F3 journey had Transpose send each listener to their preferred platform. The beta plays songs in embedded Spotify and YouTube players inside Transpose instead:

- Each user picks a **default player** in their settings.
- A song with no link on that platform plays on the other one, and the player says so ("Not on YouTube yet, so this plays on Spotify.").
- The player can switch platforms for the playlist that's playing, and it keeps playing while you move between pages.

We tested embedding first, in the F3 [embed test](../embeds/). We wanted to confirm that Premium listeners keep their full Spotify tracks and ad-free YouTube when playing through an embed. Playback lives entirely in the front end, so Transpose still doesn't connect to anyone's streaming account or store what they listen to, as we promised in F3.

### Exporting through Soundiiz

F3 planned for Transpose to export a playlist straight to Spotify or YouTube. Spotify limits apps in development mode to five authorized users, so Transpose instead sends the track list to Soundiiz. There, the listener connects their own account and reviews the matches before anything is saved. Export calls an outside service, so it's a server route in [src/main.ts](../src/main.ts), not a concept endpoint. It checks the same session and view permission. Edits made after an export need a new export.

### Importing from CSV (Nov 30)

Our mentor asked for importing existing playlists. Spotify and YouTube playlists can be downloaded as CSV with Exportify and YouTube Playlist to CSV. When a user imports one, the browser creates the playlist and adds each track through the same add-link endpoint as a pasted link. Matching and permissions therefore work exactly as they do when adding by hand. Rows that fail are skipped and counted.

### Checking a song before adding it (Dec 3)

Picking a search result or pasting a link used to add the song straight away, with whatever match Transpose found on the other platform. Now it opens the song in the same player as the bottom of the page, with search results showing album covers. People can play it, switch platforms to check the match, and then confirm.

- A song already on Transpose opens with the links it has.
- A song that isn't on Transpose yet is looked up by CatalogSearching, which gained a `lookup` action, without registering it. Matching then looks for it on the other platform. Previewing therefore leaves nothing behind in SongRegistering.
- If the match is a different song, "Try another match" calls Matching's `reject`, which moves on to the next candidate without searching again.
- Adding the song registers the link as before. The Transposing reactions ask Matching the same question, and Matching answers from memory, so the song gets the match that was checked.

### Checking lengths when matching (Dec 3)

Matching used to take the first result of the other platform's search. YouTube's search is loose, so this sometimes picked a different song. For example, "Maria" from The Sound of Music is 3:19 on Spotify, and the video Transpose found was a 2:05 recording of a different song. Matching now takes the song's length, and a search result only counts if its length is within 10 seconds of it. The same recording can be a second or two longer on one platform; a different song, a live version, or a music video with a long intro usually differs by more.

- YouTube's search doesn't report lengths, so each search makes one more `videos.list` call for all the results (1 unit of quota, next to the search's 100). Searches ask for 10 results instead of 5, at no extra cost, so a result of the right length is more likely to be among them.
- YouTube lookups now ask `videos.list` first, which also gives the video's length, so a song registered from YouTube is checked against its Spotify match too. When YouTube's quota has run out, oEmbed still gives the title and channel, with no length, and the match is made by title and artist alone.
- Matching remembers answers by platform, title, artist, and length, so a song with the same title and artist but another length gets its own search.
- A music video registered from YouTube can be too long to match the song on Spotify. It then keeps only its YouTube link, and someone can add the Spotify link by hand.
- Songs matched before this change keep the links they have.

### Permissions, removing members, and deleting playlists (Dec 3)

Sharing used to have one setting: everyone who accepted could add songs and not remove them. PlaylistSharing already had actions for changing permissions, removing members, and leaving, but nothing in the app called them.

- An invitation now says whether the invitee may add songs and whether they may remove them, so an owner can invite someone who only listens. Members can still invite, but can't give anyone a permission they don't have.
- The owner sees everyone in a Members popup, can switch each person's permissions, and can remove someone after confirming.
- Deleting a playlist depends on who's on it. A member who deletes it leaves it, and it stays for everyone else. The owner of a playlist others are on picks a member to own it next, then leaves. The owner of a playlist no one else is on deletes it for good, which frees its title. So a playlist ends only when the last person on it deletes it, and a playlist always has an owner.
- PlaylistSharing gained `transfer`, and Playlisting gained `delete` and `transfer`. The [SharingPlaylists](compositions/SharingPlaylists.md) reactions keep the two concepts in step, as they already did when a playlist was created.
- Every destructive step (removing someone, deleting, handing over) asks first.

### Song versions

The F3 journey had users pick a specific version of a song, such as a remix, by adding it as a new "version" of an existing song. In the beta, each recording is its own song:

- A pasted link that's already known returns its song.
- A link whose ISRC (a recording's industry ID) matches a registered song joins that song.
- Any other link becomes a new song.

A remix or live recording therefore becomes its own song, and users choose it by pasting its link or picking it from search, where each Spotify result shows its album.

The side effect is that two YouTube uploads of the same recording can become two songs, because YouTube doesn't report ISRCs. [notes/duplicate-songs.md](../notes/duplicate-songs.md) diagnoses this and compares three fixes. None is in place yet.

## The F3 user journey in the beta

| F3 journey                                                                | Beta                                                                                                                                       |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Sasha and Yasmin create accounts                                          | Same                                                                                                                                       |
| Sasha creates "Europe trip!" and shares it with Yasmin                    | Sasha invites Yasmin by username, and Yasmin accepts from her Invites page                                                               |
| Sasha pastes a Spotify link, and Transpose finds the YouTube link         | Same. She can also search instead of pasting                                                                                              |
| Yasmin finds "All Too Well" because someone already added it              | Same: songs already on Transpose come first in search                                                                                     |
| Yasmin adds a remix as a new version                                      | She pastes the remix's link or picks it from search, and it becomes its own song (see [Song versions](#song-versions))                   |
| Each plays the playlist on their own platform                             | Each plays it inside Transpose, on their default player                                                                                   |
| Sasha adds a song, and it appears immediately                             | Not yet: Yasmin sees it after reopening the playlist (see the [development plan](../F5/development_plan.md#whats-left-before-the-final-demo)) |
| They export the playlist before losing signal                             | Export sends the playlist to Soundiiz, which copies it to their account                                                                    |

## Not built yet

- **Some sharing actions can't be used in the app yet.** PlaylistSharing implements and tests `setPermissions`, `removeMember`, `leave`, and `stopSharing`, but no endpoint or screen uses them. So the owner can't yet let a member remove songs, the owner can't remove a member, and members can't leave.
- **Correcting a wrong match after a song is added.** A match can be rejected while checking a song before adding it, but a song already in a playlist keeps its link. SongRegistering has no way to replace a link yet.

Both are in the [development plan](../F5/development_plan.md).
