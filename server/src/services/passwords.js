import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';

let dummyHash;

export function hashPassword(password) {
  return argon2.hash(password, { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 });
}

export async function warmPasswordVerification() {
  dummyHash ??= hashPassword(randomBytes(32).toString('base64url'));
  await dummyHash;
}

export async function verifyPassword(passwordHash, password) {
  if (!passwordHash) await warmPasswordVerification();
  const matches = await argon2.verify(passwordHash ?? await dummyHash, password);
  return Boolean(passwordHash && matches);
}
