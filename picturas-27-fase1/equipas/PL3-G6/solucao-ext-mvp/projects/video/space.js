// UC-VID-002: espaço de vídeos do dono do projeto (RN5, RN8) e reserva (RN13).
//
//   usado     = soma do tamanho dos vídeos registados em todos os projetos do dono
//   reservado = soma das reservas dos carregamentos em curso do dono
//   disponível = limite do plano - usado - reservado
//
// Os modelos são injetáveis para os testes.

function makeSpace({ ProjectModel, VideoUpload, toObjectId }) {
  async function usedBytes(ownerId) {
    const oid = toObjectId(ownerId);
    if (!oid) return 0;
    const [row] = await ProjectModel.aggregate([
      { $match: { user_id: oid } },
      { $unwind: "$videos" },
      { $group: { _id: null, total: { $sum: "$videos.size" } } },
    ]);
    return row ? row.total : 0;
  }

  async function reservedBytes(ownerId, filter = {}) {
    const [row] = await VideoUpload.aggregate([
      { $match: { owner_id: String(ownerId), reserved: true, ...filter } },
      { $group: { _id: null, total: { $sum: "$bytes" } } },
    ]);
    return row ? row.total : 0;
  }

  // REQ-VID-CARREG-004: espaço apresentado na área de carregamento
  async function usage(ownerId, limits) {
    const [used, reserved] = await Promise.all([usedBytes(ownerId), reservedBytes(ownerId)]);
    return {
      spaceBytes: limits.spaceBytes,
      usedBytes: used,
      reservedBytes: reserved,
      availableBytes: Math.max(0, limits.spaceBytes - used - reserved),
    };
  }

  // REQ-VID-CARREG-058: reserva o espaço do ficheiro (passo 5).
  // A reserva é gravada primeiro e só depois se verifica se cabe, contando apenas as
  // reservas feitas antes desta. Assim, de dois carregamentos simultâneos que já não
  // cabem os dois, o primeiro a reservar passa e o segundo é rejeitado (E5).
  // Devolve { ok: true } ou { ok: false, availableBytes } (e, nesse caso, liberta a reserva).
  async function reserve(recordId, ownerId, bytes, limits) {
    const reservedAt = new Date();
    await VideoUpload.updateOne(
      { _id: recordId },
      { $set: { bytes, reserved: true, reservedAt, lastActivity: reservedAt } },
    ).exec();

    const [used, before] = await Promise.all([
      usedBytes(ownerId),
      reservedBytes(ownerId, {
        _id: { $ne: recordId },
        $or: [
          { reservedAt: { $lt: reservedAt } },
          { reservedAt: reservedAt, _id: { $lt: recordId } },
        ],
      }),
    ]);

    const availableBytes = limits.spaceBytes - used - before;
    if (bytes > availableBytes) {
      await release(recordId);
      return { ok: false, availableBytes };
    }
    return { ok: true, availableBytes };
  }

  // REQ-VID-CARREG-060: liberta a reserva (cancelado, interrompido ou rejeitado)
  function release(recordId) {
    return VideoUpload.updateOne(
      { _id: recordId },
      { $set: { reserved: false, bytes: 0 } },
    ).exec();
  }

  return { usedBytes, reservedBytes, usage, reserve, release };
}

module.exports = { makeSpace };
