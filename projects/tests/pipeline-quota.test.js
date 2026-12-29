const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");
const { Readable } = require("node:stream");
const path = require("node:path");
const fs = require("node:fs/promises");
const express = require("express");
const axios = require("axios");
const Project = require("../controllers/project");
const Process = require("../controllers/process");
const Result = require("../controllers/result");

test("pipeline quota follows the reservation and project version", { timeout: 15000 }, async (t) => {
  const owner = randomUUID();
  const projectId = randomUUID();
  const runner = randomUUID();
  const root = path.resolve(__dirname, "../images/users", owner);
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  let project = {
    version: 0, activeToken: 0, committedToken: 0,
    imgs: ["a", "b"].map((_id) => ({
      _id, media_type: "video",
      og_uri: path.join(root, "projects", projectId, "src", _id),
    })),
    tools: [
      { position: 0, procedure: "anonymize_faces", params: { mode: "blur" } },
      { position: 1, procedure: "remove_audio", params: { imgId: "a" } },
    ],
  };
  t.mock.method(Project, "getOne", async () => structuredClone(project));
  t.mock.method(Project, "updateIfVersion", async (_, id, next, version) => {
    if (version !== project.version) return null;
    project = structuredClone({ ...next, version: version + 1 });
    return structuredClone(project);
  });
  t.mock.method(Process, "getProject", async () => []);
  const create = t.mock.method(Process, "create", async (job) => job);
  t.mock.method(Result, "getAllByToken", async () => []);
  t.mock.method(Result, "deleteByToken", async () => {});
  t.mock.method(require("../utils/presence"), "ensureEditorSlot", async () => ({ ok: true }));
  t.mock.method(require("../utils/imageStorage"), "get_image_internal_url",
    async () => ({ data: { url: "source" } }));
  const send = t.mock.method(require("../utils/project_msg"), "send_msg_tool", () => {});
  let failDownload = false;
  const reserve = t.mock.method(axios, "get", async (url) => {
    if (url === "source" && failDownload) {
      return { data: new Readable({ read() { this.destroy(new Error("download interrupted")); } }) };
    }
    if (url === "source") return { data: Readable.from(["video"]) };
    assert.ok(url.endsWith(`/${runner}/process/3`));
    return { data: true };
  });
  const refunds = [];
  t.mock.method(axios, "post", async (url) => refunds.push(url));
  const app = express();
  app.use(require("../routes/projects").router);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}/${owner}/${projectId}/process`;
  async function request(method, version = project.version) {
    const response = await fetch(url, { method, headers: {
      "X-Caller-Id": method === "POST" ? runner : owner,
      "X-Project-Version": String(version),
    } });
    await response.text();
    return response.status;
  }

  await t.test("daily limit rejects the batch without publishing or refunding", async () => {
    reserve.mock.mockImplementationOnce(async () => { throw { response: { status: 701 } }; });
    assert.equal(await request("POST"), 403);
    assert.equal(send.mock.callCount(), 0);
    assert.deepEqual(refunds, []);
  });

  const refund = `https://users:10001/${runner}/process/refund/3`;
  await t.test("a version conflict after reservation refunds the full batch", async () => {
    assert.equal(await request("POST", 99), 409);
    assert.equal(send.mock.callCount(), 0);
    assert.deepEqual(refunds.splice(0), [refund]);
  });

  await t.test("an interrupted source stream releases quota before registration", async () => {
    failDownload = true;
    try {
      assert.equal(await request("POST"), 400);
      assert.equal(create.mock.callCount(), 0);
      assert.deepEqual(refunds.splice(0), [refund]);
    } finally {
      failDownload = false;
    }
  });

  await t.test("registration failure releases quota before any dispatch", async () => {
    create.mock.mockImplementationOnce(async () => { throw new Error("registration failed"); });
    assert.equal(await request("POST"), 603);
    assert.equal(send.mock.callCount(), 0);
    assert.deepEqual(refunds.splice(0), [refund]);
    assert.equal(await request("DELETE"), 204);
    assert.deepEqual(refunds, []);
  });

  await t.test("only a successful cancellation refunds the original runner once", async () => {
    assert.equal(await request("POST"), 201);
    assert.equal(send.mock.callCount(), 2);
    assert.equal(await request("DELETE", project.version - 1), 409);
    assert.deepEqual(refunds, []);
    assert.equal(await request("DELETE"), 204);
    assert.deepEqual(refunds.splice(0), [refund]);
    assert.equal(await request("DELETE"), 204);
    assert.deepEqual(refunds, []);
  });

  await t.test("a completed video batch cannot be refunded by a late cancel", async () => {
    assert.equal(await request("POST"), 201);
    project.committedToken = project.activeToken;
    assert.equal(await request("DELETE"), 204);
    assert.deepEqual(refunds, []);
  });
});
