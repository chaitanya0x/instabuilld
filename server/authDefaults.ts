import type { StoredAuth } from './store.ts';

/**
 * Server-only default salted scrypt verifier hashes.
 * No plaintext password or plaintext security answer is stored anywhere in source code.
 * Environment variables (ADMIN_PASSWORD, ADMIN_SECURITY_QUESTION, ADMIN_SECURITY_ANSWER)
 * and password resets saved in data/auth.json take precedence over these defaults.
 */
export const DEFAULT_AUTH_VERIFIER: StoredAuth = {
  salt: 'd181481364c17fc50d300a152c5bdb6d',
  hash: '1af7b113cafa678439110f7df42afd4912f85227238743f96041cb591c03b82d1bcef38ef4841946040effff133bafd602eb2c6a7ccf1e191dc94c6c9d9b6c88',
  securityQuestion: 'What is your name?',
  securityAnswerSalt: '3b3008d6309c6c781e134970ecf07587',
  securityAnswerHash: '3b577a5381cea7354dd9e1879c3316002fd3ecc9c9713aaef09cf107c5aaf6bcea200cd1468d9dbd7a33e38b4181f323bac8ea56dab72ba42ad29b647e13ae72',
  passwordUpdatedByReset: false,
};
