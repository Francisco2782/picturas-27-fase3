import os
import subprocess
import tempfile
import threading

from video_processor import InvalidVideo, probe as probe_video


class InvalidMerge(Exception):
    pass


class MergeCancelled(InvalidMerge):
    pass


def check_cancelled(marker):
    if os.path.exists(marker):
        raise MergeCancelled("Merge cancelled.")


def monitor_cancellation(process, marker, done):
    # A blocked stdout read cannot check the marker while FFmpeg is silent.
    while not done.wait(0.25):
        if os.path.exists(marker):
            if process.poll() is None:
                process.terminate()
                try:
                    process.wait(timeout=2)
                except subprocess.TimeoutExpired:
                    process.kill()
            return


def probe(path):
    try:
        info = probe_video(path, prefer_video_duration=True)
    except (InvalidVideo, ValueError, TypeError, KeyError) as error:
        raise InvalidMerge("Unreadable or corrupted video") from error
    if info["width"] <= 0 or info["height"] <= 0:
        raise InvalidMerge("Invalid video dimensions")
    # Apple spatial audio can accompany an ordinary AAC mix. Keep the FFmpeg
    # audio ordinals so skipping APAC never redirects a later track.
    formats = info["audio_formats"]
    indices = [i for i, (codec, tag) in enumerate(formats)
               if not (tag == "apac" and codec in (None, "unknown", "none"))]
    if len(indices) != len(formats):
        if not any(codec == "aac" for codec, _ in formats):
            raise InvalidMerge("Unsupported APAC audio. Export the video with AAC audio first.")
        info["audio_indices"] = indices
        info["audio_track_count"] = len(indices)
    return info


def merge_sources(input_paths, output_path, progress_cb=None):
    if not isinstance(input_paths, list) or len(input_paths) < 2:
        raise InvalidMerge("At least two videos are required")
    sources_real = {os.path.realpath(path) for path in input_paths}
    if len(sources_real) != len(input_paths):
        raise InvalidMerge("Duplicate merge sources are not allowed")
    tmp_output = os.fspath(output_path) + ".part.mp4"
    for target in (output_path, tmp_output):
        if os.path.realpath(target) in sources_real:
            raise InvalidMerge("The merge output cannot replace a source")
        # FFmpeg truncates existing files, including hard links to inputs.
        if os.path.exists(target) and any(
            os.path.exists(path) and os.path.samefile(target, path) for path in input_paths
        ):
            raise InvalidMerge("The merge output cannot replace a source")

    marker = os.fspath(output_path) + ".cancel"
    sources = []
    for path in input_paths:
        check_cancelled(marker)
        sources.append(probe(path))
    width = 2 * ((max(s["width"] for s in sources) + 1) // 2)
    height = 2 * ((max(s["height"] for s in sources) + 1) // 2)
    fps = round(max(s["fps"] for s in sources), 3)

    # Stop on decoding errors even when the remaining duration looks valid.
    command = ["ffmpeg", "-y", "-v", "error", "-xerror"]
    for path in input_paths:
        command.extend(["-i", path])

    # Keep one silent track when every source is silent.
    tracks = max(1, max(s["audio_track_count"] for s in sources))
    segments = []
    filters = []
    for index, source in enumerate(sources):
        filters.append(
            f"[{index}:v:0]setpts=PTS-STARTPTS,"
            f"scale={width}:{height}:force_original_aspect_ratio=decrease:"
            f"force_divisible_by=2,pad={width}:{height}:"
            f"(ow-iw)/2:(oh-ih)/2,setsar=1,fps={fps:.3f},"
            # Cover a one-frame shortfall at EOF without extending the clip.
            f"tpad=stop_mode=clone:stop=1,trim=duration={source['duration']:.6f},"
            f"format=yuv420p[v{index}]"
        )
        segment = f"[v{index}]"
        for track in range(tracks):
            label = f"[a{index}_{track}]"
            if track < source["audio_track_count"]:
                ordinal = source["audio_indices"][track] if "audio_indices" in source else track
                audio = (
                    f"[{index}:a:{ordinal}]aresample=48000,"
                    "aformat=channel_layouts=stereo,asetpts=PTS-STARTPTS,apad"
                )
            else:
                audio = "anullsrc=r=48000:cl=stereo"
            filters.append(f"{audio},atrim=duration={source['duration']:.6f}{label}")
            segment += label
        segments.append(segment)

    outputs = [f"[aout{i}]" for i in range(tracks)]
    filters.append(
        f"{''.join(segments)}concat=n={len(sources)}:v=1:a={tracks}[joined]{''.join(outputs)}"
    )
    # Autorotation already oriented the pixels. A retained matrix rotates them twice.
    filters.append("[joined]sidedata=mode=delete:type=DISPLAYMATRIX[vout]")

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    command.extend([
        "-filter_complex", ";".join(filters),
        "-map", "[vout]",
    ])
    for output in outputs:
        command.extend(["-map", output])
    command.extend([
        # Concat can expose a variable frame rate even after input normalization.
        "-r", f"{fps:.3f}",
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
    monitor = None
    done = threading.Event()
    # Keep stderr off the progress pipe so a verbose decoder cannot block.
    errors = tempfile.TemporaryFile()
    try:
        check_cancelled(marker)
        process = subprocess.Popen(
            command,
            stdout=subprocess.PIPE,
            stderr=errors,
            text=True,
        )
        monitor = threading.Thread(target=monitor_cancellation, args=(process, marker, done))
        monitor.start()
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

        process.communicate()
        check_cancelled(marker)
        if process.returncode != 0:
            raise InvalidMerge("FFmpeg merge failed")

        if not os.path.isfile(tmp_output) or os.path.getsize(tmp_output) == 0:
            raise InvalidMerge("FFmpeg produced no merge output")
        result = probe(tmp_output)
        if result["audio_track_count"] != tracks:
            raise InvalidMerge("Unexpected number of merged audio tracks")
        if abs(result["duration"] - total_duration) > 1:
            raise InvalidMerge("Merged video duration differs by more than one second")
        check_cancelled(marker)
        os.replace(tmp_output, output_path)
        if progress_cb:
            progress_cb(100)
    finally:
        done.set()
        if monitor is not None and monitor.ident is not None:
            monitor.join()
        if process is not None and process.poll() is None:
            process.kill()
            process.wait()
        errors.close()
        if os.path.exists(tmp_output):
            os.remove(tmp_output)
        # Projects owns the staged inputs and cleans them after the reply.
        # Keep them available for redelivery if the worker loses its connection.
    return {
        "duration": result["duration"],
        "width": result["width"],
        "height": result["height"],
        "fps": result["fps"],
        "output_type": "video",
        "output_path": output_path,
        "frames": 0,
    }
