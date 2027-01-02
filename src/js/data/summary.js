import { parseTelegramExport } from "./parser.js";
import { loadPreviews } from "./previews.js";

const replyLimits = [60, 300, 3600];
const waveformWidth = 64;

function waveform(durations) {
  const stride = Math.max(1, Math.ceil(durations.length / waveformWidth));
  const bars = [];
  for (let i = 0; i < durations.length; i += stride) {
    bars.push(Math.max(...durations.slice(i, i + stride)));
  }
  return bars;
}

// Discard per-message samples, file paths and identifiers before saving a report.
export async function summarize(source, period, lang) {
  const stats = parseTelegramExport(source, period, lang);
  await loadPreviews(source, stats);
  stats.replyCounts = stats.replySamples.map((samples) => samples.length);
  stats.speed = replyLimits.map((limit) =>
    stats.replySamples.map((samples) =>
      samples.reduce((count, seconds) => count + (seconds <= limit), 0),
    ),
  );
  stats.knownVoice = stats.voiceDurations.length;
  stats.voiceBars = waveform(stats.voiceDurations);
  stats.topStickers = stats.topStickers.map(({ preview, count, label, counts }) => ({
    label,
    count,
    counts,
    preview,
  }));
  stats.ranks = stats.ranks.map((rank) =>
    rank.map(({ emoji, count, key, preview }) => ({
      emoji,
      count,
      key: !!key,
      preview,
    })),
  );
  for (const key of [
    "replySamples",
    "replies",
    "replyByAuthor",
    "topReactions",
    "voiceDurations",
    "days",
  ]) {
    delete stats[key];
  }
  return stats;
}
