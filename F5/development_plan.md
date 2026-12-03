# Development Plan (Beta)

This plan replaces the one in [F4/development_plan.md](../F4/development_plan.md). It covers what we built between the alpha (Nov 23) and the beta (Dec 2), how our plans changed, and what's left before the final demo on Dec 9.

## Progress since the alpha

| Date   | Who    | What                                                                                                                                                                               | Commit                                                             |
| ------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Nov 28 | Sophie | Built the full React interface from the [F5 wireframes](wire%20framing.pdf), with the sheet-music look from our F3 visual study and a dark "cyanotype" mode                        | [0b70eae](https://github.com/elliefeng36/transpose/commit/0b70eae) |
| Nov 29 | Ellie  | Set up production settings and deployed the app at [transpose.mit-sdg.dev](https://transpose.mit-sdg.dev/)                                                                         | [60ece7c](https://github.com/elliefeng36/transpose/commit/60ece7c) |
| Nov 29 | Sophie | Added the **CatalogSearching** concept: type part of a title or artist to search Spotify's catalog, including songs nobody has added yet, and add a song straight from the results | [cc8b7c6](https://github.com/elliefeng36/transpose/commit/cc8b7c6) |
| Nov 30 | Ellie  | Made platforms generic: SongRegistering and Matching no longer hard-code Spotify and YouTube, so another service can be added by giving it link and search adapters                | [4277c2b](https://github.com/elliefeng36/transpose/commit/4277c2b) |
| Nov 30 | Ellie  | Added importing a playlist from a CSV file exported by Exportify (Spotify) or YouTube Playlist to CSV                                                                              | [4bf8ab6](https://github.com/elliefeng36/transpose/commit/4bf8ab6) |
| Nov 30 | Hailey | Music keeps playing when you switch pages                                                                                                                                          | [6525880](https://github.com/elliefeng36/transpose/commit/6525880) |
| Nov 30 | Hailey | Added searching your playlists, and stopped the loading indicator from flickering                                                                                                  | [5f8dd16](https://github.com/elliefeng36/transpose/commit/5f8dd16) |
| Nov 30 | Hailey | Collaborators, not just owners, can invite people to a playlist                                                                                                                    | [9d3bfee](https://github.com/elliefeng36/transpose/commit/9d3bfee) |

Every concept in [design/concepts/](../design/concepts/) is now implemented. There are seven: Authenticating, Sessioning, SongRegistering, Matching, CatalogSearching, Playlisting, and PlaylistSharing.

## How our plans changed

- **Collaborators can invite people.** In the F4 design, only the owner could invite. Now any member can invite their own friends. The owner still decides who can remove songs, and can revoke a member's editing permissions or remove them.
- **The interface follows the F5 wireframes.** They build on the sheet music and cyanotype study from F3.

## What's left before the final demo

| Deliverable                                       | Responsible                    | Date               | Status      |
| ------------------------------------------------- | ------------------------------ | ------------------ | ----------- |
| Manual testing and bug fixing on the deployed app | Hailey, Ellie, Maynard         | Through Sat, Dec 5 | In progress |
| User testing                                      | Hailey, Ellie, Maynard, Sophie | Sat, Dec 5         | Not started |
| Update app based on user feedback                 | Hailey, Ellie, Maynard, Sophie | Sun, Dec 6         | Not started |
| Project report                                    | Hailey, Ellie, Maynard, Sophie | Sun, Dec 6         | Not started |
| F6 user testing due                               | Hailey, Ellie, Maynard, Sophie | Mon, Dec 7         | Not started |
| F7 final demo and project report due              | Hailey, Ellie, Maynard, Sophie | Wed, Dec 9         | Not started |

### Planned for the next stage

- **Sharing controls.** PlaylistSharing already implements and tests `setPermissions`, `removeMember`, `leave`, and `stopSharing`, but no endpoint or screen uses them yet. We'll add endpoints and owner controls so that:
  - an owner can let a member remove songs, or take away a member's editing permissions;
  - an owner can remove a member or stop sharing;
  - a member can leave a playlist.
- **Live updates.** The playlist page loads once, when it opens, so a song one collaborator adds doesn't appear for the others until they reopen the playlist. The page should pick up changes without being reopened, as the F3 user journey promises.

### Known issues from our own testing

We found these while testing the beta ourselves. We'll decide which to fix after user testing shows what matters most.

- **Missed matches.** Matching sometimes can't find a Spotify song on YouTube when the titles differ, as happened with "Do-Re-Mi" from _The Sound of Music_ and "Wait For Me" from _Hadestown_. Comparing song lengths could confirm a match without an exact title. It would also keep a longer music-video upload from being picked over the audio.
- **Wrong matches can't be corrected.** There's no way to change a song's link once Matching picks the wrong one.
- **Looping.** The loop button should offer three modes: no loop, loop this song, and loop the playlist.
- **Smaller ideas.** Forgot password, invite by email, see a song's details before adding it from Spotify, faster playlist import, a loading animation during import, and a more polished dark mode.

### Questions we want user testing to answer

These are the open questions from our [F4 design summary](../F4/design_summary.md):

- **Invites.** Inviting by username means a friend needs an account before they can be invited. Would an invite link be easier?
- **Permissions.** Permissions are set per member. Do people also want per-song rules, such as only removing songs they added?

## Key risks

- **YouTube's search quota.** YouTube allows about 100 searches a day by default, and a user testing session that adds many new songs could use them up.
    - Mitigation: Matching remembers every answer, so a song is only searched for once. When YouTube reports that the quota is used up, Matching stops searching YouTube until the quota resets.
    - Fallback: users can paste the other platform's link for a song by hand.
