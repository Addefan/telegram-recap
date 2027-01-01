# Telegram Recap

[Open your recap](https://telegram.addefan.ru/) · [Export guide](https://telegram.addefan.ru/guide/) · [На русском](README.ru.md)

Who usually started the conversation? How quickly did each of you reply? Turn a one-to-one Telegram chat into an interactive report and a set of stories. You can save the report as a standalone HTML file or download individual cards as PNGs.

[Try the demo](https://telegram.addefan.ru/?demo=1) with a fictional chat. The interface and story captions are in Russian.

## Export a Telegram chat

1. Open a private conversation in [Telegram Desktop](https://desktop.telegram.org/). Choose **⋮ → Export chat history**.
2. Select **January 1 through December 31** for the calendar year you want to review.
3. Under media, check every box except **Files**. Select **Machine-readable JSON** and click **Export**.
4. For sticker previews and custom reactions, zip the entire export folder. Keep `result.json` and the media folders together. For the numbers alone, you can use `result.json` directly.
5. Drop the ZIP or JSON file onto [Telegram Recap](https://telegram.addefan.ru/) or click **Загрузить экспорт** to choose it.

Use one chat with messages from both people. Group chats, channels, full account exports and HTML exports are unsupported. The limit for `result.json` is 64 MiB after decompression. If yours is larger, export a shorter period.

## Explore your recap

- If the export spans several years, use the menu at the top to switch between a year and the full history.
- Compare who started more conversations, who wrote first each day and how many messages each person sent. Pick a response time of one minute, five minutes or one hour to see the share of replies within that interval.
- Select a month, weekday or hour on the chart to see each person’s count. The calendar shows your longest streak.
- Open **Смотреть сторис** to watch the stories. Swipe or use the arrow keys to move between cards. Choose **Своя музыка** to play a local track or **PNG** to save the current card at 1080 × 1920.
- Choose **Скачать итоги** to save the selected period as an offline HTML report. Choose **Другой чат** to start over.

## Privacy

Your browser reads the archive and calculates the recap on your device. The app has no analytics or ads. It keeps the imported conversation in memory while you explore the report. Reload the page or choose another chat to clear it.

Review the report before sharing. The downloaded HTML includes both names, statistics and available previews. It leaves out message text, the original archive and your music. The website URL opens the app without your personal results.

## How totals are calculated

- Each dated message counts once, including messages with attachments. Service events are skipped. A streak counts consecutive calendar days with at least one message from either person.
- Reply time runs from one person’s last message to the other person’s first response. A gap longer than six hours starts a new conversation and is excluded from the median. A dash means there were no qualifying replies.
- Each person’s ranking shows the reactions they added. Reactions with an unknown author contribute only to the overall total.
- With a ZIP, the app compares sticker files by content. When only emoji labels are available, different stickers with the same emoji share a ranking entry.

## Build and test

Use Python 3.10+ and Node.js 22+. No npm packages are required.

```sh
python3 build.py
node --test tests/*.test.cjs
```

Open `dist/index.html` in your browser to use the app offline. Keep private exports and saved reports outside the repository. GitHub Actions publishes the site to GitHub Pages on pushes to `main`.

The separate `pages/` build includes the [home page](https://telegram.addefan.ru/), [export guide and FAQ](https://telegram.addefan.ru/guide/), [social preview](assets/social/recap-ru.png), sitemap and crawler files. After deployment, GitHub Actions notifies IndexNow of the two public pages only. Personal reports stay on the user's device.

## License

The original Telegram Recap code and documentation are licensed under the [GNU Affero General Public License, version 3 only](LICENSE) (`AGPL-3.0-only`). You can use the project commercially and make private changes.

If you distribute a modified version, keep the copyright and license notices, describe and date your changes, and provide the corresponding source under AGPLv3. If people use your modified version over a network, give them a prominent link to download its source code free of charge.

### Third-party assets

Third-party assets retain their own terms. [Onest](assets/fonts/Onest.license) and [Unbounded](assets/fonts/Unbounded.license) use the SIL Open Font License 1.1. See [animated emoji sources](assets/reactions/README.md) for the bundled Telegram reactions.
