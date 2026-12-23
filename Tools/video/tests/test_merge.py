import json
import shutil
import subprocess

import merge
import pytest


def test_merge_requires_two_sources(tmp_path):
    try:
        merge.merge_sources([str(tmp_path / "one.mp4")], str(tmp_path / "out.mp4"))
        assert False, "merge should reject one source"
    except merge.InvalidMerge:
        pass


def test_merge_rejects_duplicate_source(tmp_path):
    source = tmp_path / "source.mp4"
    source.write_bytes(b"not decoded here")
    try:
        merge.merge_sources([str(source), str(source)], str(tmp_path / "out.mp4"))
        assert False, "merge should reject duplicate sources"
    except merge.InvalidMerge:
        pass


@pytest.mark.skipif(
    not shutil.which("ffmpeg") or not shutil.which("ffprobe"),
    reason="ffmpeg and ffprobe are required for integration coverage",
)
def test_merge_normalizes_sources_preserves_audio_and_order(tmp_path):
    first = tmp_path / "first.mp4"
    second = tmp_path / "second.mp4"
    output = tmp_path / "merged.mp4"

    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-f", "lavfi", "-i", "color=c=red:s=320x240:r=10:d=1",
            "-f", "lavfi", "-i", "sine=frequency=440:duration=1",
            "-shortest", "-c:v", "libx264", "-pix_fmt", "yuv420p",
            "-c:a", "aac", str(first),
        ],
        check=True,
    )
    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-f", "lavfi", "-i", "color=c=blue:s=160x120:r=15:d=1",
            "-c:v", "libx264", "-pix_fmt", "yuv420p", str(second),
        ],
        check=True,
    )

    result = merge.merge_sources([str(first), str(second)], str(output))
    assert 1.9 <= result["duration"] <= 2.2
    assert (result["width"], result["height"]) == (320, 240)
    assert result["fps"] == 15
    assert result["output_type"] == "video"

    streams = json.loads(subprocess.run(
        [
            "ffprobe", "-v", "error", "-print_format", "json",
            "-show_streams", str(output),
        ],
        check=True,
        capture_output=True,
        text=True,
    ).stdout)["streams"]
    assert any(stream["codec_type"] == "audio" for stream in streams)

    def frame_color(at_seconds):
        frame = subprocess.run(
            [
                "ffmpeg", "-v", "error", "-ss", str(at_seconds), "-i", str(output),
                "-frames:v", "1", "-vf", "scale=1:1", "-f", "rawvideo",
                "-pix_fmt", "rgb24", "pipe:1",
            ],
            check=True,
            capture_output=True,
        ).stdout
        return tuple(frame[:3])

    red = frame_color(0.5)
    blue = frame_color(1.5)
    assert red[0] > red[2]
    assert blue[2] > blue[0]
