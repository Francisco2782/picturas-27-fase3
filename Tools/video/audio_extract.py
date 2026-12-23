"""Extract the first audio stream from a video as AAC in an M4A container."""
import os
import subprocess
from pathlib import Path

from audio_replace import probe_audio
from video_processor import InvalidAudio, ProcessingError, probe


def extract_audio(input_video, output_path, progress_cb=None):
    video = probe(input_video, prefer_video_duration=True)
    if not video["has_audio"]:
        raise InvalidAudio("The video has no audio track")

    target = Path(output_path).resolve()
    if target == Path(input_video).resolve():
        raise InvalidAudio("The output must not replace the input video")
    target.parent.mkdir(parents=True, exist_ok=True)
    temporary_output = str(target) + ".part.m4a"
    command = [
        "ffmpeg", "-y", "-v", "error",
        "-i", input_video,
        "-map", "0:a:0",
        "-vn",
        "-c:a", "aac",
        "-b:a", "192k",
        "-movflags", "+faststart",
        temporary_output,
    ]

    try:
        if progress_cb:
            progress_cb(10)
        result = subprocess.run(command, capture_output=True, text=True)
        if result.returncode != 0:
            raise ProcessingError(
                (result.stderr or "Failed to extract the audio track").strip()[-500:]
            )

        output_duration = probe_audio(temporary_output)
        os.replace(temporary_output, target)
    except BaseException:
        if os.path.exists(temporary_output):
            os.remove(temporary_output)
        raise

    if progress_cb:
        progress_cb(100)
    return {
        "output_type": "audio",
        "output_path": str(target),
        "audio_codec": "aac",
        "duration": output_duration,
        "source_duration": video["duration"],
    }
