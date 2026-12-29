const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const axios = require("axios");

test("only the first failed audio reply refunds the runner on the reservation day", async (t) => {
  const messages = require("../utils/project_msg");
  const jobs = require("../controllers/process");
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "audio-quota-"));
  t.after(() => fs.rm(root, { force: true, recursive: true }));
  let reply, job;
  const removed = new Set();
  t.mock.method(messages, "read_msg", (callback) => { reply = callback; });
  t.mock.method(messages, "send_msg_client_error", () => {});
  t.mock.method(jobs, "getOneByMsgId", async () => job);
  t.mock.method(jobs, "claimMergeReply", async () => job);
  t.mock.method(jobs, "delete", async (_, __, id) => {
    if (removed.has(id)) return { deletedCount: 0 };
    removed.add(id);
    return { deletedCount: 1 };
  });
  t.mock.method(require("../controllers/project"), "getOne", async () => ({ imgs: [] }));
  const refunds = [];
  t.mock.method(axios, "post", async (url) => refunds.push(url));
  require("../routes/projects").process_msg();
  const today = new Date().toISOString().slice(0, 10);
  for (const [kind, day, count] of [
    ["video_audio_extract", today, 1],
    ["video_audio_replace", today, 1],
    ["video_audio_extract", "2000-01-01", 0],
    ["video_merge", today, 0],
  ]) {
    const id = kind + day;
    job = {
      _id: id, msg_id: id, user_id: "owner", runner_id: "runner", project_id: "project",
      cache_key: kind, quotaDay: day, new_img_uri: path.join(root, id, "output"),
    };
    const error = { code: "INVALID_INPUT", msg: "Invalid input" };
    const msg = { content: Buffer.from(JSON.stringify({ correlationId: id, status: "error", error })) };
    await reply(msg);
    await reply(msg);
    assert.deepEqual(refunds.splice(0), Array(count).fill("https://users:10001/runner/process/refund/1"));
  }
});
