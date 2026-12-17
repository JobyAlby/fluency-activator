import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import test from "node:test";
import { createLocalAudioStorage, createS3AudioStorage, managedAudioUrl } from "./storage.mjs";

const key = `${"a".repeat(64)}.mp3`;
const asset = Buffer.from("ID3 recording fixture");

test("local storage atomically creates and reuses an immutable asset", async () => {
  const directory = await mkdtemp(join(tmpdir(), "fluency-storage-test-"));
  try {
    const storage = createLocalAudioStorage(directory);
    assert.equal(await storage.get(key), null);
    await storage.put(key, asset);
    await storage.put(key, Buffer.from("ID3 different recording"));
    assert.deepEqual(await storage.get(key), asset);
    assert.deepEqual(await readFile(join(directory, key)), asset);
    assert.equal(managedAudioUrl(key), `/api/audio/${key}`);
    await assert.rejects(storage.get("../escape.mp3"), /Invalid audio asset key/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("S3 adapter uses private-container keys and conditional immutable writes", async () => {
  class GetObjectCommand { constructor(input) { this.input = input; } }
  class PutObjectCommand { constructor(input) { this.input = input; } }
  const client = {
    async send(command) {
      assert.equal(command.input.Bucket, "lesson-assets");
      assert.equal(command.input.Key, key);
      if (command instanceof PutObjectCommand) {
        assert.equal(command.input.IfNoneMatch, "*");
        assert.deepEqual(command.input.Body, asset);
        assert.equal(command.input.ContentType, "audio/mpeg");
        throw { $metadata: { httpStatusCode: 412 } };
      }
      return { Body: Readable.from([asset]), ContentLength: asset.length };
    },
  };
  const storage = createS3AudioStorage(client, { GetObjectCommand, PutObjectCommand }, "lesson-assets");
  await storage.put(key, asset);
  assert.deepEqual(await storage.get(key), asset);
  client.send = async () => { throw { name: "NoSuchKey" }; };
  assert.equal(await storage.get(key), null);
});
