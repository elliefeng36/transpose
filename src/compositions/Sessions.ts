/**
 * Accounts and browser sessions: creating an account, signing in and out, and finding out
 * who the current session belongs to.
 *
 * Authenticating proves an account, whose reference is its username. Sessioning holds an
 * opaque, expiring session for an external subject. Neither names the other; the link is here.
 * In the browser deployment the session travels in an HttpOnly cookie (see src/edge.ts).
 */
import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { no, where } from "@mit-sdg/sync-engine/language";
import { concepts } from "../concepts.ts";
import { credentialsInput, sessionOnlyInput } from "./validators.ts";

const { Authenticating, Sessioning } = concepts;

const Register = endpoint(
  "/auth/register",
  ({ username, password, account, session, expiresAt }) =>
    receive({ username, password })
      .then(Authenticating.register({ username, password }).responds({ account }))
      .then(Sessioning.start({ subject: account }).responds({ session, expiresAt }))
      .then(respond({ account, session, expiresAt })),
  { input: { required: ["username", "password"] }, validators: { input: credentialsInput } },
);

const SignIn = endpoint(
  "/auth/sign-in",
  ({ username, password, account, session, expiresAt }) =>
    receive({ username, password })
      .then(Authenticating.authenticate({ username, password }).responds({ account }))
      .then(Sessioning.start({ subject: account }).responds({ session, expiresAt }))
      .then(respond({ account, session, expiresAt })),
  { input: { required: ["username", "password"] }, validators: { input: credentialsInput } },
);

const CurrentUser = endpoint(
  "/auth/current",
  ({ session, user }) =>
    receive({ session }).then(
      where(Sessioning._active({ session }).is({ subject: user }))
        .then(respond({ account: user }))
        .named("active"),
      where(no(Sessioning._active({ session })))
        .then(respond({ error: "NOT_SIGNED_IN" }))
        .named("inactive"),
    ),
  { input: { required: ["session"] }, validators: { input: sessionOnlyInput } },
);

const SignOut = endpoint(
  "/auth/sign-out",
  ({ session, ended }) =>
    receive({ session })
      .then(Sessioning.end({ session }).responds({ ended }))
      .then(respond({ signedOut: ended })),
  { input: { required: ["session"] }, validators: { input: sessionOnlyInput } },
);

export const composition = {
  EnteringApplication: { Register, SignIn },
  CurrentAccount: { CurrentUser },
  LeavingApplication: { SignOut },
};
