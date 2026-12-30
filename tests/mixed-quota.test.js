const test = require("node:test");
const assert = require("node:assert/strict");
const { imageTools, videoPipeline, videoOps } = require("../projects/utils/video");
const { canProcess, maxFreeDailyOps } = require("../users/utils/quota");

const project = {
  imgs: [
    { _id: "photo", media_type: "image" },
    { _id: "a", media_type: "video" },
    { _id: "b", media_type: "video" },
  ],
  tools: [
    { position: 0, procedure: "brightness", params: { brightness: 0.5 } },
    { position: 1, procedure: "anonymize_faces", params: { mode: "blur" } },
    { position: 2, procedure: "remove_audio", params: { imgId: "a" } },
  ],
};

test("mixed batch counts three effects on A and two on B", () => {
  const names = tools => tools.map(tool => tool.procedure);
  assert.deepEqual(names(imageTools(project)), ["brightness"]);
  assert.deepEqual(names(videoPipeline(project, "a")), ["brightness", "anonymize_faces", "remove_audio"]);
  assert.deepEqual(names(videoPipeline(project, "b")), ["brightness", "anonymize_faces"]);
  assert.equal(videoOps(project), 5);
});

test("free accepts exactly the remaining quota and refuses one operation over", () => {
  const count = videoOps(project);
  assert.equal(canProcess("free", 0, count), maxFreeDailyOps >= count);
  assert.equal(canProcess("free", 1, count), maxFreeDailyOps >= count + 1);
  assert.equal(canProcess("free", 0, maxFreeDailyOps), true);
  assert.equal(canProcess("free", 0, maxFreeDailyOps + 1), false);
});

test("premium can exceed the free limit and anonymous cannot reserve video operations", () => {
  assert.equal(canProcess("premium", maxFreeDailyOps, videoOps(project)), true);
  assert.equal(canProcess("anonymous", 0, videoOps(project)), false);
});

test("video-only pipeline skips images and charges only the selected audio removal", () => {
  const batch = { ...project, tools: project.tools.slice(1) };
  assert.deepEqual(imageTools(batch), []);
  assert.equal(videoOps(batch), 3);
  assert.equal(videoOps({ ...batch, imgs: [project.imgs[0]] }), 0);
});

test("zero operations require no quota and invalid counts cannot reduce usage", () => {
  for (const profile of ["anonymous", "free", "premium"]) {
    assert.equal(canProcess(profile, 0, 0), true);
    for (const invalid of [-1, 0.5, NaN, Infinity]) {
      assert.equal(canProcess(profile, 0, invalid), false);
    }
  }
});
