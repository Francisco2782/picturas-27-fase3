import json
import shutil
import numpy as np
import pytest
from PIL import Image

import face_anonymization
from effects import apply_frame_effects
import video_processor
from face_anonymization import (
    FaceAnonymizer,
    InvalidFaceAnonymization,
    blur_kernel,
    duration_matches,
    expand_box,
    pixel_cells,
    validate_params,
)
from video_processor import validate_tools


@pytest.mark.parametrize("params", [
    {"mode": "emoji"},
    {"mode": []},
    {"strength": 0},
    {"strength": 11},
    {"strength": "strong"},
    {"strength": float("nan")},
    {"padding": -1},
    {"padding": 101},
    {"padding": float("inf")},
    {"padding": True},
    [],
])
def test_invalid_parameters_are_rejected(params):
    with pytest.raises(InvalidFaceAnonymization):
        validate_params(params)


def test_defaults_and_limits():
    assert validate_params(None) == {"mode": "blur", "strength": 5.0, "padding": 20.0}
    assert validate_params({"mode": "pixelate", "strength": 10, "padding": 0}) == {
        "mode": "pixelate", "strength": 10.0, "padding": 0.0,
    }


def test_padding_expands_and_clips_face_box():
    assert expand_box(100, 100, 50, 50, 20, 640, 480) == (90, 90, 160, 160)
    assert expand_box(-10, -10, 50, 50, 20, 640, 480) == (0, 0, 50, 50)
    assert expand_box(700, 500, 50, 50, 0, 640, 480) is None


def test_strength_controls_blur_and_pixelation():
    assert blur_kernel(10, 120, 120) > blur_kernel(1, 120, 120)
    assert blur_kernel(1, 10, 10) == 3
    assert pixel_cells(10) < pixel_cells(1)
    assert pixel_cells(10) >= 4


def test_duration_tolerance_is_one_second():
    assert duration_matches(60, 61)
    assert duration_matches(60, 59)
    assert not duration_matches(60, 61.01)


def test_probe_can_use_video_stream_duration_when_audio_is_longer(monkeypatch):
    probe_data = {
        "streams": [
            {
                "codec_type": "video",
                "duration": "4.0",
                "width": 320,
                "height": 240,
                "avg_frame_rate": "25/1",
                "codec_name": "h264",
            },
            {"codec_type": "audio", "duration": "6.0", "codec_name": "aac"},
        ],
        "format": {"duration": "6.0", "size": "1024", "format_name": "mp4"},
    }

    class Completed:
        returncode = 0
        stdout = json.dumps(probe_data)
        stderr = ""

    monkeypatch.setattr(video_processor.subprocess, "run", lambda *args, **kwargs: Completed())

    assert video_processor.probe("video.mp4")["duration"] == 6.0
    assert video_processor.probe("video.mp4", prefer_video_duration=True)["duration"] == 4.0


def test_video_tool_validation_checks_face_options():
    with pytest.raises(InvalidFaceAnonymization):
        validate_tools([{"procedure": "anonymize_faces", "params": {"padding": 101}}])
    validate_tools([{"procedure": "anonymize_faces", "params": {"mode": "blur"}}])


def test_anonymization_keeps_pipeline_order_and_frame_number():
    calls = []

    class SpyAnonymizer:
        def apply(self, image, frame_number):
            calls.append((image.getpixel((0, 0)), frame_number))
            return image

    result = apply_frame_effects(
        Image.new("RGB", (1, 1), (100, 100, 100)),
        [
            {"procedure": "brightness", "params": {"brightness": 0.5}},
            {"procedure": "anonymize_faces", "params": {}},
            {"procedure": "brightness", "params": {"brightness": 2}},
        ],
        {1: SpyAnonymizer()},
        frame_number=7,
    )

    assert calls == [((50, 50, 50), 7)]
    assert result.getpixel((0, 0)) == (100, 100, 100)


