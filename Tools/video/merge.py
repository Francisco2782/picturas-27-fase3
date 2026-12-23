import json
import os
import subprocess
from fractions import Fraction


class InvalidMerge(Exception):
    pass


def probe(path):
    result = subprocess.run(
        ["ffprobe", "-v", "error", "-print_format", "json",
         "-show_format", "-show_streams", path],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        raise InvalidMerge("Unreadable or corrupted merge source")

    data = json.loads(result.stdout or "{}")
    video = next((s for s in data.get("streams", []) if s.get("codec_type") == "video"), None)
    audio = next((s for s in data.get("streams", []) if s.get("codec_type") == "audio"), None)
    if video is None:
        raise InvalidMerge("A merge source has no video stream")

    duration = float((data.get("format") or {}).get("duration") or video.get("duration") or 0)
    fps_text = video.get("avg_frame_rate") or video.get("r_frame_rate") or "0/1"
    try:
        fps = float(Fraction(fps_text))
    except (ZeroDivisionError, ValueError):
        fps = 0.0
    width = video.get("width")
    height = video.get("height")
    if duration <= 0 or not isinstance(width, int) or width <= 0 or \
            not isinstance(height, int) or height <= 0:
        raise InvalidMerge("Invalid merge source metadata")
    if fps <= 0:
        fps = 25.0

    return {
        "duration": duration,
        "width": width,
        "height": height,
        "fps": fps,
        "has_audio": audio is not None,
    }


def merge_sources(input_paths, output_path, progress_cb=None):
    if not isinstance(input_paths, list) or len(input_paths) < 2:
        raise InvalidMerge("At least two videos are required")
    if len(set(os.path.realpath(path) for path in input_paths)) != len(input_paths):
        raise InvalidMerge("Duplicate merge sources are not allowed")
    if os.path.realpath(output_path) in [os.path.realpath(path) for path in input_paths]:
        raise InvalidMerge("The merge output cannot replace a source")

    sources = [probe(path) for path in input_paths]
    width = 2 * ((max(s["width"] for s in sources) + 1) // 2)
    height = 2 * ((max(s["height"] for s in sources) + 1) // 2)
    fps = round(max(s["fps"] for s in sources), 3)

    command = ["ffmpeg", "-y", "-v", "error"]
    for path in input_paths:
        command.extend(["-i", path])

    added_audio = []
    filters = []
    for index, source in enumerate(sources):
        filters.append(
            f"[{index}:v:0]setpts=PTS-STARTPTS,"
            f"scale={width}:{height}:force_original_aspect_ratio=decrease:"
            f"force_divisible_by=2,pad={width}:{height}:"
            f"(ow-iw)/2:(oh-ih)/2,setsar=1,fps={fps:.3f},"
            f"format=yuv420p[v{index}]"
        )
        if source["has_audio"]:
            audio_input = f"{index}:a:0"
        else:
            added = len(input_paths) + len(added_audio)
            added_audio.append(added)
            command.extend([
                "-f", "lavfi",
                "-t", f"{source['duration']:.3f}",
                "-i", "anullsrc=r=48000:cl=stereo",
            ])
            audio_input = f"{added}:a:0"
        filters.append(
            f"[{audio_input}]aresample=48000,"
            "aformat=channel_layouts=stereo,asetpts=PTS-STARTPTS,"
            f"apad,atrim=duration={source['duration']:.3f}[a{index}]"
        )

    joined = "".join(f"[v{i}][a{i}]" for i in range(len(sources)))
    filters.append(
        f"{joined}concat=n={len(sources)}:v=1:a=1[vout][aout]"
    )

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    tmp_output = output_path + ".part.mp4"
    command.extend([
        "-filter_complex", ";".join(filters),
        "-map", "[vout]",
        "-map", "[aout]",
        "-c:v", "libx264",
        "-preset", "veryfast",
        "-crf", "23",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac",
        "-b:a", "128k",
        "-movflags", "+faststart",
        "-progress", "pipe:1",
        "-nostats",
        tmp_output,
    ])

    process = None
    try:
        process = subprocess.Popen(
            command,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
        total_duration = sum(source["duration"] for source in sources)
        last = -1
        for line in process.stdout:
            key, separator, value = line.strip().partition("=")
            if separator and key == "out_time_us":
                try:
                    elapsed = int(value) / 1_000_000
                except (TypeError, ValueError):
                    continue
                percent = min(99, max(0, int(elapsed * 100 / max(total_duration, 0.001))))
                if percent >= last + 5:
                    last = percent
                    if progress_cb:
                        progress_cb(percent)

        _, stderr = process.communicate()
        if process.returncode != 0:
            raise InvalidMerge((stderr or "FFmpeg merge failed").strip()[-500:])

        if not os.path.isfile(tmp_output) or os.path.getsize(tmp_output) == 0:
            raise InvalidMerge("FFmpeg produced no merge output")
        os.replace(tmp_output, output_path)
        if progress_cb:
            progress_cb(100)

        result = probe(output_path)
    finally:
        if os.path.exists(tmp_output):
            os.remove(tmp_output)
        for path in input_paths:
            try:
                os.remove(path)
            except OSError:
                pass
        if input_paths:
            parent = os.path.dirname(os.path.realpath(input_paths[0]))
            try:
                os.rmdir(parent)
            except OSError:
                pass
    return {
        "duration": result["duration"],
        "width": result["width"],
        "height": result["height"],
        "fps": result["fps"],
        "output_type": "video",
        "output_path": output_path,
        "frames": 0,
    }
