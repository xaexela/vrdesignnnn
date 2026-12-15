import { NextResponse } from "next/server";
import * as oauth from "oauth4webapi";
import { DISCORD_CALLBACK_PATH, getAdminSettings, isDiscordId } from "./admin-settings";
import { adminCookieName, adminCookieOptions } from "./admin-session";

type AdminSettings = NonNullable<ReturnType<typeof getAdminSettings>>;
type SignInError = "denied" | "retry";

const discord = {
  issuer: "https://discord.com",
  authorization_endpoint: "https://discord.com/api/oauth2/authorize",
  token_endpoint: "https://discord.com/api/oauth2/token",
  authorization_response_iss_parameter_supported: true,
} satisfies oauth.AuthorizationServer;
const profileUrl = new URL("https://discord.com/api/v10/users/@me");
const flowMaxAge = 10 * 60;

export const redirectHeaders = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

export function adminRedirect(settings: AdminSettings, feedback?: SignInError) {
  const url = new URL("/", settings.origin);
  if (feedback) url.searchParams.set("discord", feedback);
  return NextResponse.redirect(url, { status: 303, headers: redirectHeaders });
}

export const stateCookie = (secure: boolean) => adminCookieName("discord-state", secure);
export const verifierCookie = (secure: boolean) => adminCookieName("discord-verifier", secure);

export function clearDiscordFlow(response: NextResponse, secure: boolean) {
  const options = adminCookieOptions(secure, 0);
  response.cookies.set(stateCookie(secure), "", options);
  response.cookies.set(verifierCookie(secure), "", options);
  return response;
}

export function discordSignInError(settings: AdminSettings, error: SignInError) {
  return clearDiscordFlow(adminRedirect(settings, error), settings.secure);
}

export async function beginDiscordSignIn(settings: AdminSettings) {
  const state = oauth.generateRandomState();
  const verifier = oauth.generateRandomCodeVerifier();
  const url = new URL(discord.authorization_endpoint);
  url.search = new URLSearchParams({
    client_id: settings.clientId,
    response_type: "code",
    redirect_uri: new URL(DISCORD_CALLBACK_PATH, settings.origin).href,
    scope: "identify",
    state,
    code_challenge: await oauth.calculatePKCECodeChallenge(verifier),
    code_challenge_method: "S256",
  }).toString();

  const response = NextResponse.redirect(url, { status: 303, headers: redirectHeaders });
  const options = adminCookieOptions(settings.secure, flowMaxAge);
  response.cookies.set(stateCookie(settings.secure), state, options);
  response.cookies.set(verifierCookie(settings.secure), verifier, options);
  return response;
}

export async function getDiscordProfile(settings: AdminSettings, params: URLSearchParams, state: string, verifier: string) {
  const client = { client_id: settings.clientId };
  const authorized = oauth.validateAuthResponse(discord, client, params, state);
  const response = await oauth.authorizationCodeGrantRequest(
    discord,
    client,
    oauth.ClientSecretBasic(settings.clientSecret),
    authorized,
    new URL(DISCORD_CALLBACK_PATH, settings.origin).href,
    verifier,
    { signal: AbortSignal.timeout(10_000) },
  );
  const tokens = await oauth.processAuthorizationCodeResponse(discord, client, response);
  const profileResponse = await oauth.protectedResourceRequest(
    tokens.access_token,
    "GET",
    profileUrl,
    undefined,
    undefined,
    { signal: AbortSignal.timeout(10_000) },
  );
  if (!profileResponse.ok) throw new Error("Discord user lookup failed");

  const profile: { id?: unknown; global_name?: unknown; username?: unknown } | null = await profileResponse.json();
  if (!isDiscordId(profile?.id)) throw new Error("Discord returned an invalid user ID");
  const displayName = [profile.global_name, profile.username].find(
    (value): value is string => typeof value === "string" && value.trim().length > 0,
  ) ?? profile.id;
  return { discordId: profile.id, displayName };
}
