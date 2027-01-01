# Standard emoji

The standard emoji animations come from Telegram's Animated Emoji pack, via [Telemoji](https://github.com/saeedtahmtan/telemoji). The source WebP animations are under `webp/animated/` in that repository.

| Local sheet | Source | SHA-256 of source |
| --- | --- | --- |
| heart.webp | U+2764_1.webp | 38376098a58c7cd2449d801c18357624cd0bbe27615d168424f5d89ef66a8823 |
| smile.webp | U+1F601_1.webp | 179a36f69e8b46e5b2c81adb1f66ec6167ac5be3af5aa257c5749ed44ed233c7 |
| tears.webp | U+1F62D_1.webp | 24546b41f9109126ce3f7abd8f7007e7f84b600de9c1f7aadefc9aaa353a81b6 |
| eyes.webp | U+1F440_1.webp | 9adda0f73918f738f75d74e3a2226049709657ae177803c986e63fcf01799658 |

Each sheet contains 90 evenly timed 128 × 128 frames in a 10 × 9 grid. The reader preserves the 2896 ms cycle. All sheets are embedded at build time. Custom reactions come from the supplied Telegram export.
