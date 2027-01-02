# Telegram Recap

[Open your recap](https://telegram.addefan.ru/en/) · [Export guide](https://telegram.addefan.ru/en/guide/) · [На русском](README.ru.md)

Who usually started the conversation? How quickly did each of you reply? Turn a one-to-one Telegram chat into an interactive report and a set of stories. You can save the report as a standalone HTML file or download individual cards as PNGs.

[Try the demo](https://telegram.addefan.ru/en/?demo=1) with a fictional chat.

Use **RU** in the header to switch to Russian and **EN** to return to English. You can switch languages while viewing your recap. The report and story captions change language without reopening your archive.

## Export a Telegram chat

1. Open a private conversation in [Telegram Desktop](https://desktop.telegram.org/). Choose **⋮ → Export chat history**.
2. Select **January 1 through December 31** for the calendar year you want to review.
3. Under media, check every box except **Files**. Select **Machine-readable JSON** and click **Export**.
4. For sticker previews and custom reactions, zip the entire export folder. Keep `result.json` and the media folders together. For the numbers alone, you can use `result.json` directly.
5. Drop the ZIP or JSON file onto [Telegram Recap](https://telegram.addefan.ru/en/) or click **Open export** to choose it.

Use one chat with messages from both people. Group chats, channels, full account exports and HTML exports are unsupported. The limit for `result.json` is 64 MiB after decompression. If yours is larger, export a shorter period.

## Explore your recap

- If the export spans several years, choose a year or **All time** from the menu at the top.
- Compare who started more conversations, who wrote first each day and how many messages each person sent. Pick a response time of one minute, five minutes or one hour to see the share of replies within that interval.
- Select a month, weekday or hour on the chart to see each person’s count. The calendar shows your longest streak.
- Select **Watch stories**. Swipe or use the arrow keys to move between cards. Choose **Add music** to play a track from your device or **PNG** to save the current card at 1080 × 1920.
- Choose **Download recap** to save the selected period as an offline HTML report. Choose **Another chat** to start over.

## Privacy

Your browser reads the archive and calculates the recap on your device. It keeps the imported conversation in memory while you explore the report. Reload the page or choose another chat to clear it.

The public home page and guide use Yandex Metrica to count visits and identify traffic sources. The counter runs in a sandboxed frame with Session Replay disabled. It receives the public page URL, campaign tags and the referring site's origin when available. It cannot read your archive or report. The offline app and downloaded reports contain no counter.

Metrica is on by default. To turn it off, open **Privacy** in the footer and uncheck **Allow Yandex Metrica**. The counter stops immediately. If your browser allows local storage, it remembers your choice across tabs and visits. Turning it off cannot undo a visit already counted.

Review the report before sharing. The downloaded HTML includes both names, statistics and available previews. It leaves out message text, the original archive and your music. The website URL opens the app without your personal results.

## How totals are calculated

- Each dated message counts once, including messages with attachments. Service events are skipped. A streak counts consecutive calendar days with at least one message from either person.
- Reply time runs from one person’s last message to the other person’s first response. A gap longer than six hours starts a new conversation and is excluded from the median. A dash means there were no qualifying replies.
- Each person’s ranking shows the reactions they added. Reactions with an unknown author contribute only to the overall total.
- With a ZIP, the app compares sticker files by content. When only emoji labels are available, different stickers with the same emoji share a ranking entry.

## Build and test

Development requires Node.js 22.12 or later and Python 3.10 or later.

```sh
npm ci
npm run check
```

`npm run check` verifies formatting, runs ESLint, builds both editions and runs the tests. Edit the source files and use `npm run build` to rebuild without running the checks.

- Start at `src/js/app.js`. The `src/js/data/` modules read exports and calculate statistics. Report components live in `src/js/ui/` and the story player and canvas renderer in `src/js/stories/`.
- `src/css/style.css` imports the component styles. The guide has a separate entry point at `src/css/guide.css`. Both use the palette in `src/css/theme.css`.
- `tools/bundle.js` bundles the ES modules and styles with esbuild. Then `build.py` embeds them in HTML and writes `dist/` and `pages/`.

Use `npm run format` to apply Prettier and `npm run lint` to check JavaScript. After building, run `npm run test:browser` to open local files in Chrome with networking disabled. These tests cover the story player, PNG downloads and reopening a saved report. Set `CHROME_PATH` to the browser executable if Chrome is installed in a nonstandard location.

For offline use, open `dist/en/index.html` in English or `dist/index.html` in Russian. Each file works on its own. Keep private exports and saved reports outside the repository.

On pushes to `main`, GitHub Actions publishes the separate `pages/` build to GitHub Pages. It includes the [home page](https://telegram.addefan.ru/en/), [export guide and FAQ](https://telegram.addefan.ru/en/guide/) and [social preview](assets/social/recap-en.png) in both languages, plus the sitemap and crawler files. IndexNow receives only the four public page URLs. Personal reports stay on your device.

### Yandex Metrica goals

In the site's counter settings, open **Goals → Add goal**. For each action you want to measure, create a [conversion goal](https://yandex.ru/support/metrica/en/general/goal-js-event) with an exact match for the ID below.

| ID | When the goal fires |
| --- | --- |
| `demo_open` | The demo report opens |
| `export_guide` | The export instructions open in a dialog or on the guide page |
| `archive_loaded` | A report is ready from an imported JSON or ZIP file |
| `archive_error` | The import fails |
| `stories_open` | The first card appears when the story viewer opens |
| `stories_complete` | Every card has appeared at least once in a single viewing session |
| `png_download` | A PNG card download starts |
| `recap_download` | An HTML report download starts |
| `music_added` | A newly selected track starts playing for the first time |
| `language_change` | The visitor switches languages |

The site sends only the event ID to `reachGoal`. Goals contain no names, chat content, filenames or error messages. Download events cannot confirm that a file was saved.

## License

The original Telegram Recap code and documentation are licensed under the [GNU Affero General Public License, version 3 only](LICENSE) (`AGPL-3.0-only`). You can use the project commercially and make private changes.

If you distribute a modified version, keep the copyright and license notices, describe and date your changes, and provide the corresponding source under AGPLv3. If people use your modified version over a network, give them a prominent link to download its source code free of charge.

### Third-party assets

Third-party assets retain their own terms. [Onest](assets/fonts/Onest.license) and [Unbounded](assets/fonts/Unbounded.license) use the SIL Open Font License 1.1. See [animated emoji sources](assets/reactions/README.md) for the bundled Telegram reactions.
