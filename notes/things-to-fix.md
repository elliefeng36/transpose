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

DONE:

- importing playlists <3
- make it so that songs play in the background even if you're not on that page
