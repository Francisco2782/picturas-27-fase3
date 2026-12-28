const fs = require("node:fs/promises");
const path = require("node:path");

// Only UUID-named MP4s in the output stage are eligible for compensation.
const entryPattern = /^([a-f0-9]{24})_([a-f0-9]{24})_([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.mp4)$/i;

function videoResultStorage({ dir, create, find, remove, warn = console.warn }) {
  let scanning = false;

  async function reconcile(entry) {
    const [, user, project, key] = entryPattern.exec(entry);
    // A lost acknowledgement can leave a committed result. Never use the
    // source ID or display name here, since multiple results may share both.
    const stored = await find(user, project, key);
    if (!stored) await remove(user, project, "out", key);
    return stored;
  }

  async function save(result) {
    const entry = `${result.user_id}_${result.project_id}_${result.img_key}`;
    try {
      return await create(result);
    } catch (writeError) {
      if (!entryPattern.test(entry)) {
        warn("[video-result] Unexpected output key, skipped cleanup");
        throw writeError;
      }
      try {
        const stored = await reconcile(entry);
        if (stored) return stored;
      } catch {
        // Keep the retry outside the operation directory, which the reply
        // handler removes on failure. No tokens or signed URLs are stored.
        try {
          await fs.mkdir(dir, { recursive: true });
          await fs.writeFile(path.join(dir, entry), "");
          warn("[video-result] Deferred output cleanup", entry);
        } catch {
          warn("[video-result] Could not schedule output cleanup", entry);
        }
      }
      throw writeError;
    }
  }

  async function retry() {
    if (scanning) return;
    scanning = true;
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile() || !entryPattern.test(entry.name)) continue;
        try {
          await reconcile(entry.name);
          await fs.unlink(path.join(dir, entry.name));
        } catch {
          warn("[video-result] Output cleanup still pending", entry.name);
        }
      }
    } catch (error) {
      if (error.code !== "ENOENT") warn("[video-result] Could not scan cleanup directory", error.code);
    } finally {
      scanning = false;
    }
  }

  return { save, retry };
}

module.exports = { videoResultStorage };
