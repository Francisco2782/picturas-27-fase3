import json
import os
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
    assert result["duration"] == pytest.approx(2, abs=0.01)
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


def test_merge_probe_uses_display_dimensions(monkeypatch, tmp_path):
    stream = {"codec_type": "video", "width": 640, "height": 360,
              "duration": "8", "side_data_list": [{"rotation": -90}]}
    data = {"streams": [stream], "format": {"size": "123"}}
    monkeypatch.setattr(subprocess, "run", lambda *a, **kw: subprocess.CompletedProcess(
        [], 0, stdout=json.dumps(data)))
    info = merge.probe(str(tmp_path / "phone.mov"))
    assert (info["width"], info["height"]) == (360, 640)


@pytest.mark.parametrize("failure", ["encode", "unreadable", "missing_audio", "lost_track", "duration", "cancel_at_publish", None])
def test_merge_only_publishes_valid_output(monkeypatch, tmp_path, failure):
    sources = [tmp_path / "a.mp4", tmp_path / "b.mp4"]
    for path in sources:
        path.write_bytes(b"input")
    target = tmp_path / "merged.mp4"
    target.write_bytes(b"previous")
    temp = tmp_path / "merged.mp4.part.mp4"
    progress = []

    def inspect(path):
        info = dict(width=320, height=240, fps=25, has_audio=True, audio_track_count=1, duration=2)
        if path in map(str, sources):
            if failure == "lost_track":
                info["audio_track_count"] = 2
            return info
        assert path == str(temp)
        assert target.read_bytes() == b"previous"
        assert 100 not in progress
        if failure == "cancel_at_publish":
            (tmp_path / "merged.mp4.cancel").touch()
        if failure == "unreadable":
            raise merge.InvalidMerge("Unreadable output")
        return dict(info, duration=1 if failure == "duration" else 4,
                    has_audio=failure != "missing_audio",
                    audio_track_count=0 if failure == "missing_audio" else 1)

    class Encoder:
        def __init__(self, command, **kwargs):
            temp.write_bytes(b"encoded")
            self.stdout = ["out_time_us=4000000"]
            self.returncode = 1 if failure == "encode" else 0

        def communicate(self):
            return "", "encoding failed"

        def poll(self):
            return self.returncode

    monkeypatch.setattr(merge, "probe", inspect)
    monkeypatch.setattr(subprocess, "Popen", Encoder)
    args = ([str(path) for path in sources], str(target), progress.append)
    if failure:
        with pytest.raises(merge.InvalidMerge):
            merge.merge_sources(*args)
        assert target.read_bytes() == b"previous"
        assert 100 not in progress
    else:
        merge.merge_sources(*args)
        assert target.read_bytes() == b"encoded"
        assert progress[-1] == 100
    assert not temp.exists()
    assert all(path.read_bytes() == b"input" for path in sources)


@pytest.mark.skipif(
    not shutil.which("ffmpeg") or not shutil.which("ffprobe"),
    reason="ffmpeg and ffprobe are required for integration coverage",
)
def test_merge_portrait_phone_and_upright_video(tmp_path, sample_video):
    from .conftest import make_video

    phone = str(tmp_path / "phone.mov")
    upright = make_video(str(tmp_path / "upright.mp4"), size="240x320", seconds=1)
    output = str(tmp_path / "portrait.mp4")
    cmd = ["ffmpeg", "-v", "error"]
    if b"-display_rotation" in subprocess.check_output(["ffmpeg", "-hide_banner", "-h", "full"]):
        cmd += ["-display_rotation:v:0", "-90", "-i", sample_video]
    else:
        cmd += ["-i", sample_video, "-metadata:s:v:0", "rotate=-90"]
    subprocess.run([*cmd, "-c", "copy", phone], check=True)

    for _ in range(2):
        result = merge.merge_sources([phone, upright], output)
        assert (result["width"], result["height"]) == (240, 320)
        assert result["fps"] == 25
        assert result["duration"] == pytest.approx(5, abs=0.01)
        assert merge.probe(output)["has_audio"]


def test_cancel_before_merge_never_starts_ffmpeg(tmp_path, monkeypatch):
    (tmp_path / "out.mp4.cancel").touch()
    monkeypatch.setattr(merge, "probe", lambda _: pytest.fail("job already cancelled"))
    with pytest.raises(merge.MergeCancelled):
        merge.merge_sources(["a", "b"], str(tmp_path / "out.mp4"))


