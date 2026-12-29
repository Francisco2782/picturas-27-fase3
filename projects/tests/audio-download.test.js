const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");
const fs = require("node:fs/promises");
const path = require("node:path");
const http = require("node:http");
const express = require("express");
const jwt = require("jsonwebtoken");
const AudioExtraction = require("../controllers/audioExtraction");

async function listen(t, router) {
  const app = express();
  app.use(router);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return `http://127.0.0.1:${server.address().port}`;
}

test("aborting a proxied audio download allows a full retry before cleanup", {
  // The standalone projects container does not include the gateway source.
  skip: !require("node:fs").existsSync(path.resolve(__dirname, "../../apiGateway/routes/projects.js")),
  timeout: 15000,
}, async (t) => {
  const owner = randomUUID();
  const project = randomUUID();
  const operation = randomUUID();
  const row = {
    _id: operation, user_id: owner, project_id: project,
    file_name: "test.m4a", expires_at: new Date(Date.now() + 60000),
    file_path: `users/${owner}/projects/${project}/audio-extract-${randomUUID()}/extracted.m4a`,
  };
  const root = path.resolve(__dirname, "../images");
  const file = path.join(root, row.file_path);
  const size = 32 * 1024 * 1024;
  await fs.mkdir(path.dirname(file), { recursive: true });
  t.after(() => fs.rm(path.join(root, "users", owner), { recursive: true, force: true }));
  await fs.writeFile(file, "audio");
  await fs.truncate(file, size);

  let available = true;
  t.mock.method(AudioExtraction, "getOne", async (user, id, op, caller) =>
    available && user === owner && id === project && op === operation && caller === owner ? row : null);
  const deleted = Promise.withResolvers();
  t.mock.method(AudioExtraction, "deleteById", async (id) => {
    available = false;
    deleted.resolve(id);
  });
  t.mock.method(require("../controllers/process"), "getOneByMsgId", async () => null);

  const upstream = express();
  const closed = Promise.withResolvers();
  upstream.use((req, res, next) => {
    res.once("close", () => closed.resolve(res.writableFinished));
    next();
  });
  upstream.use(require("../routes/projects").router);
  const projects = await listen(t, upstream);
  const gatewayRequire = require("node:module").createRequire(require.resolve("../../apiGateway/routes/projects"));
  const axios = gatewayRequire("axios");
  const get = axios.get.bind(axios);
  t.mock.method(axios, "get", (url, options) =>
    get(projects + new URL(url).pathname, { ...options, proxy: false }));
  const gateway = await listen(t, require("../../apiGateway/routes/projects"));
  const url = `${gateway}/${owner}/${project}/video/audio/extract/${operation}`;
  const previous = process.env.JWT_SECRET_KEY;
  process.env.JWT_SECRET_KEY = randomUUID();
  t.after(() => {
    if (previous === undefined) delete process.env.JWT_SECRET_KEY;
    else process.env.JWT_SECRET_KEY = previous;
  });
  const token = jwt.sign({ id: owner }, process.env.JWT_SECRET_KEY, { expiresIn: 60 });
  const headers = { Authorization: "Bearer " + token };
  assert.equal((await fetch(url)).status, 401);

  const request = http.get(url, { headers });
  const [response] = await once(request, "response");
  assert.equal(response.statusCode, 200);
  assert.equal(response.headers["x-accel-buffering"], "no");
  await once(response, "data");
  response.destroy();
  assert.equal(await closed.promise, false);
  await fs.access(file);
  assert.equal(available, true);

  const retry = await fetch(url, { headers });
  assert.equal(retry.status, 200);
  assert.equal(retry.headers.get("cache-control"), "no-store");
  let bytes = 0;
  for await (const chunk of retry.body) bytes += chunk.length;
  assert.equal(bytes, size);
  assert.equal(await deleted.promise, operation);
  await assert.rejects(fs.access(file), { code: "ENOENT" });
  assert.equal((await fetch(url, { headers })).status, 404);
});
