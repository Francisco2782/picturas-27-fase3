const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

// Exercise the controller's query and cleanup without connecting to MongoDB.
const model = require.resolve("../models/audioExtraction");
let records;
require.cache[model] = {
  exports: {
    find: ({ expires_at }) => ({
      exec: async () => records.filter((row) => row.expires_at <= expires_at.$lte),
    }),
    deleteOne: ({ _id }) => ({
      exec: async () => { records = records.filter((row) => row._id !== _id); },
    }),
  },
};
const {
  AUDIO_EXTRACTION_TTL_MS,
  cleanupExpiredAudioExtractions,
  removeAudioExtraction,
} = require("../utils/audioExtractions");

function extraction(id, expiresAt) {
  return {
    _id: id,
    user_id: "owner",
    project_id: "project",
    expires_at: new Date(expiresAt),
    file_path: `users/owner/projects/project/audio-extract-${randomUUID()}/extracted.m4a`,
  };
}

test("expiry includes the one-hour boundary and preserves active downloads", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1000 });
  assert.equal(AUDIO_EXTRACTION_TTL_MS, 3600000);
  const deadline = Date.now() + AUDIO_EXTRACTION_TTL_MS;
  const expired = extraction("expired", deadline);
  const active = extraction("active", deadline + 1);
  records = [expired, active];
  const rm = t.mock.method(fs.promises, "rm", async () => {});
  await cleanupExpiredAudioExtractions();
  assert.equal(rm.mock.callCount(), 0);
  t.mock.timers.tick(AUDIO_EXTRACTION_TTL_MS);
  await cleanupExpiredAudioExtractions();
  assert.deepEqual(records, [active]);
  assert.deepEqual(rm.mock.calls[0].arguments, [
    path.resolve(__dirname, "../images", path.dirname(expired.file_path)),
    { recursive: true, force: true },
  ]);
});

test("a failed removal leaves a retryable record and does not block other downloads", async (t) => {
  const failed = extraction("failed", 0);
  records = [failed, extraction("other", 0)];
  t.mock.method(console, "error", () => {});
  const rm = t.mock.method(fs.promises, "rm", async () => {});
  rm.mock.mockImplementationOnce(async () => { throw new Error("storage unavailable"); });
  await cleanupExpiredAudioExtractions();
  assert.deepEqual(records, [failed]);
  await cleanupExpiredAudioExtractions();
  assert.deepEqual(records, []);
  assert.equal(rm.mock.callCount(), 3);
});

test("cleanup refuses paths outside the recorded extraction directory", async (t) => {
  const row = extraction("invalid", 0);
  records = [row];
  const rm = t.mock.method(fs.promises, "rm", async () => {});
  for (const file_path of [
    "extracted.m4a",
    "users/owner/projects/project/extracted.m4a",
    row.file_path.replace("owner", "other"),
    row.file_path.replace("project/", "other/"),
    row.file_path.replace("audio-extract-", "video-merge-"),
    row.file_path.replace("extracted.m4a", "../extracted.m4a"),
    row.file_path.replace("extracted.m4a", "source.mp4"),
  ]) {
    await assert.rejects(removeAudioExtraction({ ...row, file_path }), /Invalid audio extraction path/);
  }
  assert.equal(rm.mock.callCount(), 0);
  assert.deepEqual(records, [row]);
});

test("expiry retries a database failure after the folder was removed", async (t) => {
  const row = extraction("retry", 0);
  records = [row];
  t.mock.method(console, "error", () => {});
  const rm = t.mock.method(fs.promises, "rm", async () => {});
  const controller = require("../controllers/audioExtraction");
  const remove = t.mock.method(controller, "deleteById");
  remove.mock.mockImplementationOnce(async () => { throw new Error("database unavailable"); });
  await cleanupExpiredAudioExtractions();
  assert.deepEqual(records, [row]);
  await cleanupExpiredAudioExtractions();
  assert.deepEqual(records, []);
  assert.equal(rm.mock.callCount(), 2);
  assert.equal(rm.mock.calls[1].arguments[1].force, true);
});
