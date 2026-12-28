const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { videoResultStorage } = require("../utils/videoResultStorage");

async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "video-recovery-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const result = {
    user_id: "a".repeat(24), project_id: "b".repeat(24), img_id: "c".repeat(24),
    img_key: randomUUID() + ".mp4", type: "video", file_name: "merged.mp4", token: 0,
  };
  const error = new Error("Result write failed");
  const removed = [];
  const deps = {
    dir,
    create: async () => { throw error; },
    find: async () => null,
    remove: async (...args) => { removed.push(args); },
    warn: () => {},
  };
  return { deps, result, error, removed };
}

test("successful video writes need no cleanup", async (t) => {
  const { deps, result, removed } = await fixture(t);
  deps.create = async (item) => item;
  deps.find = () => assert.fail("unexpected lookup");
  assert.equal(await videoResultStorage(deps).save(result), result);
  assert.deepEqual(removed, []);
});

test("a failed write removes only this upload, not an earlier result with the same name", async (t) => {
  const { deps, result, error, removed } = await fixture(t);
  deps.find = async (user, project, key) => {
    assert.deepEqual([user, project, key], [result.user_id, result.project_id, result.img_key]);
    return null;
  };
  await assert.rejects(videoResultStorage(deps).save(result), e => e === error);
  assert.deepEqual(removed, [[result.user_id, result.project_id, "out", result.img_key]]);
});

test("lost MongoDB acknowledgement preserves an existing video", async (t) => {
  const { deps, result, removed } = await fixture(t);
  deps.find = async () => result;
  assert.equal(await videoResultStorage(deps).save(result), result);
  assert.deepEqual(removed, []);
});

test("database outage defers cleanup and rechecks ownership after restart", async (t) => {
  const { deps, result, error, removed } = await fixture(t);
  deps.find = async () => { throw new Error("offline"); };
  await assert.rejects(videoResultStorage(deps).save(result), e => e === error);
  assert.equal((await fs.readdir(deps.dir)).length, 1);
  deps.find = async () => result;
  await videoResultStorage(deps).retry();
  assert.deepEqual(removed, []);
  assert.deepEqual(await fs.readdir(deps.dir), []);
});

test("storage outage retains retry until successful deletion", async (t) => {
  const { deps, result, error, removed } = await fixture(t);
  const offline = videoResultStorage({ ...deps, remove: async () => { throw new Error("offline"); } });
  await assert.rejects(offline.save(result), e => e === error);
  await offline.retry();
  assert.equal((await fs.readdir(deps.dir)).length, 1);
  const online = videoResultStorage(deps);
  await online.retry();
  await online.retry();
  assert.deepEqual(removed, [[result.user_id, result.project_id, "out", result.img_key]]);
  assert.deepEqual(await fs.readdir(deps.dir), []);
});

test("invalid recovery entries never cause a storage request", async (t) => {
  const { deps, removed } = await fixture(t);
  await fs.writeFile(path.join(deps.dir, "invalid"), "");
  await videoResultStorage(deps).retry();
  assert.deepEqual(removed, []);
});

test("merge and replacement replies clean up only confirmed uploads on failure", async (t) => {
  const { deps: { dir }, result } = await fixture(t);
  t.mock.method(console, "error", () => {});
  const messages = require("../utils/project_msg");
  const jobs = require("../controllers/process");
  const results = require("../controllers/result");
  const storage = require("../utils/imageStorage");
  let reply, job, uploadKey;
  t.mock.method(messages, "read_msg", fn => { reply = fn; });
  const errors = t.mock.method(messages, "send_msg_client_error", () => {});
  const success = t.mock.method(messages, "send_msg_client", () => {});
  t.mock.method(messages, "send_msg_project_op", () => {});
  t.mock.method(jobs, "getOneByMsgId", async () => job);
  t.mock.method(jobs, "claimMergeReply", async () => job);
  const finished = t.mock.method(jobs, "delete", async () => {});
  t.mock.method(require("../controllers/project"), "getOne", async () => ({ imgs: [] }));
  t.mock.method(storage, "post_image", async (user, project, stage, form) => {
    await new Promise((resolve, reject) => {
      form.on("error", reject);
      form.on("end", resolve);
      form.resume();
    });
    if (!uploadKey) throw new Error("upload failed");
    return { data: { data: { imageKey: uploadKey } } };
  });
  const remove = t.mock.method(storage, "delete_image", async () => {});
  const create = t.mock.method(results, "create", async () => { throw new Error("write failed"); });
  t.mock.method(results, "getByStorageKey", async () => null);
  require("../routes/projects").process_msg();

  for (const kind of ["video_merge", "video_audio_replace"]) {
    const key = randomUUID() + ".mp4";
    for (const location of [null, `${result.project_id}/src/${key}`, `${result.project_id}/out/${key}`]) {
      uploadKey = location;
      const folder = await fs.mkdtemp(path.join(dir, "operation-"));
      const output = path.join(folder, "video.mp4");
      await fs.writeFile(output, "video");
      job = { ...result, cur_pos: 0, _id: randomUUID(), msg_id: randomUUID(), new_img_uri: output,
        cache_key: kind, runner_id: result.user_id };
      const count = remove.mock.callCount();
      await reply({ content: Buffer.from(JSON.stringify({
        correlationId: job.msg_id, status: "success", output: { type: "video", imageURI: output },
      })) });
      assert.equal(errors.mock.calls.at(-1).arguments[5], job.msg_id);
      assert.equal(finished.mock.calls.at(-1).arguments[2], job._id);
      await assert.rejects(fs.access(folder), { code: "ENOENT" });
      if (location?.includes("/out/")) {
        assert.equal(remove.mock.callCount(), count + 1);
        assert.deepEqual(remove.mock.calls.at(-1).arguments.slice(0, 4),
          [result.user_id, result.project_id, "out", key]);
      } else {
        assert.equal(remove.mock.callCount(), count);
      }
    }
  }
  assert.equal(create.mock.callCount(), 2);
  assert.equal(success.mock.callCount(), 0);
});