@pytest.mark.parametrize("mode", ["blur", "pixelate"])
def test_detector_runs_every_third_frame_and_boxes_are_reused(monkeypatch, mode):
    detections = []

    class FakeDetector:
        def detect(self, frame):
            detections.append(frame.shape)
            return [(8, 8, 24, 24)]

    monkeypatch.setattr(face_anonymization, "FaceDetector", FakeDetector)
    anonymizer = FaceAnonymizer({"mode": mode, "padding": 0})
    gradient = np.tile(np.arange(64, dtype=np.uint8), (64, 1))
    frame = Image.fromarray(np.stack([gradient] * 3, axis=-1))

    outputs = [anonymizer.apply(frame, index) for index in range(6)]

    assert len(detections) == 2
    assert all(output.size == frame.size for output in outputs)
    assert not np.array_equal(np.asarray(outputs[0]), np.asarray(frame))
    assert not np.array_equal(np.asarray(outputs[1]), np.asarray(frame))


def test_detector_reduces_frame_and_scales_boxes(monkeypatch):
    detected = {}

    class FakeYuNet:
        def setInputSize(self, size):
            detected["size"] = size

        def detect(self, frame):
            detected["shape"] = frame.shape
            return None, np.asarray([[100, 50, 60, 40, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]])

    monkeypatch.setattr(
        face_anonymization.cv2.FaceDetectorYN,
        "create",
        lambda *args: FakeYuNet(),
    )
    detector = face_anonymization.FaceDetector()
    frame = np.zeros((720, 1280, 3), dtype=np.uint8)
    assert detector.detect(frame) == [(200.0, 100.0, 120.0, 80.0)]
    assert detected["size"] == (640, 360)
    assert detected["shape"] == (360, 640, 3)


def test_yunet_model_loads():
    face_anonymization.FaceDetector()


@pytest.mark.parametrize("duration, error", [
    (6.0, "duration differs"),
    (None, "Could not validate"),
    (4.0, None),
])
def test_anonymized_output_published_after_validation(monkeypatch, tmp_path, duration, error):
    import io

    source = str(tmp_path / "source.mp4")
    output = str(tmp_path / "result.mp4")
    source_info = {
        "duration": 4.0,
        "width": 2,
        "height": 2,
        "fps": 25.0,
        "fps_str": "25/1",
        "has_audio": False,
    }
    target = tmp_path / "result.mp4"
    target.write_bytes(b"previous")
    progress = []

    def probe(path, **kwargs):
        if path == source:
            return source_info
        assert path == output + ".part.mp4"
        assert target.read_bytes() == b"previous"
        assert 100 not in progress
        if duration is None:
            raise video_processor.InvalidVideo("Unreadable output")
        return {**source_info, "duration": duration}

    class FakeDecoder:
        stdout = io.BytesIO(bytes(2 * 2 * 3))

        def poll(self):
            return 0

        def wait(self):
            return 0

    class FakeEncoder:
        def __init__(self):
            self.stdin = io.BytesIO()

        def poll(self):
            return 0

        def wait(self):
            return 0

    monkeypatch.setattr(
        video_processor,
        "probe",
        probe,
    )
    monkeypatch.setattr(video_processor.subprocess, "Popen", lambda *args, **kwargs: FakeDecoder())

    class FakeFaceAnonymizer:
        def __init__(self, params):
            pass

        def apply(self, image, frame_number):
            return image

    monkeypatch.setattr(video_processor, "FaceAnonymizer", FakeFaceAnonymizer)

    def start_encoder(_, out_path, *__args, **__kwargs):
        with open(out_path, "wb") as encoded:
            encoded.write(b"encoded video")
        return FakeEncoder()

    monkeypatch.setattr(video_processor, "_start_encoder", start_encoder)

    tools = [{"procedure": "anonymize_faces", "params": {}}]
    if error:
        with pytest.raises(video_processor.ProcessingError, match=error):
            video_processor.process_video(source, output, tools, progress_cb=progress.append)
        assert target.read_bytes() == b"previous"
        assert 100 not in progress
    else:
        video_processor.process_video(source, output, tools, progress_cb=progress.append)
        assert target.read_bytes() == b"encoded video"
        assert progress[-1] == 100
    assert not (tmp_path / "result.mp4.part.mp4").exists()


