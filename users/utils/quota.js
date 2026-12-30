const maxFreeDailyOps = Number(process.env.FREE_DAILY_OP || 5);

function canProcess(profile, used, requested) {
  if (!Number.isSafeInteger(requested) || requested < 0) return false;
  if (requested === 0 || profile === "premium") return true;
  return profile === "free" && requested <= maxFreeDailyOps - used;
}

module.exports = { canProcess, maxFreeDailyOps };
