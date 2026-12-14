import { type OwnerSite } from './owner-policy.js';
export declare const AUTH_ISSUER = "https://accounts.dkz12345.com";
export declare const ACCOUNTS_URL = "https://accounts.dkz12345.com";
export declare const SESSION_COOKIE = "__dkz_session";
export interface AuthSessionClaims {
    iss: string;
    sub: string;
    sid: string;
    azp: string;
    iat: number;
    nbf: number;
    exp: number;
    auth_time: number;
    username: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
    [key: string]: unknown;
}
export interface AuthUser {
    id: string;
    sessionId: string;
    username: string;
    name: string | null;
    email: string | null;
    image: string | null;
    authTime: number;
}
export type TokenSource = 'bearer' | 'cookie';
export type AuthResult = {
    ok: true;
    user: AuthUser;
    claims: AuthSessionClaims;
    source: TokenSource;
} | {
    ok: false;
    reason: 'missing' | 'invalid';
};
export type OwnerGateResult = {
    ok: true;
    user: AuthUser;
    claims: AuthSessionClaims;
    source: TokenSource;
} | {
    ok: false;
    status: 401;
    reason: 'unauthenticated';
} | {
    ok: false;
    status: 403;
    reason: 'not-owner' | 'stale-session';
    user: AuthUser;
};
export interface AuthGateOptions {
    /** SPKI PEM public key from dkz-auth (single-line or with literal \n escapes). */
    jwtKey: string;
    /** Exact origin of this site, e.g. 'https://games.dkz12345.com'. Refuses tokens for other sites. */
    siteOrigin: string;
    /** Expected JWT issuer. Defaults to AUTH_ISSUER. */
    issuer?: string;
    /** Accounts portal base URL for redirects. Defaults to ACCOUNTS_URL. */
    accountsUrl?: string;
    /** Clock skew tolerance in seconds. Defaults to 10. */
    clockToleranceSec?: number;
}
export interface HeadersLike {
    authorization?: string | string[] | undefined;
    cookie?: string | string[] | undefined;
}
export interface AuthGate {
    verify(token: string): AuthSessionClaims | null;
    authenticate(headers: HeadersLike): AuthResult;
    requireOwner(headers: HeadersLike, options: {
        ownerUserId: string;
        site: OwnerSite;
        bearerOnly?: boolean;
    }): OwnerGateResult;
    accountUrls: {
        signIn(redirectUrl: string): string;
        reauth(redirectUrl: string): string;
        account(redirectUrl?: string): string;
    };
}
export declare function createAuthGate(options: AuthGateOptions): AuthGate;
export { ownerSessionAcceptable, type OwnerSite } from './owner-policy.js';
