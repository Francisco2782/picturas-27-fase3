const test = require("node:test");
const assert = require("node:assert/strict");
const {
  validateAudioReplacementFile,
  parseAudioRange,
} = require("../utils/videoAudio");

const validFile = {
  originalname: "replacement.m4a",
  path: "/tmp/replacement.m4a",
  size: 1024,
};

test("audio replacement accepts supported audio and video extensions", () => {
  for (const originalname of [
    "voice.mp3",
    "voice.m4a",
    "voice.aac",
    "clip.mp4",
    "clip.mov",
    "clip.webm",
  ]) {
    assert.equal(
      validateAudioReplacementFile({ ...validFile, originalname }, 2048),
      originalname.slice(originalname.lastIndexOf(".")),
    );
  }
});

test("audio replacement rejects empty, unsupported and oversized files", () => {
  assert.throws(() => validateAudioReplacementFile(null, 2048), /non-empty/);
  assert.throws(
    () => validateAudioReplacementFile({ ...validFile, originalname: "voice.wav" }, 2048),
    /Use MP3/,
  );
  assert.throws(
    () => validateAudioReplacementFile({ ...validFile, size: 2049 }, 2048),
    /profile size limit/,
  );
});

test("audio replacement parses optional ranges and rejects invalid intervals", () => {
  assert.deepEqual(parseAudioRange("", "2.5"), {
    audioStartSeconds: undefined,
    audioEndSeconds: 2.5,
  });
  assert.deepEqual(parseAudioRange("1", "3"), {
    audioStartSeconds: 1,
    audioEndSeconds: 3,
  });
  assert.throws(() => parseAudioRange("-1", "3"), /non-negative/);
  assert.throws(() => parseAudioRange("3", "2"), /after audio start/);
});

test("audio end must exceed the implicit or explicit start", () => {
  for (const start of [undefined, null, "", 0, "0"]) {
    assert.throws(() => parseAudioRange(start, "0"), {
      status: 400,
      message: "Audio end must be after audio start",
    });
  }
  assert.throws(() => parseAudioRange("1.5", "1.5"), { status: 400 });
});

test("audio range rejects non-scalar, blank and non-finite fields", () => {
  for (const value of [true, false, [], ["2"], {}, "  ", "Infinity", NaN]) {
    assert.throws(() => parseAudioRange(value, undefined), { status: 400 });
    assert.throws(() => parseAudioRange(undefined, value), { status: 400 });
  }
});

test("audio range preserves optional boundaries and fractional seconds", () => {
  assert.deepEqual(parseAudioRange(undefined, ""), {
    audioStartSeconds: undefined,
    audioEndSeconds: undefined,
  });
  assert.deepEqual(parseAudioRange(0, "0.001"), {
    audioStartSeconds: 0,
    audioEndSeconds: 0.001,
  });
  assert.deepEqual(parseAudioRange("1.25", null), {
    audioStartSeconds: 1.25,
    audioEndSeconds: undefined,
  });
});
