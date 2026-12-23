"""UC-VID-001, passos 8 e 9: aplica uma ferramenta de imagem a um intervalo de um vídeo.

    python3 apply_tool.py '<json>'

json: { input, output, tool, params, start, end }  (start/end em segundos; end = null
      quer dizer até ao fim do vídeo, FA1)

1. O ffmpeg descodifica o vídeo, fotograma a fotograma, para RGB (sem ficheiros
   intermédios: os fotogramas passam por um pipe).
2. Os fotogramas com instante t em [início, fim[ passam pela ferramenta de imagem
   existente (o mesmo código que processa as imagens do projeto, REQ-017 e A3); os
   restantes seguem sem alterações (REQ-018).
3. O ffmpeg codifica o resultado em MP4/H.264 (REQ-059), com a mesma resolução e taxa
   de fotogramas (REQ-056, 057) e copia a faixa de áudio original sem a recodificar
   (RN8, REQ-058). Como cada fotograma do original dá um fotograma do resultado, a
   duração mantém-se (REQ-019).

O progresso é escrito no stderr ("PROGRESS <feitos> <total>"), para o serviço de vídeo
o enviar ao utilizador. Códigos de saída: 0 ok; 2 pedido inválido; 3 vídeo ilegível
(E5); 4 erro da ferramenta ou da codificação (E5).
"""

import importlib
import json
import os
import subprocess
import sys
import threading
from fractions import Fraction

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
# código das ferramentas de imagem (Tools/), copiado para a imagem do contentor
sys.path.insert(0, os.environ.get("PICTURAS_TOOLS_DIR", "/app/tools"))

from tools_registry import TOOLS  # noqa: E402

# Qualidade da codificação: com CRF 16 cada fotograma fica com PSNR ≥ 40 dB face ao
# fotograma original ou processado (critérios dos REQ-017 e 018, A10)
CRF = os.environ.get("VIDEO_APPLY_CRF", "16")
PRESET = os.environ.get("VIDEO_APPLY_PRESET", "veryfast")


class MemoryImageHandler:
    """Substitui o Img_Handler das ferramentas: em vez de ler e escrever ficheiros,
    entrega o fotograma em memória e guarda o resultado."""

    def __init__(self):
        self.input = None
        self.output = None

    def get_img(self, _path):
        return self.input

    def store_img(self, img, _path):
        self.output = img


def load_tool(name):
    """Devolve uma função fotograma -> fotograma que usa a ferramenta existente."""
    if name not in TOOLS:
        raise ValueError(f"ferramenta desconhecida: {name}")
    module_name, class_name, method_name, param = TOOLS[name]
    cls = getattr(importlib.import_module(module_name), class_name)
    # O construtor da ferramenta liga-se ao RabbitMQ para receber pedidos de imagens;
    # aqui só se usa o método de processamento, por isso não é chamado.
    tool = cls.__new__(cls)
    handler = MemoryImageHandler()
    tool._img_handler = handler
    method = getattr(tool, method_name)

    def apply(frame, value):
        handler.input = frame
        handler.output = None
        method("frame", "frame", value)
        if handler.output is None:
            raise RuntimeError("a ferramenta não devolveu nenhuma imagem")
        return handler.output.convert("RGB")  # a binarização devolve tons de cinzento

    return apply, param


def probe(path):
    out = subprocess.run(
        [
            "ffprobe", "-v", "error", "-print_format", "json",
            "-show_streams", "-show_format", path,
        ],
        capture_output=True, text=True, check=True,
    ).stdout
    data = json.loads(out)
    video = next(s for s in data["streams"] if s.get("codec_type") == "video")
    has_audio = any(s.get("codec_type") == "audio" for s in data["streams"])
    rate = video.get("avg_frame_rate") or video.get("r_frame_rate") or "25/1"
    if rate in ("0/0", "0/1"):
        rate = video.get("r_frame_rate", "25/1")
    fps = Fraction(rate)
    duration = float(video.get("duration") or data["format"].get("duration") or 0)
    nb = int(video["nb_frames"]) if str(video.get("nb_frames", "")).isdigit() else round(duration * fps)
    return {
        "width": int(video["width"]),
        "height": int(video["height"]),
        "fps": fps,
        "rate": rate,
        "duration": duration,
        "frames": max(1, nb),
        "has_audio": has_audio,
    }


