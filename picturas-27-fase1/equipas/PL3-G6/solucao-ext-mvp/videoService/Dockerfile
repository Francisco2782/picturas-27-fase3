# Serviço de vídeo (UC-VID-003 e UC-VID-001).
# Contexto de build: a raiz do repositório (ver docker-compose.yaml), porque a imagem
# também leva o código das ferramentas de imagem (Tools/) usadas no UC-VID-001.
# O ficheiro Dockerfile.dockerignore limita o que é enviado para o build.
FROM node:18

WORKDIR /usr/src/app

# ffmpeg: extração de fotogramas (UC-VID-003) e reconstrução do vídeo (UC-VID-001).
# Python: as ferramentas de imagem existentes são escritas em Python (A3 do UC-VID-001).
RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg python3 python3-pip \
    && rm -rf /var/lib/apt/lists/*

# As mesmas dependências das ferramentas (Tools/requirements.txt e Tools/utils/requirements.txt)
RUN pip3 install --no-cache-dir --break-system-packages \
    pillow==11.0.0 pika==1.3.2 "pytz>=2023.3" python-dotenv

# Código das ferramentas de imagem que podem ser aplicadas a vídeo (RN6), sem alterações
COPY Tools/__init__.py /app/tools/__init__.py
COPY Tools/utils /app/tools/utils
COPY Tools/brightness /app/tools/brightness
COPY Tools/contrast /app/tools/contrast
COPY Tools/saturation /app/tools/saturation
COPY Tools/binarization /app/tools/binarization
ENV PICTURAS_TOOLS_DIR=/app/tools

COPY videoService/package.json ./
RUN npm i --omit=dev
COPY videoService/ .

CMD ["npm", "start"]
