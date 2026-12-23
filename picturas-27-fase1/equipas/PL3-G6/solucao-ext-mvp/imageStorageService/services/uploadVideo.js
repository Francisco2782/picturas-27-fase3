const { Transform, pipeline } = require("stream");
const s3 = require("./s3Client");
const createBucket = require("./createBucket");
const { PartHasher, etagMatches } = require("./partHasher");

// UC-VID-002: receção de vídeos em streaming.
//
// O ficheiro é escrito logo na sua chave definitiva (<projeto>/video/<uuid>.<ext>),
// porque o S3 não tem "mover": passar de uma área temporária para a definitiva
// obrigaria a copiar o ficheiro inteiro, e o passo 7 do caso de uso diz que o
// ficheiro não volta a ser copiado (REQ-VID-CARREG-041).
// Enquanto não for registado no projeto pelo serviço projects, o objeto está numa
// área temporária lógica: nenhum projeto o referencia, por isso nunca é emitido
// um endereço para ele (RN10, A11); o nome é um UUID aleatório (REQ-VID-CARREG-052);
// e, se o envio falhar, é apagado aqui ou pela limpeza periódica (REQ-VID-CARREG-048).
const STAGE = "video";
// Estágio da versão anterior (cópia video_tmp -> video); mantido só para limpeza.
const LEGACY_TMP_STAGE = "video_tmp";

// A extensão vem do tipo MIME declarado, mas só para estes dois (RN3).
const EXT_BY_MIME = { "video/mp4": "mp4", "video/quicktime": "mov" };

// Nomes gerados pelo serviço projects: <uuid>.mp4 | <uuid>.mov
const VIDEO_FILE_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(mp4|mov)$/;

// Partes de 8 MB, 2 em paralelo: a memória usada pelo upload fica à volta de 16 MB,
// qualquer que seja o tamanho do ficheiro (REQ-VID-CARREG-042).
const PART_SIZE = 8 * 1024 * 1024;
const UPLOAD_OPTIONS = { partSize: PART_SIZE, queueSize: 2 };

class SizeLimitError extends Error {
  constructor(maxBytes) {
    super(`O ficheiro excede o limite de ${maxBytes} bytes.`);
    this.name = "SizeLimitError";
    this.maxBytes = maxBytes;
  }
}

class IntegrityError extends Error {
  constructor(message) {
    super(message);
    this.name = "IntegrityError";
  }
}

const keyOf = (projectId, fileName, stage = STAGE) => `${projectId}/${stage}/${fileName}`;

/**
 * Envia para o S3 o vídeo recebido em `source` (stream do pedido), sem o guardar em memória.
 * - Conta os bytes e aborta se passarem `maxBytes` (REQ-VID-CARREG-050).
 * - Calcula o SHA-256 durante a receção (REQ-VID-CARREG-054) e os MD5 das partes, para
 *   comparar com o ETag do armazenamento no fim, sem reler o ficheiro.
 * - Se a ligação cair, o limite for ultrapassado ou o ficheiro guardado não for igual ao
 *   recebido, aborta e apaga o que ficou.
 */
async function uploadVideo(userId, projectId, fileName, source, { mimetype, maxBytes }) {
  const bucketName = `user-${userId}`;
  await createBucket(bucketName);

  const key = keyOf(projectId, fileName);
  const hasher = new PartHasher(PART_SIZE);

  const meter = new Transform({
    transform(chunk, _enc, cb) {
      if (hasher.bytes + chunk.length > maxBytes) return cb(new SizeLimitError(maxBytes));
      hasher.update(chunk);
      cb(null, chunk);
    },
  });

  const managed = s3.upload(
    { Bucket: bucketName, Key: key, Body: meter, ContentType: mimetype },
    UPLOAD_OPTIONS,
  );

  const uploaded = new Promise((resolve, reject) => {
    // pipeline propaga erros e destrói os streams (cliente desligou, limite excedido)
    pipeline(source, meter, (err) => {
      if (err) {
        managed.abort(); // cancela o upload em partes no S3
        reject(err);
      }
    });
    managed.promise().then(resolve, reject);
  });

  try {
    await uploaded;
    const received = hasher.finish();
    if (received.bytes === 0) throw new Error("Ficheiro vazio.");

    // Passo 7 / REQ-VID-CARREG-054: o objeto guardado tem de ser igual ao recebido.
    const head = await s3.headObject({ Bucket: bucketName, Key: key }).promise();
    if (head.ContentLength !== received.bytes) {
      throw new IntegrityError(
        `Tamanho guardado (${head.ContentLength}) diferente do recebido (${received.bytes}).`,
      );
    }
    if (!etagMatches(head.ETag, received)) {
      throw new IntegrityError(
        `Checksum do armazenamento (${head.ETag}) diferente do calculado na receção.`,
      );
    }

    return {
      fileName,
      stage: STAGE,
      key,
      size: received.bytes,
      sha256: received.sha256,
      etag: head.ETag,
    };
  } catch (error) {
    // Nada de vídeos parciais (REQ-VID-CARREG-047): apaga o objeto, se chegou a existir.
    await s3
      .deleteObject({ Bucket: bucketName, Key: key })
      .promise()
      .catch(() => {});
    console.error("Erro ao enviar vídeo:", error.message);
    throw error;
  }
}

module.exports = {
  uploadVideo,
  SizeLimitError,
  IntegrityError,
  STAGE,
  LEGACY_TMP_STAGE,
  EXT_BY_MIME,
  VIDEO_FILE_NAME,
  PART_SIZE,
  keyOf,
};
