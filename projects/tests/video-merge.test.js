const test = require("node:test");
const assert = require("node:assert/strict");
const { MERGE_LIMITS, validateMergeSelection } = require("../utils/videoMerge");

const videos = [
  { _id: "a", media_type: "video", og_img_key: "src/a.mp4", video: { duration: 120 } },
  { _id: "b", media_type: "video", og_img_key: "src/b.mp4", video: { duration: 180 } },
];

test("merge requires at least two videos", () => {
  assert.throws(
    () => validateMergeSelection({ videoIds: ["a"], projectVideos: videos, profile: "free" }),
    /VIDEO_MERGE_TOO_FEW_VIDEOS/,
  );
});

test("merge keeps the requested source order", () => {
  const result = validateMergeSelection({
    videoIds: ["b", "a"],
    projectVideos: videos,
    profile: "free",
  });
  assert.deepEqual(result.videos.map((video) => String(video._id)), ["b", "a"]);
  assert.equal(result.totalDurationS, 300);
});

test("merge rejects duplicate source ids", () => {
  assert.throws(
    () => validateMergeSelection({
      videoIds: ["a", "a"],
      projectVideos: videos,
      profile: "free",
    }),
    /VIDEO_MERGE_DUPLICATE_VIDEO/,
  );
});

test("free profile allows five videos and five minutes", () => {
  assert.equal(MERGE_LIMITS.free.maxVideos, 5);
  assert.equal(MERGE_LIMITS.free.maxDurationS, 300);
});

test("merge rejects duration and video count limits", () => {
  assert.throws(
    () => validateMergeSelection({
      videoIds: ["a", "b"],
      projectVideos: [
        { ...videos[0], video: { duration: 150 } },
        { ...videos[1], video: { duration: 151 } },
      ],
      profile: "free",
    }),
    /VIDEO_MERGE_DURATION_EXCEEDED/,
  );
  const many = Array.from({ length: 16 }, (_, index) => ({
    _id: String(index),
    media_type: "video",
    og_img_key: `src/${index}.mp4`,
    video: { duration: 1 },
  }));
  assert.throws(
    () => validateMergeSelection({
      videoIds: many.map((video) => String(video._id)),
      projectVideos: many,
      profile: "premium",
    }),
    /VIDEO_MERGE_TOO_MANY_VIDEOS/,
  );
});

test("merge rejects unauthorized, foreign and invalid sources", () => {
  assert.throws(
    () => validateMergeSelection({ videoIds: ["a", "b"], projectVideos: videos, profile: "anonymous" }),
    /VIDEO_MERGE_UNAUTHORIZED/,
  );
  assert.throws(
    () => validateMergeSelection({ videoIds: ["a", "missing"], projectVideos: videos, profile: "free" }),
    /VIDEO_MERGE_NOT_FOUND/,
  );
  assert.throws(
    () => validateMergeSelection({
      videoIds: ["a", "b"],
      projectVideos: [{ ...videos[0], og_img_key: "" }, videos[1]],
      profile: "free",
    }),
    /VIDEO_MERGE_INVALID_VIDEO/,
  );
});
