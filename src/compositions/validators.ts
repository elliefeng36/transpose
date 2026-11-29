/**
 * Runtime checks for the app's endpoint inputs.
 *
 * The generated wire types constrain callers that compile against them; these reject the
 * untyped values a real request can carry. This module declares no reactions, endpoints,
 * views, or formers.
 */
import type { EndpointValidator } from "@mit-sdg/sync-engine/boundary";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOnly(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value);
  return actual.length === keys.length && keys.every((key) => Object.hasOwn(value, key));
}

function bounded(value: unknown, max: number): boolean {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max;
}

/** The session always arrives from the cookie binding: a string, or null when there is no cookie. */
function fromCookie(value: Record<string, unknown>): boolean {
  return typeof value["session"] === "string" || value["session"] === null;
}

/** A body holding the session plus each named field, every one a nonempty bounded string. */
function sessionWith(fields: Record<string, number>): EndpointValidator {
  const keys = ["session", ...Object.keys(fields)];
  return (value) =>
    record(value) &&
    hasOnly(value, keys) &&
    fromCookie(value) &&
    Object.entries(fields).every(([key, max]) => bounded(value[key], max))
      ? { ok: true }
      : { ok: false, detail: `expected ${keys.join(", ")} as bounded strings` };
}

export const credentialsInput: EndpointValidator = (value) =>
  record(value) &&
  hasOnly(value, ["username", "password"]) &&
  bounded(value["username"], 32) &&
  bounded(value["password"], 128)
    ? { ok: true }
    : { ok: false, detail: "username and password must be bounded strings" };

const ID = 128;

export const sessionOnlyInput = sessionWith({});
export const titleInput = sessionWith({ title: 100 });
export const playlistInput = sessionWith({ playlist: ID });
export const songInput = sessionWith({ playlist: ID, id: ID });
export const linkInput = sessionWith({ playlist: ID, link: 500 });
export const songLinkInput = sessionWith({ playlist: ID, id: ID, link: 500 });
export const inviteeInput = sessionWith({ playlist: ID, invitee: 32 });
export const inviteInput = sessionWith({ invite: ID });
export const searchInput = sessionWith({ text: 200 });
