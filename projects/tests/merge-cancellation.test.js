const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { randomUUID } = require("node:crypto");

test("merge cancellation and publication are mutually exclusive", {
  skip: !process.env.MERGE_TEST_MONGODB,
}, async (t) => {
  const mongoose = require("mongoose");
  const express = require("express");
  const Process = require("../controllers/process");
  const messages = require("../utils/project_msg");
  const owner = String(new mongoose.Types.ObjectId());
  const project = String(new mongoose.Types.ObjectId());
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "merge-test-"));
  await mongoose.connect(process.env.MERGE_TEST_MONGODB, { dbName: "picturas_merge_test" });
  t.after(async () => {
    await mongoose.connection.collection("processes").deleteMany({
      project_id: new mongoose.Types.ObjectId(project),
    });
    await mongoose.disconnect();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  let reply, notification;
  t.mock.method(messages, "read_msg", (fn) => { reply = fn; });
  t.mock.method(messages, "send_msg_client_error", (...args) => { notification = args; });
  t.mock.method(require("../utils/presence"), "ensureEditorSlot", async () => ({ ok: true }));
  t.mock.method(require("../controllers/project"), "getOne", async () => ({ imgs: [] }));
  const upload = t.mock.method(require("../utils/imageStorage"), "post_image",
    async () => { throw new Error("Unexpected upload"); });
  const { router, process_msg } = require("../routes/projects");
  process_msg();
  const app = express();
  app.use(router);
  const server = app.listen(0, "127.0.0.1");
  await require("node:events").once(server, "listening");
  t.after(() => server.close());

  async function createJob(kind = "video_merge") {
    const id = randomUUID();
    const work = path.join(dir, id);
    fs.mkdirSync(work);
    return Process.create({
      user_id: owner, project_id: project, runner_id: owner, msg_id: id,
      img_id: new mongoose.Types.ObjectId(), token: 0, cur_pos: 0, cache_key: kind,
      og_img_uri: path.join(work, "input.mp4"), new_img_uri: path.join(work, "merged.mp4"),
    });
  }
  async function cancel(job, runner = owner) {
    const url = `http://127.0.0.1:${server.address().port}/${owner}/${project}/video/merge/${job.msg_id}`;
    const res = await fetch(url, { method: "DELETE", headers: {
      "X-Caller-Id": runner, "X-Project-Version": "0",
    } });
    return res.status;
  }

  const job = await createJob();
  assert.equal(await cancel(job, "someone-else"), 409);
  assert.equal(await cancel(await createJob("video_audio_extract")), 409);
  assert.equal(await cancel(job), 202);
  assert.equal(await cancel(job), 202);
  assert.ok(fs.existsSync(job.new_img_uri + ".cancel"));
  fs.writeFileSync(job.new_img_uri, "late output");
  await reply({ content: Buffer.from(JSON.stringify({
    correlationId: job.msg_id, status: "success",
    output: { type: "video", imageURI: job.new_img_uri },
  })) });
  assert.equal(notification[3], "MERGE_CANCELLED");
  assert.equal(notification[5], job.msg_id);
  assert.equal(upload.mock.callCount(), 0);
  assert.equal(fs.existsSync(path.dirname(job.new_img_uri)), false);
  assert.equal(await Process.getOneByMsgId(job.msg_id), null);
  assert.equal(await cancel(job), 409);

  const finished = await createJob();
  assert.ok(await Process.claimMergeReply(finished._id));
  assert.equal(await cancel(finished), 409);
  assert.equal(await Process.claimMergeReply(finished._id), null);
  assert.equal(fs.existsSync(finished.new_img_uri + ".cancel"), false);
});
