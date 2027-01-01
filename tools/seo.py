"""Public metadata. Only static pages have canonical URLs."""
from html import escape
import json

ROOT = 'https://telegram.addefan.ru/'
REPOSITORY = 'https://github.com/Addefan/telegram-recap'
GUIDE = ROOT + 'guide/'
INDEX_KEY = '0d7d98de5a10cdc89791d1f49990870f'  # Public IndexNow domain proof
IMAGE = ROOT + 'recap-ru.png'
ALT = 'Telegram Recap — Итоги переписки. Звезда и облачко сообщения дают друг другу пять.'
TITLE = 'Telegram Recap — итоги года и статистика переписки в Telegram'
DESCRIPTION = ('Узнайте, кто чаще писал первым, сколько сообщений отправил каждый и как быстро вы отвечали. '
               'Откройте JSON или ZIP в браузере. Переписка останется на устройстве.')
GUIDE_TITLE = 'Как экспортировать чат из Telegram для итогов года — Telegram Recap'
GUIDE_DESCRIPTION = ('Как выгрузить личную переписку из Telegram Desktop в JSON, выбрать медиа и собрать ZIP '
                     'со стикерами. Что учитывает статистика и как сохранить сторис.')


def metadata(guide=False):
    title, description, url = (GUIDE_TITLE, GUIDE_DESCRIPTION, GUIDE) if guide else (TITLE, DESCRIPTION, ROOT)
    site = {'@type': 'WebSite', '@id': ROOT + '#website', 'url': ROOT, 'name': 'Telegram Recap',
            'inLanguage': 'ru'}
    app = {'@type': 'WebApplication', '@id': ROOT + '#app', 'url': ROOT, 'name': 'Telegram Recap',
           'description': DESCRIPTION, 'image': IMAGE, 'inLanguage': 'ru',
           'applicationCategory': 'UtilitiesApplication', 'operatingSystem': 'Any',
           'browserRequirements': 'JavaScript', 'isAccessibleForFree': True,
           'author': {'@type': 'Person', 'name': 'Addefan', 'url': 'https://github.com/Addefan'},
           'license': REPOSITORY + '/blob/main/LICENSE', 'sameAs': REPOSITORY,
           'featureList': ['Статистика личного чата по участникам', 'Медиана времени ответа',
                           'Любимые реакции', 'Сторис в PNG', 'Сохранение отчёта в HTML'],
           'offers': {'@type': 'Offer', 'price': 0, 'priceCurrency': 'RUB'}}
    page = {'@type': 'WebPage', '@id': url + '#page', 'url': url, 'name': title, 'description': description,
            'image': IMAGE, 'inLanguage': 'ru', 'isPartOf': {'@id': site['@id']},
            'about' if guide else 'mainEntity': {'@id': app['@id']}}
    schema = {'@context': 'https://schema.org', '@graph': [site, app, page]}
    tags = {
        'description': description, 'robots': 'index,follow,max-image-preview:large',
        'og:type': 'website', 'og:site_name': 'Telegram Recap', 'og:locale': 'ru_RU',
        'og:url': url, 'og:title': title, 'og:description': description,
        'og:image': IMAGE, 'og:image:secure_url': IMAGE, 'og:image:type': 'image/png',
        'og:image:width': '1200', 'og:image:height': '630', 'og:image:alt': ALT,
        'twitter:card': 'summary_large_image', 'twitter:title': title,
        'twitter:description': description, 'twitter:image': IMAGE, 'twitter:image:alt': ALT
    }
    lines = [f'<title>{escape(title)}</title>', f'<link rel="canonical" href="{url}">']
    for name, value in tags.items():
        attr = 'property' if name.startswith('og:') else 'name'
        lines.append(f'<meta {attr}="{name}" content="{escape(value)}">')
    lines.append('<script type="application/ld+json">' + json.dumps(schema, ensure_ascii=False) + '</script>')
    return '\n'.join(lines)


def search_files():
    return {
        INDEX_KEY + '.txt': INDEX_KEY + '\n',
        'robots.txt': f'User-agent: *\nAllow: /\n\nSitemap: {ROOT}sitemap.xml\n',
        'sitemap.xml': f'''<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>{ROOT}</loc></url>
  <url><loc>{GUIDE}</loc></url>
</urlset>
''',
        'llms.txt': f'''# Telegram Recap

> Бесплатное веб-приложение на русском языке для статистики одного личного диалога в Telegram. Независимый проект Addefan.

## Страницы

- [Собрать итоги переписки]({ROOT}): сообщения каждого участника, время ответа, дни на связи, реакции, стикеры и сторис.
- [Экспорт из Telegram Desktop и ответы на вопросы]({GUIDE}): выбор периода, формат JSON, подготовка ZIP и расчёт статистики.
- [Исходный код и документация]({REPOSITORY}): AGPL-3.0-only.

## Данные и конфиденциальность

Браузер обрабатывает один result.json или ZIP с экспортом чата, в котором писали оба собеседника. Для превью стикеров и собственных эмодзи нужны файлы медиа из ZIP. Группы, каналы, HTML и полный экспорт аккаунта не поддерживаются.

Медиана времени ответа учитывает интервал от последнего сообщения одного участника до первого ответа другого. Паузы дольше шести часов начинают новый разговор.

Переписка не отправляется на сервер. У личного отчёта нет публичной ссылки. Пользователь может сохранить отчёт в HTML и отдельные сторис в PNG.
'''
    }
