"""YuNet face detection and frame anonymization for the video worker."""
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

MODEL_PATH = Path(__file__).parent / "models" / "face_detection_yunet_2023mar.onnx"
MODES = {"blur", "pixelate"}
DEFAULTS = {"mode": "blur", "strength": 5, "padding": 20}
DETECT_EVERY = 3
SCORE_THRESHOLD = 0.6
DETECT_MAX_SIDE = 640
BLUR_DOWNSCALE = 4
MAX_DURATION_DIFF = 1.0


class InvalidFaceAnonymization(ValueError):
    """Face anonymization options are invalid or its model is unavailable."""


def validate_params(params):
    if params is None:
        params = {}
    if not isinstance(params, dict):
        raise InvalidFaceAnonymization("Face anonymization parameters must be an object")

    options = {**DEFAULTS, **{key: value for key, value in params.items() if value is not None}}
    if not isinstance(options["mode"], str) or options["mode"] not in MODES:
        raise InvalidFaceAnonymization("Mode must be 'blur' or 'pixelate'")

    for key, lower, upper, label in (
        ("strength", 1, 10, "Strength"),
        ("padding", 0, 100, "Padding"),
    ):
        value = options[key]
        if isinstance(value, bool):
            raise InvalidFaceAnonymization(f"{label} must be a number")
        try:
            number = float(value)
        except (TypeError, ValueError):
            raise InvalidFaceAnonymization(f"{label} must be a number") from None
        if not math.isfinite(number) or not lower <= number <= upper:
            raise InvalidFaceAnonymization(f"{label} must be between {lower} and {upper}")
        options[key] = number

    return {key: options[key] for key in DEFAULTS}


def expand_box(x, y, width, height, padding, frame_width, frame_height):
    margin = int(round(max(width, height) * padding / 100))
    x0 = max(0, int(x) - margin)
    y0 = max(0, int(y) - margin)
    x1 = min(frame_width, int(x + width) + margin)
    y1 = min(frame_height, int(y + height) + margin)
    return (x0, y0, x1, y1) if x1 > x0 and y1 > y0 else None


def blur_kernel(strength, width, height):
    kernel = max(3, int(max(width, height) * strength / 15))
    return kernel if kernel % 2 else kernel + 1


def pixel_cells(strength):
    return max(4, 22 - 2 * int(strength))


def duration_matches(expected, actual):
    return abs(float(expected) - float(actual)) <= MAX_DURATION_DIFF


class FaceDetector:
    """Detect faces on reduced frames and return boxes at their original size."""

    def __init__(self, model_path=MODEL_PATH):
        if not Path(model_path).is_file():
            raise InvalidFaceAnonymization("YuNet face detection model is unavailable")
        try:
            self._detector = cv2.FaceDetectorYN.create(
                str(model_path), "", (320, 320), SCORE_THRESHOLD
            )
        except cv2.error as error:
            raise InvalidFaceAnonymization(
                "YuNet face detection model could not be loaded"
            ) from error
        self._input_size = None

    def detect(self, frame_bgr):
        height, width = frame_bgr.shape[:2]
        scale = min(1.0, DETECT_MAX_SIDE / max(width, height))
        size = (max(1, int(width * scale)), max(1, int(height * scale)))
        small = frame_bgr if scale == 1.0 else cv2.resize(
            frame_bgr, size, interpolation=cv2.INTER_AREA
        )
        if size != self._input_size:
            self._detector.setInputSize(size)
            self._input_size = size
        _, faces = self._detector.detect(small)
        if faces is None:
            return []
        return [tuple(float(value / scale) for value in face[:4]) for face in faces]


class FaceAnonymizer:
    def __init__(self, params):
        self.params = validate_params(params)
        self._detector = FaceDetector()
        self._boxes = []

    def apply(self, image, frame_number):
        rgb = np.asarray(image.convert("RGB"))
        frame = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
        if frame_number % DETECT_EVERY == 0:
            self._boxes = self._detector.detect(frame)

        height, width = frame.shape[:2]
        for x, y, box_width, box_height in self._boxes:
            box = expand_box(
                x, y, box_width, box_height, self.params["padding"], width, height
            )
            if box is None:
                continue
            x0, y0, x1, y1 = box
            roi = frame[y0:y1, x0:x1]
            if self.params["mode"] == "pixelate":
                cells = pixel_cells(self.params["strength"])
                scale = cells / max(x1 - x0, y1 - y0)
                small_size = (
                    max(1, int(round((x1 - x0) * scale))),
                    max(1, int(round((y1 - y0) * scale))),
                )
                small = cv2.resize(roi, small_size, interpolation=cv2.INTER_LINEAR)
                frame[y0:y1, x0:x1] = cv2.resize(
                    small, (x1 - x0, y1 - y0), interpolation=cv2.INTER_NEAREST
                )
            else:
                small_size = (
                    max(1, (x1 - x0) // BLUR_DOWNSCALE),
                    max(1, (y1 - y0) // BLUR_DOWNSCALE),
                )
                small = cv2.resize(roi, small_size, interpolation=cv2.INTER_AREA)
                kernel = blur_kernel(
                    self.params["strength"], small_size[0], small_size[1]
                )
                small = cv2.GaussianBlur(small, (kernel, kernel), 0)
                frame[y0:y1, x0:x1] = cv2.resize(
                    small, (x1 - x0, y1 - y0), interpolation=cv2.INTER_LINEAR
                )

        result = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        return Image.fromarray(result)
