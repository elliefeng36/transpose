- make adding songs better ... ? Idk I feel like adding from youtube songs is really not good but maybe that's ok since we added the "add from spotify catalog" thing
- make it so that the loading animation (with the song notes) doesn't flicker -- e.g. it appears after 100 ms and then stays for at least a second, or something

- Sometimes Transpose doesn’t find the songs ? deja vu didn’t work
- Be able to expand and click to see more meta data before adding a song from spotify
- Be able to edit what the link is (if matching gets the wrong song)
- Add forgot password
- Make adding songs to playlist show live for other collaborators
- Make playlist importing faster with parallelization ?
- Loading animation - make it just a default loading animation that i can put in anywhere (also put it in when importing playlists)
- Get timestamps from youtube if its not on spotify
- Change the thresholds of the notes so people see eighth notes more often lol
- Invite by email
- Make dark mode prettier
- Fix the loop button – i think it should have the options
- No loop
- Loop only this song
- Loop whole playlist
- i don’t think the background playing works in diff windows?
- I think adding songs from spotify doesn’t work great sometimes, either
- E.g. I tried to add do-re-mi from sound of music, but it couldn’t find it on youtube, I think because it couldn’t find the exact title
- Maybe if it can’t find the exact title, it’ll try to check for other metadata, such as song length being approximately the same length, to confirm if it’s the right song?
- Maybe it should check song length regardless, so adding a spotify song doesn’t accidentally give the music video version on youtube (which would be longer and have more fluff)
- It also failed to find Wait For Me (Hadestown) … thonk

- For the next stage (found checking the beta against the rubrics):
- Sharing controls – PlaylistSharing has setPermissions, removeMember, leave, and stopSharing, but there are no endpoints or buttons for them. So owners can't let a member remove songs, take away a member's permissions, remove a member, or stop sharing, and members can't leave
- Live updates – the playlist page only loads when it opens, so songs other collaborators add don't show up until you reopen it (same as "show live for other collaborators" above). Maybe reload the open playlist every few seconds and when the window gets focus

- Note that usernames are not case-sensitive -- perhaps I should mention that to users when creating an account
    - also, when logging in, when a username doesn't exist, the error should be "no such user" rather than "username and password don't match". Like it should be clear if you got the username wrong, vs. if you get the password wrong.

- Right now, on the "Invites" page, there are two lines of italics when you have no invites. When there are no invites, I only want to see the latter italics (and not the first).
    - "Open an invite to see who is on the playlist and choose whether to join."
    - "No invites right now. When someone shares a playlist with you, it shows up here."

- users should be able to remove other users from playlists they own, as well as delete playlists. If a user deletes a playlist that someone else also contributes to, there's going to be a pop-up asking who should be the new owner. If no one owns a playlist (everyone who collaborating deleted it), then that playlist gets deleted permanently.

- the "Invites" is ugly when there's a number. -- the underline is broken up into two sections.![alt text](image.png)

- I also thing the invites popup is ugly. The title should be left-justified (as it is everywhere else)
  ![alt text](image-2.png)

- youtube/spotify watch history should contain the songs played through transpose, but I don't think it works ???

- owners should be able to specify who gets delete perms, instead of just all collaborators only getting one perm

# E's feedback

- quality of life improvement: make it so that the hover text describing buttons (invite a friend, members, etc etc) appears immediately instead of there being a slow fade-in time. (Fade-in should be immediate; fade-out could be slow. Remove the delay, and maybe shorten the fade)
- Instead of restricting user freedom (when song is already "in this playlist" you can't press it at all), just give a warning ("are you sure you want to add this song, it's already in the playlist)
- Loop button -- replay one song only
- When you search up a song that doesn't exist in the playlist, you should be asked if you want to add it. (No songs match "best part". Do you want to add it?) And when you click that, the "add a song" popup appears with "best part" already searched up
- he likes the imagery of the music notes, but would enjoy seeing the album covers SOMEWHERE -- he strongly associates music with their corresponding album covers
- auto-refresh is a nice quality of life thing, but not THAT important
- replace "delete playlist" with "leave playlist" (if there's multiple people) (he was very reluctant to hit that button bc it was unclear, before pressing that button, if deleting the playlist would delete it for everyone else)
- if you're an owner, the "members" description should say "manage members" instead, so it's clear that's where you manage permissions
- he wants a play button for a playlist -- that's what he's used to lol
- expects a description of the app as a home page (when not signed in), with a "create an account" button, rather than directly a "sign in" page
- also is there a way to reorder the songs in a playlist?

# DONE:

# November ???

- importing playlists <3
- make it so that songs play in the background even if you're not on that page

# Dec 2

- when adding a song, you should get a metadata popup
    - I want it so that when adding a song, instead of a song logo on the left, you show the album cover on the left. Additionally, when I want to add a song, I should be able to click on the song, and the popup will show the youtube/spotify embeds corresponding to that song.
    - More specifically, if the song is already on transpose, you'll show something very similar to what you see in the player when you play a song in transpose. There will be the embed on the left, the Title of the song, the artist name, the length of the song, a music timeline, a pause/start button, and a "switch to youtube/switch to spotify" button. So it basically looks the same as the player, but without the playlist specific elements (e.g. skip to next song, shuffle play, etc)

# Dec 3

- some UI changes
- the system uses song lengths to verify if the chosen song is correct (w/ a 10 second buffer)
- oh, one more thing. for the loading animation, i want to see it when you're importing a playlist, too. So there's the notes loading in, and then under the notes is the number of songs already uploaded (that line of text already exists, I'm just giving a reference of where the loading animation should go)
- users should be able to remove other users from playlists they own, as well as delete playlists. Whenever you do such a destructive move, a confirmation popup will show up. If a user deletes a playlist that someone else also contributes to, that pop-up will also ask who should be the new owner. If no one owns a playlist (everyone who collaborating deleted it), then that playlist gets deleted permanently.

Additionally when owners invite other users, they should be able to specify perms better. What that means is, for instance, an owner should be able to invite read-only users, add-only, add-and-delete, and delete-only (although I'm not sure what the last would be used for). Essentially, there's just a selector for add and delete perms respectively.

# Thing to do:

If the matching found the wrong song (e.g. the youtube link it found is wrong or something), you should be able to directly edit the song stored. Suppose Alice changes the link for "Let it Go" on her playlist. If this song is already used in other playlists, Alice's change shouldn't affect all the other playlists that already exist.

This does mean that we will need to edit Matching.