def run(cfg):
    apply, param = load_tool(cfg["tool"])
    value = cfg["params"][param]
    meta = probe(cfg["input"])
    w, h, fps = meta["width"], meta["height"], meta["fps"]
    start = Fraction(str(cfg.get("start") or 0))
    end = Fraction(str(cfg["end"])) if cfg.get("end") is not None else None

    # Limita os threads de cada ffmpeg: por omissão o x264 usa 1,5 × o n.º de núcleos e,
    # a 1080p, cada thread guarda vários fotogramas em memória; num portátil com muitos
    # núcleos isso passava o limite de memória do contentor e o processo era terminado.
    threads = os.environ.get("VIDEO_APPLY_THREADS", "4")
    decoder = subprocess.Popen(
        [
            "ffmpeg", "-v", "error", "-threads", threads, "-i", cfg["input"], "-map", "0:v:0",
            "-f", "rawvideo", "-pix_fmt", "rgb24", "-",
        ],
        stdout=subprocess.PIPE, stderr=subprocess.PIPE,
    )
    encode_cmd = [
        "ffmpeg", "-v", "error", "-y",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", meta["rate"], "-i", "-",
        "-i", cfg["input"],
        "-map", "0:v:0", "-map", "1:a:0?",
        "-c:v", "libx264", "-preset", PRESET, "-crf", CRF, "-pix_fmt", "yuv420p",
        "-threads", threads,
        "-c:a", "copy", "-movflags", "+faststart",
        cfg["output"],
    ]
    encoder = subprocess.Popen(encode_cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)

    # Os erros dos ffmpeg são lidos em paralelo: se ficassem no pipe sem ser lidos, um
    # ffmpeg com muitas mensagens podia bloquear à espera e o trabalho ficava parado.
    tails = {"dec": b"", "enc": b""}

    def drain(name, stream):
        for chunk in iter(lambda: stream.read(4096), b""):
            tails[name] = (tails[name] + chunk)[-2000:]

    readers = [
        threading.Thread(target=drain, args=("dec", decoder.stderr), daemon=True),
        threading.Thread(target=drain, args=("enc", encoder.stderr), daemon=True),
    ]
    for r in readers:
        r.start()

    size = w * h * 3
    total = meta["frames"]
    i = 0
    processed = 0
    encoder_died = False
    try:
        while True:
            buf = decoder.stdout.read(size)
            if not buf:
                break
            if len(buf) < size:
                raise EOFError("fotograma incompleto")
            t = Fraction(i) / fps
            if t >= start and (end is None or t < end):
                frame = Image.frombytes("RGB", (w, h), buf)
                buf = apply(frame, value).tobytes()
                processed += 1
            encoder.stdin.write(buf)
            i += 1
            if i % 10 == 0:
                print(f"PROGRESS {min(i, total)} {total}", file=sys.stderr, flush=True)
    except BrokenPipeError:
        # o codificador terminou antes do tempo: parar também o descodificador, senão
        # este ficava bloqueado a escrever num pipe que já ninguém lê
        encoder_died = True
        decoder.kill()
    except BaseException:
        # erro da ferramenta (ou interrupção): não deixar os ffmpeg a correr
        decoder.kill()
        encoder.kill()
        raise
    finally:
        try:
            encoder.stdin.close()
        except BrokenPipeError:
            pass
    dec_rc = decoder.wait()
    enc_rc = encoder.wait()
    for r in readers:
        r.join(timeout=5)
    if encoder_died or enc_rc != 0:
        err = tails["enc"].decode(errors="replace")[-300:]
        print(f"ERROR ENCODE (código {enc_rc}) {err}", file=sys.stderr, flush=True)
        return 4
    if dec_rc != 0 or i == 0:
        err = tails["dec"].decode(errors="replace")[-300:]
        print(f"ERROR DECODE (código {dec_rc}) {err}", file=sys.stderr, flush=True)
        return 3
    print(f"PROGRESS {i} {i}", file=sys.stderr, flush=True)
    print(json.dumps({"frames": i, "processed": processed}), flush=True)
    return 0


def main():
    try:
        cfg = json.loads(sys.argv[1])
    except (IndexError, ValueError):
        print("ERROR REQUEST pedido inválido", file=sys.stderr)
        return 2
    try:
        return run(cfg)
    except Exception as e:  # erro da ferramenta (E5)
        print(f"ERROR TOOL {type(e).__name__}: {e}", file=sys.stderr, flush=True)
        return 4


if __name__ == "__main__":
    sys.exit(main())
