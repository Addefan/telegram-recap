// Synthetic events only. Both real files and demo data use the same aggregation path.
export function sampleChat(lang = "ru") {
  const people = lang === "en" ? ["Anna", "Mike"] : ["Аня", "Миша"];
  const messages = [];
  let seed = 752;
  const rand = (n) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * n);
  };
  const emoji = ["❤️", "😁", "👀", "😭", "🔥", "👍"];
  for (let d = 0; d < 365; d++) {
    if ((d < 215 || d > 235) && rand(100) < 34) continue;
    let ms = Date.UTC(2026, 0, d + 1, 8 + rand(14), rand(60));
    let who = rand(2);
    const count = 2 + rand(d === 221 ? 90 : 28) + (d === 221 ? 70 : 0);
    for (let i = 0; i < count; i++) {
      if (rand(100) < (who === 0 ? 52 : 74)) who = 1 - who;
      ms += (rand(88) + (rand(7) ? 2 : rand(800))) * 1000;
      const row = {
        type: "message",
        from: people[who],
        date: new Date(ms).toISOString().slice(0, 19),
      };
      const k = rand(100);
      if (k < 3) row.photo = true;
      else if (k < 7) {
        Object.assign(row, {
          media_type: "sticker",
          sticker_emoji: ["🐸", "🫠", "🤝", "🐸", "🥲"][rand(5)],
        });
      } else if (k < 10) {
        Object.assign(row, { media_type: "voice_message", duration_seconds: 2 + rand(45) });
      } else if (k < 13) row.media_type = ["video_file", "video_message", "animation"][rand(3)];
      if (rand(8) === 0) {
        row.reactions = [
          { emoji: emoji[(rand(5) + who) % 6], count: 1, recent: [{ from: people[1 - who] }] },
        ];
      }
      messages.push(row);
    }
  }
  return { type: "personal_chat", messages };
}
