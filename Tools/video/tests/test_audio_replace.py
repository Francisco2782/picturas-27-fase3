import json
import math
import shutil
import subprocess
from types import SimpleNamespace

import pytest

from audio_replace import (
    InvalidAudio,
    probe_audio,
    replace_audio,
    resolve_audio_window,
)
from audio_extract import extract_audio
from video_processor import probe


@pytest.mark.parametrize(
    "start,end,expected",
    [
        (None, None, (0.0, 5.0)),
        (1, None, (1.0, 5.0)),
        (None, 3, (0.0, 3.0)),
        (1, 3, (1.0, 3.0)),
    ],
)
def test_audio_range_defaults(start, end, expected):
    assert resolve_audio_window(start, end, 5.0) == expected


@pytest.mark.parametrize(
    "start,end",
    [
        (None, 0),
        (1.5, 1.5),
        (-1, 2),
        (3, 2),
        (0, 6),
        ("bad", 2),
        (math.inf, 3),
        (True, 3),
    ],
)
def test_audio_range_rejects_invalid_values(start, end):
    with pytest.raises(InvalidAudio):
        resolve_audio_window(start, end, 5.0)


def test_probe_audio_uses_first_audio_stream(monkeypatch):
    document = {
        "streams": [
            {"codec_type": "video"},
            {"codec_type": "audio", "duration": "4.5"},
            {"codec_type": "audio", "duration": "9"},
        ],
        "format": {"duration": "12"},
    }
    monkeypatch.setattr(
        "audio_replace.subprocess.run",
        lambda *args, **kwargs: SimpleNamespace(
            returncode=0,
            stdout=json.dumps(document),
        ),
    )

    assert probe_audio("replacement.mp4") == 4.5


def test_probe_audio_rejects_media_without_audio(monkeypatch):
    monkeypatch.setattr(
        "audio_replace.subprocess.run",
        lambda *args, **kwargs: SimpleNamespace(
            returncode=0,
            stdout=json.dumps({"streams": [{"codec_type": "video"}]}),
        ),
    )

    with pytest.raises(InvalidAudio, match="no audio track"):
        probe_audio("silent.mp4")


def test_extract_audio_rejects_video_without_audio(monkeypatch, tmp_path):
    monkeypatch.setattr(
        "audio_extract.probe",
        lambda *args, **kwargs: {"has_audio": False},
    )
    output = tmp_path / "extracted.m4a"

    with pytest.raises(InvalidAudio, match="no audio track"):
        extract_audio("silent.mp4", str(output))
    assert not output.exists()


@pytest.mark.skipif(
    not shutil.which("ffmpeg") or not shutil.which("ffprobe"),
    reason="ffmpeg and ffprobe are required for integration coverage",
)
def test_replace_audio_pads_silence_and_preserves_video_duration(
    sample_video, tmp_path,
):
    replacement = tmp_path / "replacement.m4a"
    output = tmp_path / "replaced.mp4"
    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-f", "lavfi", "-i", "sine=frequency=880:duration=1",
            "-c:a", "aac", str(replacement),
        ],
        check=True,
    )

    progress = []
    result = replace_audio(
        sample_video,
        str(replacement),
        str(output),
        start=0.1,
        end=0.6,
        progress_cb=progress.append,
    )

    assert result["audio_codec"] == "aac"
    assert result["duration"] == pytest.approx(4, abs=0.15)
    assert result["video_codec"] == "h264"
    assert progress == [10, 100]
    assert probe(str(output))["has_audio"]


@pytest.mark.skipif(
    not shutil.which("ffmpeg") or not shutil.which("ffprobe"),
    reason="ffmpeg and ffprobe are required for integration coverage",
)
def test_replace_audio_rejects_media_without_audio(
    sample_video, silent_video, tmp_path,
):
    output = tmp_path / "must-not-exist.mp4"
    with pytest.raises(InvalidAudio, match="no audio track"):
        replace_audio(sample_video, silent_video, str(output))
    assert not output.exists()


@pytest.mark.skipif(
    not shutil.which("ffmpeg") or not shutil.which("ffprobe"),
    reason="ffmpeg and ffprobe are required for integration coverage",
)
def test_extract_audio_outputs_aac_m4a(sample_video, tmp_path):
    output = tmp_path / "extracted.m4a"
    progress = []

    result = extract_audio(sample_video, str(output), progress_cb=progress.append)
    probe_result = subprocess.run(
        [
            "ffprobe", "-v", "error", "-print_format", "json",
            "-show_streams", str(output),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    streams = json.loads(probe_result.stdout)["streams"]

    assert result["output_type"] == "audio"
    assert result["audio_codec"] == "aac"
    assert any(stream["codec_name"] == "aac" for stream in streams)
    assert output.exists()
    assert progress == [10, 100]
