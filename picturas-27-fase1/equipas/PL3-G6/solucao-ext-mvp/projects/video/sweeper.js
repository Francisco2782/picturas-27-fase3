// UC-VID-002, REQ-VID-CARREG-048: limpeza dos carregamentos abandonados (alvo MVP ≤ 1 h).
// Se o serviço cair a meio de um carregamento, o código que apaga o ficheiro parcial não
// chega a correr. Cada carregamento em curso atualiza o seu registo a cada minuto; um
// registo parado há mais de VIDEO_UPLOAD_IDLE_MIN minutos é considerado abandonado: o
// ficheiro é apagado do armazenamento e a reserva de espaço desaparece com o registo.

const IDLE_MIN = Number(process.env.VIDEO_UPLOAD_IDLE_MIN) || 15;
const EVERY_MIN = Number(process.env.VIDEO_SWEEP_EVERY_MIN) || 10;

async function sweepOnce({ VideoUpload, deleteVideo }, now = Date.now()) {
  const stale = await VideoUpload.find({
    lastActivity: { $lt: new Date(now - IDLE_MIN * 60_000) },
  }).lean();

  let removed = 0;
  for (const u of stale) {
    // o objeto pode nunca ter chegado a ser criado; não faz mal
    await deleteVideo(u.owner_id, u.project_id, u.file_name).catch(() => {});
    await VideoUpload.deleteOne({ _id: u._id });
    removed++;
  }
  return removed;
}

function startSweeper(deps) {
  const run = () =>
    sweepOnce(deps)
      .then((n) => n && console.log(`[VIDEO] ${n} carregamento(s) abandonado(s) removido(s)`))
      .catch((e) => console.error("[VIDEO] erro na limpeza:", e.message));
  setTimeout(run, 60_000).unref();
  setInterval(run, EVERY_MIN * 60_000).unref();
}

module.exports = { sweepOnce, startSweeper, IDLE_MIN, EVERY_MIN };