def test_cancel_silent_encoder_and_preserve_sources(tmp_path, monkeypatch):
    import sys

    popen = subprocess.Popen
    sources = [tmp_path / "first", tmp_path / "second"]
    for source in sources:
        source.write_bytes(b"input")
    output = tmp_path / "out.mp4"
    output.write_bytes(b"old")
    temp = tmp_path / "out.mp4.part.mp4"
    children = []

    def start(command, **kwargs):
        temp.write_bytes(b"partial")
        child = popen([sys.executable, "-c", "import time; time.sleep(5)"], **kwargs)
        children.append(child)
        (tmp_path / "out.mp4.cancel").touch()
        return child

    monkeypatch.setattr(subprocess, "Popen", start)
    monkeypatch.setattr(merge, "probe", lambda _: dict(
        width=320, height=240, fps=25, has_audio=True, audio_track_count=1, duration=2))
    progress = []
    with pytest.raises(merge.MergeCancelled):
        merge.merge_sources([str(path) for path in sources], str(output), progress.append)
    assert children[0].returncode < 0
    assert not temp.exists()
    assert output.read_bytes() == b"old"
    assert all(path.read_bytes() == b"input" for path in sources)
    assert 100 not in progress


@pytest.mark.skipif(
    not shutil.which("ffmpeg") or not shutil.which("ffprobe"),
    reason="ffmpeg and ffprobe are required for integration coverage",
)
def test_cancel_running_ffmpeg(sample_video, silent_video, tmp_path, monkeypatch):
    from pathlib import Path

    output = tmp_path / "out.mp4"
    marker = tmp_path / "out.mp4.cancel"
    processes = []
    popen = subprocess.Popen

    def track_encoder(command, **kwargs):
        if command[0] == "ffmpeg":
            # Pace the input so the encoder cannot finish before cancellation.
            command.insert(command.index("-i"), "-re")
            process = popen(command, **kwargs)
            processes.append(process)
            return process
        return popen(command, **kwargs)

    def cancel_after_progress(percent):
        assert percent < 100
        assert processes[0].poll() is None
        marker.touch()

    monkeypatch.setattr(subprocess, "Popen", track_encoder)
    with pytest.raises(merge.MergeCancelled):
        merge.merge_sources([sample_video, silent_video], str(output), cancel_after_progress)
    assert marker.exists() and processes[0].poll() is not None
    assert not output.exists()
    assert not (tmp_path / "out.mp4.part.mp4").exists()
    assert Path(sample_video).exists() and Path(silent_video).exists()


@pytest.mark.skipif(
    not shutil.which("ffmpeg") or not shutil.which("ffprobe"),
    reason="ffmpeg and ffprobe are required for integration coverage",
)
def test_merge_rejects_corrupt_packet(tmp_path, sample_video, silent_video):
    from pathlib import Path

    source = Path(sample_video)
    target = tmp_path / "merged.mp4"
    inputs = [silent_video, sample_video]
    merge.merge_sources(inputs, str(target))
    previous = target.read_bytes()
    packets = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "v:0",
        "-show_entries", "packet=pos", "-of", "json", str(source),
    ]))["packets"]
    # Break the last H.264 NAL length while keeping the MP4 index readable.
    with source.open("r+b") as video:
        video.seek(int(packets[-1]["pos"]))
        video.write(b"\xff" * 4)
    assert merge.probe(str(source))["duration"] == 4
    before = source.read_bytes()
    progress = []
    with pytest.raises(merge.InvalidMerge, match="FFmpeg merge failed"):
        merge.merge_sources(inputs, str(target), progress.append)
    assert source.read_bytes() == before
    assert target.read_bytes() == previous
    assert not (tmp_path / "merged.mp4.part.mp4").exists()
    assert 100 not in progress


