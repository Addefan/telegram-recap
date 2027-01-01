"""Public metadata. Only static pages have canonical URLs."""
from html import escape
import json

ROOT = 'https://telegram.addefan.ru/'
REPOSITORY = 'https://github.com/Addefan/telegram-recap'
INDEX_KEY = '0d7d98de5a10cdc89791d1f49990870f'  # Public IndexNow domain proof
HOMES = {'ru': ROOT, 'en': ROOT + 'en/'}
GUIDES = {lang: home + 'guide/' for lang, home in HOMES.items()}
PUBLIC_URLS = [url for lang in HOMES for url in (HOMES[lang], GUIDES[lang])]
COPY = {
    'ru': {
        'locale': 'ru_RU',
        'title': 'Telegram Recap — итоги года и статистика переписки в Telegram',
        'description': ('Узнайте, кто чаще писал первым, сколько сообщений отправил каждый и как быстро вы отвечали. '
                        'Откройте JSON или ZIP в браузере. Переписка останется на устройстве.'),
        'guide_title': 'Как экспортировать чат из Telegram для итогов года — Telegram Recap',
        'guide_description': ('Как выгрузить личную переписку из Telegram Desktop в JSON, выбрать медиа и собрать ZIP '
                              'со стикерами. Что учитывает статистика и как сохранить сторис.'),
        'features': ['Статистика личного чата по участникам', 'Медиана времени ответа', 'Любимые реакции',
                     'Сторис в PNG', 'Сохранение отчёта в HTML'],
        'alt': 'Telegram Recap — Итоги переписки. Звезда и облачко сообщения дают друг другу пять.',
    },
    'en': {
        'locale': 'en_US',
        'title': 'Telegram Recap — Your year in chat stats and stories',
        'description': ('See who texted first, how many messages each of you sent and how fast you replied. '
                        'Open a Telegram JSON or ZIP export. Your chat stays on your device.'),
        'guide_title': 'How to export a chat from Telegram Desktop — Telegram Recap',
        'guide_description': ('Export a private chat from Telegram Desktop as JSON, choose media and create a ZIP for '
                              'sticker previews. Learn how to read your stats and save your stories.'),
        'features': ['Message counts by person', 'Median reply time', 'Favorite reactions',
                     'Downloadable PNG stories', 'Offline HTML reports'],
        'alt': 'Telegram Recap — Your year in chat. A star and a chat bubble high-five each other.',
    },
}


def alternates(urls):
    return {**urls, 'x-default': urls['ru']}


def page_data(guide=False, lang='ru'):
    copy = COPY[lang]
    urls = GUIDES if guide else HOMES
    url = urls[lang]
    home = HOMES[lang]
    image = ROOT + f'recap-{lang}.png'
    title = copy['guide_title' if guide else 'title']
    description = copy['guide_description' if guide else 'description']
    site = {'@type': 'WebSite', '@id': ROOT + '#website', 'url': ROOT, 'name': 'Telegram Recap',
            'inLanguage': list(HOMES)}
    app = {'@type': 'WebApplication', '@id': home + '#app', 'url': home, 'name': 'Telegram Recap',
           'description': copy['description'], 'image': image, 'inLanguage': lang,
           'applicationCategory': 'UtilitiesApplication', 'operatingSystem': 'Any',
           'browserRequirements': 'JavaScript', 'isAccessibleForFree': True,
           'author': {'@type': 'Person', 'name': 'Addefan', 'url': 'https://github.com/Addefan'},
           'license': REPOSITORY + '/blob/main/LICENSE', 'sameAs': REPOSITORY,
           'featureList': copy['features'],
           'offers': {'@type': 'Offer', 'price': 0, 'priceCurrency': 'RUB'}}
    page = {'@type': 'WebPage', '@id': url + '#page', 'url': url, 'name': title, 'description': description,
            'image': image, 'inLanguage': lang, 'isPartOf': {'@id': site['@id']},
            'about' if guide else 'mainEntity': {'@id': app['@id']}}
    schema = {'@context': 'https://schema.org', '@graph': [site, app, page]}
    tags = {
        'description': description, 'robots': 'index,follow,max-image-preview:large',
        'og:type': 'website', 'og:site_name': 'Telegram Recap', 'og:locale': copy['locale'],
        'og:locale:alternate': COPY['ru' if lang == 'en' else 'en']['locale'],
        'og:url': url, 'og:title': title, 'og:description': description,
        'og:image': image, 'og:image:secure_url': image, 'og:image:type': 'image/png',
        'og:image:width': '1200', 'og:image:height': '630', 'og:image:alt': copy['alt'],
        'twitter:card': 'summary_large_image', 'twitter:title': title,
        'twitter:description': description, 'twitter:image': image, 'twitter:image:alt': copy['alt']
    }
    return {'title': title, 'url': url, 'tags': tags, 'schema': schema}


