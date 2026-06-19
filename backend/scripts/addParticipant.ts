import "dotenv/config";
import { randomInt } from "crypto";
import { participantRepository } from "../src/repositories/participantRepository";

// Excludes visually ambiguous characters (0/O, 1/I/L) so codes are easy to read and type.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_GROUP_LENGTH = 4;
const CODE_GROUPS = 2;
const MAX_CREATE_ATTEMPTS = 5;

function generateParticipantCode(): string {
  const groups = Array.from({ length: CODE_GROUPS }, () =>
    Array.from({ length: CODE_GROUP_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join(""),
  );
  return groups.join("-");
}

function isUniqueConstraintError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002";
}

async function createParticipant() {
  for (let attempt = 1; attempt <= MAX_CREATE_ATTEMPTS; attempt++) {
    try {
      return await participantRepository.create({ participantCode: generateParticipantCode() });
    } catch (err) {
      if (!isUniqueConstraintError(err) || attempt === MAX_CREATE_ATTEMPTS) throw err;
    }
  }
  throw new Error("unreachable");
}

async function main() {
  const count = process.argv[2] === undefined ? 1 : Number(process.argv[2]);
  if (!Number.isInteger(count) || count < 1) {
    console.error("Usage: npx tsx scripts/addParticipant.ts [count]");
    process.exit(1);
  }

  const participants = [];
  for (let i = 0; i < count; i++) {
    participants.push(await createParticipant());
  }

  console.log(`Created ${participants.length} participant${participants.length === 1 ? "" : "s"}:`);
  for (const p of participants) {
    console.log(p.participantCode);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