@pytest.mark.skipif(
    not shutil.which("ffmpeg") or not shutil.which("ffprobe"),
    reason="ffmpeg and ffprobe are required for integration coverage",
)
def test_merge_keeps_tracks_by_position_and_fills_gaps(tmp_path):
    from array import array

    inputs = []
    for index, tones in enumerate([(440,), (550, 880), (), (660, 990)]):
        source = str(tmp_path / f"clip-{index}.mp4")
        cmd = ["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "color=s=64x64:d=1"]
        for tone in tones:
            cmd.extend(["-f", "lavfi", "-i", f"sine=frequency={tone}:duration=1"])
        for stream in range(len(tones) + 1):
            cmd.extend(["-map", str(stream)])
        subprocess.run([*cmd, "-c:v", "libx264", "-c:a", "aac", source], check=True)
        inputs.append(source)

    output = str(tmp_path / "merged.mp4")
    merge.merge_sources(inputs, output)
    tracks = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "a", "-show_streams",
        "-of", "json", output,
    ]))["streams"]
    assert len(tracks) == 2
    for index, expected in enumerate([(440, 550, 0, 660), (0, 880, 0, 990)]):
        assert tracks[index]["codec_name"] == "aac"
        assert float(tracks[index]["duration"]) == pytest.approx(4, abs=0.05)
        samples = array("h", subprocess.check_output([
            "ffmpeg", "-v", "error", "-i", output, "-map", f"0:a:{index}",
            "-ac", "1", "-ar", "8000", "-f", "s16le", "pipe:1",
        ]))
        for second, frequency in enumerate(expected):
            # Count positive zero crossings over the middle half-second.
            window = samples[second * 8000 + 2000:second * 8000 + 6000]
            assert len(window) == 4000
            if frequency:
                cycles = sum(a <= 0 < b for a, b in zip(window, window[1:]))
                assert cycles * 2 == pytest.approx(frequency, abs=4)
            else:
                assert max(map(abs, window)) < 10


@pytest.mark.skipif(
    not shutil.which("ffmpeg") or not shutil.which("ffprobe"),
    reason="ffmpeg and ffprobe are required for integration coverage",
)
def test_merge_silent_sources_keep_one_silent_track(tmp_path, silent_video):
    second = shutil.copyfile(silent_video, str(tmp_path / "second.mov"))
    output = str(tmp_path / "merged.mp4")
    merge.merge_sources([silent_video, second], output)
    assert merge.probe(output)["audio_track_count"] == 1
    pcm = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", output, "-map", "0:a:0",
        "-ac", "1", "-ar", "8000", "-f", "s16le", "pipe:1",
    ])
    assert len(pcm) >= 4 * 8000 * 2
    assert not any(pcm)


@pytest.mark.parametrize("collision", ["destination", "temporary", "symlink", "hardlink"])
def test_merge_protects_sources_before_probe(tmp_path, monkeypatch, collision):
    first = tmp_path / "first.mp4"
    second = tmp_path / "second.mp4"
    output = tmp_path / "out.mp4"
    partial = tmp_path / "out.mp4.part.mp4"
    if collision == "destination":
        output = first
    elif collision == "temporary":
        first = partial
    first.write_bytes(b"first")
    second.write_bytes(b"second")
    if collision == "symlink":
        partial.symlink_to(first)
    elif collision == "hardlink":
        os.link(first, partial)

    monkeypatch.setattr(merge, "probe", lambda _: pytest.fail("Unsafe paths reached probe"))
    with pytest.raises(merge.InvalidMerge, match="cannot replace a source"):
        merge.merge_sources([str(first), str(second)], str(output))
    assert first.read_bytes() == b"first"
    assert second.read_bytes() == b"second"
    if collision in ("symlink", "hardlink"):
        assert partial.samefile(first)


@pytest.mark.parametrize("formats, expected", [
    ([("aac", "mp4a"), (None, "apac")], [0]),
    ([(None, "apac"), ("aac", "mp4a"), ("aac", "mp4a")], [1, 2]),
    ([("aac", "mp4a"), ("apac", "apac")], [0, 1]),
    ([(None, "apac")], None),
])
def test_merge_apple_spatial_audio(monkeypatch, formats, expected):
    monkeypatch.setattr(merge, "probe_video", lambda *args, **kwargs: dict(
        width=1080, height=1920, audio_formats=formats, audio_track_count=len(formats)))
    if expected is None:
        with pytest.raises(merge.InvalidMerge, match="Unsupported APAC"):
            merge.probe("phone.mov")
        return
    info = merge.probe("phone.mov")
    assert info["audio_track_count"] == len(expected)
    assert list(info.get("audio_indices", range(len(formats)))) == expected
