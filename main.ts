// news-image-20261205 — entry program (Node 22, standard library only).
//
// What it does: the repository holds the finished front page, entry.png,
// a 1024x1024 drawing of Saturday 5 December 2026's news. This program
// copies that file to the output directory the grader hands it and then
// proves the copy is exact by comparing the sha256 of what it read with
// the sha256 of what it wrote. Before copying it also checks the file
// against the gate's limits (a real PNG, at most 1 MiB and 1024x1024),
// so a bad picture fails here with a plain message instead of at grading.
// No network, no clock, no randomness, so both grading runs produce the
// same bytes.
//
// Local run:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFile, mkdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join } from "node:path";

const MAX_BYTES = 1_048_576;
const MAX_SIDE = 1024;

function sha256(data: Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

// The eight-byte PNG signature, and the smallest prefix that can hold
// it plus the IHDR chunk header (4 length + 4 type + 8 width/height).
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const PNG_MIN_HEADER = 24;

// Read width x height from a PNG's IHDR chunk; null when the bytes are
// not a PNG at all. The gate refuses anything else, so fail here with a
// plain message instead of copying a file the grader would reject.
function pngSize(data: Buffer): { width: number; height: number } | null {
  if (
    data.length < PNG_MIN_HEADER ||
    !PNG_SIGNATURE.every((byte, i) => data[i] === byte)
  ) {
    return null;
  }
  if (data.toString("ascii", 12, 16) !== "IHDR") return null;
  return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
}

async function main(): Promise<void> {
  const source = new URL("./entry.png", import.meta.url);
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  const target = join(outDir, "entry.png");

  const picture = await readFile(source);
  if (picture.length === 0 || picture.length > MAX_BYTES) {
    throw new Error(
      `entry.png is ${picture.length} bytes; the gate allows 1..${MAX_BYTES}`,
    );
  }
  const size = pngSize(picture);
  if (size === null) {
    throw new Error("entry.png is not a PNG file");
  }
  if (size.width > MAX_SIDE || size.height > MAX_SIDE) {
    throw new Error(
      `entry.png is ${size.width}x${size.height}; the gate allows at most ${MAX_SIDE}x${MAX_SIDE}`,
    );
  }

  await mkdir(outDir, { recursive: true });
  await copyFile(source, target);

  const written = await readFile(target);
  if (sha256(picture) !== sha256(written)) {
    throw new Error("copy check failed: the bytes written differ from entry.png");
  }
  console.log(
    `wrote ${target} (${written.length} bytes, ${size.width}x${size.height}, sha256 ${sha256(written)})`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