def test_anonymization_preview_returns_one_png_and_cleans_temporary_video(
    monkeypatch, tmp_path
):
    import subprocess

    from video_processor import process_video

    def render_preview(input_path, output_path, tools, progress_cb=None, preview=False,
                       _face_preview_render=False):
        assert preview is True
        assert _face_preview_render is True
        assert any(tool["procedure"] == "anonymize_faces" for tool in tools)
        assert output_path.endswith("preview.mp4")
        with open(output_path, "wb") as video:
            video.write(b"short preview")
        return {"duration": 3.0, "output_path": output_path, "output_type": "video"}

    def extract_frame(command, **kwargs):
        assert "-frames:v" in command
        assert "1" == command[command.index("-frames:v") + 1]
        Image.new("RGB", (16, 16), "black").save(command[-1], format="PNG")
        return subprocess.CompletedProcess(command, 0, "", "")

    monkeypatch.setattr("video_processor.process_video", render_preview)
    monkeypatch.setattr("video_processor.subprocess.run", extract_frame)

    result = process_video(
        "source.mp4",
        str(tmp_path / "preview.mp4"),
        [{"procedure": "anonymize_faces", "params": {"mode": "blur"}}],
        preview=True,
    )

    assert result["output_type"] == "image"
    assert result["frames"] == 1
    assert result["output_path"].endswith(".png")
    with Image.open(result["output_path"]) as preview:
        assert preview.size == (16, 16)
    assert not list(tmp_path.glob("face-preview-*"))
    assert not list(tmp_path.glob("*.mp4"))


requires_ffmpeg = pytest.mark.skipif(
    not shutil.which("ffmpeg") or not shutil.which("ffprobe"),
    reason="ffmpeg and ffprobe are required for integration coverage",
)


@requires_ffmpeg
def test_anonymization_preserves_audio_and_edited_duration(sample_video, tmp_path):
    import subprocess

    output = str(tmp_path / "edited.mp4")
    tools = [
        {"procedure": "trim", "params": {"start": 1, "end": 4}},
        {"procedure": "speed", "params": {"factor": 2}},
        {"procedure": "anonymize_faces", "params": {}},
    ]
    result = video_processor.process_video(sample_video, output, tools)
    assert result["duration"] == pytest.approx(1.5, abs=0.1)
    assert result["has_audio"]
    pcm = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", output, "-map", "0:a:0",
        "-ac", "1", "-ar", "8000", "-f", "s16le", "-",
    ])
    samples = np.frombuffer(pcm, dtype="<i2")
    assert len(samples) / 8000 == pytest.approx(1.5, abs=0.1)
    assert np.max(np.abs(samples)) > 100


@requires_ffmpeg
@pytest.mark.parametrize("failure", ["detector", "encoder"])
def test_anonymization_failure_cleans_output(sample_video, tmp_path, monkeypatch, failure):
    output = tmp_path / "result.mp4"
    progress = []
    if failure == "detector":
        def fail_detection(self, frame):
            if progress:
                raise RuntimeError("Detection failed")
            return []

        monkeypatch.setattr(face_anonymization.FaceDetector, "detect", fail_detection)
        expected = RuntimeError
    else:
        popen = video_processor.subprocess.Popen

        def reject_codec(cmd, *args, **kwargs):
            if "libx264" in cmd:
                cmd[cmd.index("libx264")] = "invalid_test_encoder"
            return popen(cmd, *args, **kwargs)

        monkeypatch.setattr(video_processor.subprocess, "Popen", reject_codec)
        expected = (BrokenPipeError, video_processor.ProcessingError)

    with pytest.raises(expected):
        video_processor.process_video(
            sample_video, str(output), [{"procedure": "anonymize_faces", "params": {}}],
            progress_cb=progress.append,
        )
    assert 100 not in progress
    assert not output.exists()
    assert not (tmp_path / "result.mp4.part.mp4").exists()
