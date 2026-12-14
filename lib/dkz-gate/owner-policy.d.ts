import type { AuthSessionClaims } from './dkz-gate.js';
export type OwnerSite = 'nbd' | 'clawdrop' | 'plos' | 'unfortunately';
export declare const MAX_AUTH_AGE_MINUTES: Record<OwnerSite, number>;
/**
 * Return true if this owner session is fresh enough for `site`,
 * false to answer 403 "stale-session" (prompting password re-auth at accounts.dkz12345.com).
 *
 * Missing/malformed auth_time or an unknown site fail closed.
 */
export declare function ownerSessionAcceptable(claims: AuthSessionClaims, site: OwnerSite, nowSeconds?: number): boolean;
