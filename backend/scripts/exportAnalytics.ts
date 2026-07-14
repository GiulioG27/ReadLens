import "dotenv/config";
import { writeFileSync, mkdirSync } from "fs";
import { join } from "path";
import { prisma } from "../src/db";
import { analyticsRepository } from "../src/repositories/analyticsRepository";

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

async function main() {
  const [events, documents] = await Promise.all([
    analyticsRepository.listAllEvents(),
    prisma.document.findMany({ select: { id: true, title: true } }),
  ]);

  const titleByDocumentId = new Map(documents.map((d) => [d.id, d.title]));

  const header = "timestamp,documentTitle,eventType,payloadJson";
  const rows = events.map((event) => {
    const timestamp = event.createdAt.toISOString();
    const documentTitle = event.documentId ? titleByDocumentId.get(event.documentId) ?? "" : "";
    return [
      timestamp,
      csvEscape(documentTitle),
      event.eventType,
      csvEscape(JSON.stringify(event.payload)),
    ].join(",");
  });

  const exportsDir = join(__dirname, "..", "exports");
  mkdirSync(exportsDir, { recursive: true });
  const outPath = join(exportsDir, `analytics-${new Date().toISOString().replace(/[:.]/g, "-")}.csv`);
  writeFileSync(outPath, [header, ...rows].join("\n"));
  console.log(`Wrote ${events.length} events to ${outPath}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
