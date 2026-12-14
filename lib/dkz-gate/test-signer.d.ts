import { type AuthSessionClaims } from './dkz-gate.js';
export interface TestSigner {
    /** SPKI PEM public key to pass as jwtKey. */
    jwtKey: string;
    /** Mint a signed RS256 token; `null` removes a claim from the payload. */
    token(claims?: Partial<Record<keyof AuthSessionClaims, unknown>>, header?: Record<string, unknown>): string;
}
export declare function createTestSigner(defaults?: Partial<AuthSessionClaims>): TestSigner;