def metadata(guide=False, lang='ru'):
    data = page_data(guide, lang)
    urls = GUIDES if guide else HOMES
    lines = [f'<title>{escape(data["title"])}</title>', f'<link rel="canonical" href="{data["url"]}">']
    for code, href in alternates(urls).items():
        lines.append(f'<link rel="alternate" hreflang="{code}" href="{href}">')
    for name, value in data['tags'].items():
        attr = 'property' if name.startswith('og:') else 'name'
        lines.append(f'<meta {attr}="{name}" content="{escape(value)}">')
    lines.append('<script type="application/ld+json">' + json.dumps(data['schema'], ensure_ascii=False) + '</script>')
    return '\n'.join(lines)


def sitemap():
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for url in PUBLIC_URLS:
        urls = HOMES if url in HOMES.values() else GUIDES
        lines.append(f'  <url><loc>{url}</loc>')
        for code, href in alternates(urls).items():
            lines.append(f'    <xhtml:link rel="alternate" hreflang="{code}" href="{href}"/>')
        lines.append('  </url>')
    lines.append('</urlset>')
    return '\n'.join(lines) + '\n'


def search_files():
    return {
        INDEX_KEY + '.txt': INDEX_KEY + '\n',
        'robots.txt': f'User-agent: *\nAllow: /\n\nSitemap: {ROOT}sitemap.xml\n',
        'sitemap.xml': sitemap(),
        'llms.txt': f'''# Telegram Recap

> Бесплатное веб-приложение для статистики личной переписки в Telegram. Интерфейс доступен на русском и английском. Независимый проект Addefan.
> A free app for exploring a one-on-one Telegram chat, available in English and Russian. An independent project by Addefan.

## Русская версия

- [Собрать итоги переписки]({HOMES["ru"]}) — сообщения каждого участника, время ответа, дни на связи, реакции, стикеры и сторис.
- [Экспорт из Telegram Desktop и ответы на вопросы]({GUIDES["ru"]}) — выбор периода, формат JSON, подготовка ZIP и расчёт статистики.
- [Исходный код и документация]({REPOSITORY}/blob/main/README.ru.md) — AGPL-3.0-only.

Браузер обрабатывает один result.json или ZIP с экспортом чата, в котором писали оба собеседника. Для превью стикеров и собственных эмодзи нужны файлы медиа из ZIP. Группы, каналы, HTML и полный экспорт аккаунта не поддерживаются.

Медиана времени ответа учитывает интервал от последнего сообщения одного участника до первого ответа другого. Паузы дольше шести часов начинают новый разговор.

Переписка не отправляется на сервер. У личного отчёта нет публичной ссылки. Пользователь может сохранить отчёт в HTML и отдельные сторис в PNG.

## English version

- [Create your Telegram recap]({HOMES["en"]}) — message counts by person, reply times, active days, reactions, stickers and stories.
- [Telegram Desktop export guide and FAQ]({GUIDES["en"]}) — how to choose a date range, export JSON, create a ZIP and interpret the results.
- [Source code and documentation]({REPOSITORY}) — AGPL-3.0-only.

Open a result.json file or ZIP archive of a single private chat with messages from both people. Sticker and custom emoji previews need the media files in the ZIP. Group chats, channels, HTML and full account exports are unsupported.

Median reply time measures the gap from one person's last message to the other person's first reply. A gap longer than six hours starts a new conversation and is excluded from the median.

Your browser processes the chat on your device. The app never sends the chat to a server. Personal reports have no public URL. Save your report as an offline HTML file or individual stories as PNG images.
'''
    }
