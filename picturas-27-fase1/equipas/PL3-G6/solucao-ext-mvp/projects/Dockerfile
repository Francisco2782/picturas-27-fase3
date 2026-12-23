from node
workdir /app

# UC-VID-002 (passo 6, REQ-VID-CARREG-056): ffprobe/ffmpeg para validar os videos
run apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*

copy . .
run npm install

expose 9001
cmd ["npm", "start"]