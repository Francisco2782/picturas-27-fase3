const express = require("express");
const {
  uploadVideo,
  STAGE,
  LEGACY_TMP_STAGE,
  EXT_BY_MIME,
  VIDEO_FILE_NAME,
} = require("../services/uploadVideo");
const deleteFile = require("../services/deleteFile");
const { getInternalUrl, getPublicUrl } = require("../services/getPresignedUrl");

const router = express.Router();

const VIDEO_STAGES = [STAGE, LEGACY_TMP_STAGE];

/**
 * PUT /video/:userId/:projectId/:fileName
 * Corpo: o ficheiro em bruto (não multipart), em streaming.
 * O nome (<uuid>.mp4|mov) é escolhido pelo serviço projects, que o regista antes de o
 * envio começar, para a limpeza periódica o poder apagar se o serviço cair a meio
 * (REQ-VID-CARREG-048).
 * Cabeçalhos: Content-Type (video/mp4 | video/quicktime) e X-Max-Bytes (tamanho máximo,
 * que o serviço projects calcula a partir do plano do dono do projeto).
 * Devolve { fileName, size, sha256, etag }.
 */
router.put("/:userId/:projectId/:fileName", async (req, res) => {
  const { userId, projectId, fileName } = req.params;

  const mimetype = (req.headers["content-type"] || "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (!EXT_BY_MIME[mimetype] || !VIDEO_FILE_NAME.test(fileName)) {
    req.resume();
    return res
      .status(415)
      .json({ error: "Formato não suportado. Os formatos aceites são MP4 e MOV." });
  }

  const maxBytes = Number(req.headers["x-max-bytes"]);
  if (!Number.isFinite(maxBytes) || maxBytes <= 0) {
    req.resume();
    return res.status(400).json({ error: "Cabeçalho X-Max-Bytes em falta ou inválido." });
  }

  // Caso normal: recusa antes de ler um único byte (REQ-VID-CARREG-050).
  const declared = Number(req.headers["content-length"]);
  if (Number.isFinite(declared) && declared > maxBytes) {
    req.resume();
    return res
      .status(413)
      .json({ error: `O ficheiro tem ${declared} bytes e o limite é ${maxBytes}.` });
  }

  try {
    const result = await uploadVideo(userId, projectId, fileName, req, { mimetype, maxBytes });
    return res.status(201).json(result);
  } catch (error) {
    // Cliente desligou (FA3, E6): já ninguém espera resposta; uploadVideo já limpou.
    if (res.destroyed || error.code === "ERR_STREAM_PREMATURE_CLOSE") return;
    if (res.headersSent) return;
    if (error.name === "SizeLimitError") {
      return res.status(413).json({ error: error.message });
    }
    if (error.name === "IntegrityError") {
      return res.status(502).json({ error: error.message, code: "INTEGRITY" });
    }
    return res.status(500).json({ error: error.message });
  }
});

/**
 * GET /video/:userId/:projectId/:fileName/url?access=public|internal
 * URL assinado: "public" (via nginx /s3) para o browser reproduzir o vídeo;
 * "internal" (rede Docker) para o serviço projects o validar com o ffprobe.
 * O serviço projects só pede o URL público de vídeos já registados (RN10).
 */
router.get("/:userId/:projectId/:fileName/url", async (req, res) => {
  const { userId, projectId, fileName } = req.params;
  const access = req.query.access === "internal" ? "internal" : "public";

  if (!VIDEO_FILE_NAME.test(fileName)) {
    return res.status(400).json({ error: "Nome de ficheiro de vídeo inválido." });
  }

  try {
    const getter = access === "internal" ? getInternalUrl : getPublicUrl;
    const url = await getter(userId, projectId, STAGE, fileName);
    return res.status(200).json({ url });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /video/:userId/:projectId/:fileName[?stage=video_tmp]
 * Apaga o ficheiro de um vídeo: carregamento rejeitado, cancelado ou abandonado,
 * ou vídeos de um projeto eliminado (REQ-VID-CARREG-039).
 */
router.delete("/:userId/:projectId/:fileName", async (req, res) => {
  const { userId, projectId, fileName } = req.params;
  const stage = req.query.stage || STAGE;

  if (!VIDEO_STAGES.includes(stage) || !VIDEO_FILE_NAME.test(fileName)) {
    return res.status(400).json({ error: "Estágio ou nome de ficheiro de vídeo inválido." });
  }

  try {
    const result = await deleteFile(userId, projectId, stage, fileName);
    return res.status(200).json(result);
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

module.exports = router;
