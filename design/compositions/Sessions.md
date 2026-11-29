# Sessions

Sessions connect accepted account credentials to opaque, expiring sessions. An account's reference is its username, and that reference is what every other concept knows a person by.

[Creating an account](reaction:Sessions.EnteringApplication.Register) registers the username and password and starts a session for the new account. [Signing in](reaction:Sessions.EnteringApplication.SignIn) proves an existing account's password and starts a new session for it. In both cases the session's subject is the account whose credentials were accepted, so a caller can't choose a different one. Both answer with the session and when it expires; in the browser the HTTP layer turns those into a cookie rather than handing them to page scripts.

```endpoints
Sessions.EnteringApplication.Register at /auth/register
Sessions.EnteringApplication.SignIn at /auth/sign-in
```

An [active session answers with its account](reaction:Sessions.CurrentAccount.CurrentUser), which is how the app learns who is signed in when it opens. A missing, ended, or expired session answers NOT_SIGNED_IN.

```endpoints
Sessions.CurrentAccount.CurrentUser at /auth/current
```

[Signing out](reaction:Sessions.LeavingApplication.SignOut) ends the presented session. The account's other sessions are unaffected, and the ended one no longer opens the library.

```endpoints
Sessions.LeavingApplication.SignOut at /auth/sign-out
```
