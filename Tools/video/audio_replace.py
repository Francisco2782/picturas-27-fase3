"""Replace a video's audio track with audio from an uploaded media file."""
import json
import math
import os
import subprocess
from pathlib import Path

from video_processor import InvalidAudio, ProcessingError, probe


def probe_audio(path):
    result = subprocess.run(
        [
            "ffprobe", "-v", "error", "-print_format", "json",
            "-show_format", "-show_streams", path,
        ],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        raise InvalidAudio("The replacement file is unreadable")

    try:
        document = json.loads(result.stdout or "{}")
    except json.JSONDecodeError as error:
        raise InvalidAudio("The replacement file is unreadable") from error

    audio = next(
        (stream for stream in document.get("streams", [])
         if stream.get("codec_type") == "audio"),
        None,
    )
    if audio is None:
        raise InvalidAudio("The replacement file has no audio track")

    format_duration = (document.get("format") or {}).get("duration")
    try:
        duration = float(audio.get("duration") or format_duration or 0)
    except (TypeError, ValueError):
        duration = 0
    if not math.isfinite(duration) or duration <= 0:
        raise InvalidAudio("The replacement audio duration is invalid")
    return duration


def resolve_audio_window(start, end, duration):
    def parse(value, fallback):
        if value is None:
            return fallback
        if isinstance(value, bool):
            raise InvalidAudio("Audio range values must be numeric")
        try:
            number = float(value)
        except (TypeError, ValueError):
            raise InvalidAudio("Audio range values must be numeric")
        if not math.isfinite(number):
            raise InvalidAudio("Audio range values must be finite")
        return number

    start = parse(start, 0.0)
    end = parse(end, duration)
    if start < 0 or end <= start or end > duration + 0.001:
        raise InvalidAudio("The selected audio range is outside the replacement audio")
    return start, min(end, duration)


def replace_audio(input_video, replacement_audio, output_path, start=None, end=None,
                  progress_cb=None):
    video = probe(input_video, prefer_video_duration=True)
    replacement_duration = probe_audio(replacement_audio)
    start, end = resolve_audio_window(start, end, replacement_duration)

    target = Path(output_path).resolve()
    if target in {Path(input_video).resolve(), Path(replacement_audio).resolve()}:
        raise InvalidAudio("The output must not replace an input file")
    target.parent.mkdir(parents=True, exist_ok=True)
    temporary_output = str(target) + ".part.mp4"
    audio_filter = (
        f"[1:a:0]atrim=start={start:.6f}:end={end:.6f},"
        f"asetpts=PTS-STARTPTS,apad,atrim=duration={video['duration']:.6f}[audio]"
    )
    command = [
        "ffmpeg", "-y", "-v", "error",
        "-i", input_video,
        "-i", replacement_audio,
        "-filter_complex", audio_filter,
        "-map", "0:v:0",
        "-map", "[audio]",
    ]

    compatible_video = (
        video["video_codec"] in {"h264", "hevc", "mpeg4"}
        and any(name in (video["format_name"] or "") for name in ("mov", "mp4"))
    )
    if compatible_video:
        command.extend(["-c:v", "copy"])
    else:
        command.extend([
            "-c:v", "libx264",
            "-preset", "veryfast",
            "-crf", "23",
            "-pix_fmt", "yuv420p",
        ])
    command.extend([
        "-c:a", "aac",
        "-b:a", "128k",
        "-t", f"{video['duration']:.6f}",
        "-movflags", "+faststart",
        temporary_output,
    ])

    try:
        if progress_cb:
            progress_cb(10)
        result = subprocess.run(command, capture_output=True, text=True)
        if result.returncode != 0:
            raise ProcessingError(
                (result.stderr or "Failed to replace the audio track").strip()[-500:]
            )

        output_info = probe(temporary_output, prefer_video_duration=True)
        if not output_info["has_audio"] or output_info["audio_codec"] != "aac":
            raise ProcessingError("The output does not contain AAC audio")
        if abs(output_info["duration"] - video["duration"]) > 0.1:
            raise ProcessingError("The output video duration changed unexpectedly")

        os.replace(temporary_output, target)
    except BaseException:
        if os.path.exists(temporary_output):
            os.remove(temporary_output)
        raise

    output_info = probe(str(target), prefer_video_duration=True)
    output_info["frames"] = round(output_info["duration"] * output_info["fps"])
    if progress_cb:
        progress_cb(100)
    return output_info
