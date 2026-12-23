// Acesso do serviço de vídeo ao img_storage (rede interna do Docker).
// Usa só módulos do Node, para o serviço ter o mínimo de dependências.

const http = require("http");
const fs = require("fs");
const { pipeline } = require("stream/promises");
const crypto = require("crypto");

const BASE = (process.env.IMG_STORAGE_URL || "http://img_storage:11000").replace(/\/$/, "");

function request(method, url, { headers, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method, headers }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        let data = text;
        try {
          data = JSON.parse(text);
        } catch (_) {}
        if (res.statusCode >= 200 && res.statusCode < 300) resolve(data);
        else {
          const err = new Error(`img_storage ${method} ${url}: ${res.statusCode}`);
          err.code = "STORAGE";
          reject(err);
        }
      });
    });
    req.on("error", (e) => {
      e.code = "STORAGE";
      reject(e);
    });
    if (body) req.end(body);
    else req.end();
  });
}

const enc = encodeURIComponent;

// URL assinado interno do vídeo (para o descarregar uma vez para disco)
async function videoInternalUrl(ownerId, projectId, videoKey) {
  const data = await request(
    "GET",
    `${BASE}/video/${enc(ownerId)}/${enc(projectId)}/${enc(videoKey)}/url?access=internal`,
  );
  return data.url;
}

// Descarrega o vídeo para um ficheiro local (o ffmpeg procura cada instante muito
// mais depressa num ficheiro local do que por HTTP)
function download(url, outPath) {
  return new Promise((resolve, reject) => {
    http
      .get(url, async (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          const err = new Error(`download do vídeo: ${res.statusCode}`);
          err.code = "STORAGE";
          return reject(err);
        }
        try {
          await pipeline(res, fs.createWriteStream(outPath));
          resolve();
        } catch (e) {
          e.code = "STORAGE";
          reject(e);
        }
      })
      .on("error", (e) => {
        e.code = "STORAGE";
        reject(e);
      });
  });
}

// Envia um fotograma para a área "src" do projeto (onde ficam as imagens) pela rota
// de upload de imagens que já existe. Devolve { key, sha256 }.
async function uploadFrame(ownerId, projectId, filePath, format) {
  const data = fs.readFileSync(filePath);
  const mime = format === "png" ? "image/png" : "image/jpeg";
  const boundary = `----videoms${crypto.randomBytes(8).toString("hex")}`;
  const head = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="frame.${format}"\r\nContent-Type: ${mime}\r\n\r\n`,
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  const body = Buffer.concat([head, data, tail]);

  const resp = await request("POST", `${BASE}/upload/${enc(ownerId)}/${enc(projectId)}/src`, {
    headers: {
      "Content-Type": `multipart/form-data; boundary=${boundary}`,
      "Content-Length": body.length,
    },
    body,
  });
  const fullKey = resp && resp.data && resp.data.imageKey;
  if (!fullKey) {
    const err = new Error("img_storage não devolveu a chave da imagem");
    err.code = "STORAGE";
    throw err;
  }
  return {
    key: fullKey.split("/").pop(),
    sha256: crypto.createHash("sha256").update(data).digest("hex"),
    size: data.length,
  };
}

function deleteFrame(ownerId, projectId, key) {
  return request("DELETE", `${BASE}/delete/${enc(ownerId)}/${enc(projectId)}/src/${enc(key)}`);
}

// UC-VID-001, passo 10: envia o vídeo resultante para a área de vídeos do projeto, pela
// rota de vídeos do UC-VID-002 (em streaming, sem o carregar em memória). O espaço de
// vídeos do dono é verificado pelo serviço projects antes de registar o vídeo (E7).
// Devolve { key, size, sha256 }.
function uploadVideoFile(ownerId, projectId, filePath) {
  const key = `${crypto.randomUUID()}.mp4`;
  const size = fs.statSync(filePath).size;
  return new Promise((resolve, reject) => {
    const fail = (e) => {
      e.code = "STORAGE";
      reject(e);
    };
    const req = http.request(
      `${BASE}/video/${enc(ownerId)}/${enc(projectId)}/${key}`,
      {
        method: "PUT",
        headers: { "Content-Type": "video/mp4", "Content-Length": size, "X-Max-Bytes": String(size) },
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          if (res.statusCode !== 201) {
            return fail(new Error(`img_storage PUT vídeo: ${res.statusCode}`));
          }
          let data = {};
          try {
            data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          } catch (_) {}
          resolve({ key, size: data.size || size, sha256: data.sha256 || null });
        });
      },
    );
    req.on("error", fail);
    fs.createReadStream(filePath).on("error", fail).pipe(req);
  });
}

function deleteVideo(ownerId, projectId, key) {
  return request("DELETE", `${BASE}/video/${enc(ownerId)}/${enc(projectId)}/${enc(key)}`);
}

module.exports = { videoInternalUrl, download, uploadFrame, deleteFrame, uploadVideoFile, deleteVideo };
