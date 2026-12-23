const crypto = require("crypto");

// UC-VID-002, passo 7 / REQ-VID-CARREG-054: o hash do ficheiro guardado tem de ser
// igual ao calculado durante a receção, verificado pelo checksum do próprio
// armazenamento (sem voltar a ler o ficheiro).
//
// O S3 (e o SeaweedFS, que segue a mesma regra) devolve como ETag:
//   - envio numa só parte: MD5 do ficheiro;
//   - envio em partes: MD5 da concatenação dos MD5 de cada parte, seguido de "-<n.º de partes>".
// Este objeto calcula, durante a receção, o SHA-256 do ficheiro e os MD5 das partes,
// com o mesmo tamanho de parte usado no upload, para depois comparar com o ETag.
class PartHasher {
  constructor(partSize) {
    this.partSize = partSize;
    this.bytes = 0;
    this.sha256 = crypto.createHash("sha256");
    this.whole = crypto.createHash("md5");
    this.partMd5s = [];
    this.part = crypto.createHash("md5");
    this.partBytes = 0;
  }

  update(chunk) {
    this.bytes += chunk.length;
    this.sha256.update(chunk);
    this.whole.update(chunk);

    let offset = 0;
    while (offset < chunk.length) {
      const take = Math.min(this.partSize - this.partBytes, chunk.length - offset);
      this.part.update(chunk.subarray(offset, offset + take));
      this.partBytes += take;
      offset += take;
      if (this.partBytes === this.partSize) {
        this.partMd5s.push(this.part.digest());
        this.part = crypto.createHash("md5");
        this.partBytes = 0;
      }
    }
  }

  finish() {
    if (this.partBytes > 0) this.partMd5s.push(this.part.digest());
    const parts = this.partMd5s;
    const composite =
      crypto.createHash("md5").update(Buffer.concat(parts)).digest("hex") + `-${parts.length}`;
    this.result = {
      bytes: this.bytes,
      sha256: this.sha256.digest("hex"),
      // ETags possíveis, consoante o upload tenha sido feito numa ou em várias partes
      etags: [this.whole.digest("hex"), composite],
    };
    return this.result;
  }
}

// true se o ETag devolvido pelo armazenamento corresponde aos bytes recebidos
function etagMatches(etag, result) {
  const clean = String(etag || "").replace(/"/g, "").toLowerCase();
  return result.etags.includes(clean);
}

module.exports = { PartHasher, etagMatches };
