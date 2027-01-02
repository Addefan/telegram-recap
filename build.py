"""Build the standalone reader for offline use and GitHub Pages. Only explicitly listed, non-chat assets are bundled."""
import base64
from hashlib import sha256
from html import escape
import json
from pathlib import Path
import re
import subprocess
import shutil

from tools import seo

HERE = Path(__file__).resolve().parent
SRC = HERE / 'src'
ASSETS = HERE / 'assets'
VERIFICATION_FILES = (
    'google0ab8fe0200bd9d89.html',
    'yandex_c27c0c45880b7f08.html',
    'BingSiteAuth.xml',
)


def data(path, mime='image/png'):
    return 'data:' + mime + ';base64,' + base64.b64encode(path.read_bytes()).decode('ascii')


def animations():
    # Keep the original frame range and timing. A joined emoji has several code points.
    bank = {}
    for path in sorted((ASSETS / 'reactions').glob('*.tgs')):
        emoji = ''.join(chr(int(code, 16)) for code in path.stem.split('-'))
        assert emoji not in bank
        bank[emoji] = base64.b64encode(path.read_bytes()).decode('ascii')
    return bank


def fonts():
    for name, weights in [('Onest', '100 900'), ('Unbounded', '200 900')]:
        url = data(ASSETS/'fonts'/f'{name}.woff2', 'font/woff2')
        yield '/*! ' + (ASSETS/'fonts'/f'{name}.license').read_text(encoding='utf-8') + ' */'
        yield f'@font-face{{font-family:{name};font-weight:{weights};font-display:swap;src:url({url}) format("woff2")}}'


def bundle_assets():
    output = subprocess.check_output(['node', 'tools/bundle.js'], cwd=HERE)
    return json.loads(output)


def scripts(bank, code, site_words, web=None):
    vendor = ASSETS / 'vendor'
    license_text = (vendor/'lottie-web.LICENSE').read_text(encoding='utf-8')
    player = (vendor/'lottie_light_canvas.min.js').read_text(encoding='utf-8')
    yield f'<script id="lottie-web">/*! {license_text} */\n{player}</script>'
    embedded = bank if web is None else {}
    yield f'<script id="emoji-bank" type="application/json">{json.dumps(embedded, ensure_ascii=False)}</script>'
    if web is not None:
        # Language changes reuse the same metadata as direct visits to / and /en/.
        pages = {lang: seo.page_data(lang=lang) | {'footer': site_words[lang]} for lang in seo.HOMES}
        page_json = json.dumps(pages, ensure_ascii=False).replace('<', r'\u003c')
        yield f'<script id="page-data" type="application/json">{page_json}</script>'
        # Fixed same-origin files, independent of the chat. Each stays under 2 MB.
        items = list(bank.items())
        for part in range(2):
            name = f'emoji-{part + 1}.js'
            chunk = json.dumps(dict(items[part::2]), ensure_ascii=False)
            (web/name).write_text('Object.assign(window.recapPacks ??= {}, ' + chunk + ');\n', encoding='utf-8')
            yield f'<script data-pack src="@@PREFIX@@{name}"></script>'
    assert '</script' not in code.lower()
    yield f'<script>\n{code}\n</script>'


def translations(prefix=''):
    result = {lang: json.loads((SRC/'locales'/f'{prefix}{lang}.json').read_text(encoding='utf-8'))
              for lang in seo.HOMES}
    assert result['ru'].keys() == result['en'].keys(), 'Mismatched translation keys'
    return result


def switch(lang, guide=False, offline=False):
    other, name = ('en', 'English') if lang == 'ru' else ('ru', 'Русский')
    attrs = f'class="language" lang="{other}" aria-label="{name}" title="{name}"'
    if offline:
        return f'<button type="button" {attrs}>{other.upper()}</button>'
    href = 'en/' if other == 'en' else '../'
    if guide:
        href = '../' + href + 'guide/'
    return f'<a {attrs} hreflang="{other}" href="{href}">{other.upper()}</a>'


def render(template, values, words):
    source = (SRC/template).read_text(encoding='utf-8')
    page = re.sub(r'@@([A-Z]+)@@', lambda m: values[m[1]], source)
    # The initial language is readable without JS. Keep these attributes for
    # switching an open report in memory, even inside a downloaded HTML file.
    page = re.sub(r' data-i18n="(\w+)">', lambda m: m[0] + words[m[1]], page)
    for key, attr in [('label', 'aria-label'), ('title', 'title')]:
        page = re.sub(fr' data-{key}="(\w+)"', lambda m: m[0] + f' {attr}="{escape(words[m[1]])}"', page)
    page = re.sub(r'\{\{(\w+)\}\}', lambda m: words[m[1]], page)
    assert not re.search(r'@@[A-Z]+@@|src="https?:|data:audio/', page)
    return page


def build():
    local, web = HERE/'dist', HERE/'pages'
    web.mkdir(exist_ok=True)
    words, guide_words = translations(), translations('guide-')
    site_words = translations('site-')
    common = {name.upper(): (SRC/f'{name}.html').read_text(encoding='utf-8')
              for name in ['logo', 'symbols', 'report', 'steps']}
    bank = animations()
    bundles = bundle_assets()
    footer = (SRC/'site-footer.html').read_text(encoding='utf-8')
    # Check the stored preference before starting the counter, ahead of the app scripts.
    site = {
        'SITEFOOTER': footer + f'<script data-public>{bundles["visit.js"]}</script>',
        'SITECSS': f'<style data-public>{bundles["footer.css"]}</style>',
    }
    visit_hash = base64.b64encode(sha256(bundles['visit.js'].encode()).digest()).decode('ascii')
    font_css = '\n'.join(fonts()) + '\n'
    icon = data(ASSETS/'art/icon-64.png')
    app = {
        **common, 'LICENSE': (HERE/'LICENSE').read_text(encoding='utf-8'), 'CSS': font_css + bundles['style.css'],
        'HERO': data(ASSETS/'art/hero.png'), 'TOUCH': data(ASSETS/'art/icon-180.png'),
        'TRANSLATIONS': json.dumps(words, ensure_ascii=False).replace('<', r'\u003c'),
    }
    for out in [local, web]:
        public = out == web
        bundle = '\n'.join(scripts(bank, bundles['app.js'], site_words, web if public else None))
        for lang, folder in [('ru', out), ('en', out/'en')]:
            folder.mkdir(parents=True, exist_ok=True)
            prefix = '../' if lang == 'en' else ''
            labels = words[lang] | site_words[lang] if public else words[lang]
            page = render('template.html', {
                **app, 'LANG': lang, 'SWITCH': switch(lang, offline=not public),
                'METADATA': seo.metadata(lang=lang) if public else (
                    f'<title>Telegram Recap · {words[lang]["heading"]}</title>\n<meta name="robots" content="noindex,nofollow">'),
                'SELF': " 'self'" if public else '',
                'FRAMES': "'self'" if public else "'none'",
                **(site if public else {'SITEFOOTER': '', 'SITECSS': ''}),
                'HELP': 'guide/' if public else '#instructions',
                'GUIDELINK': '<a class="guide-link" href="guide/" data-i18n="readMore"></a>' if public else '',
                'SCRIPTS': bundle.replace('@@PREFIX@@', prefix),
                'ICON': '/favicon.png' if public else icon,
                'BACKUP': f' data-offline="{icon}"' if public else '',
            }, labels)
            assert page.count('<template ') == page.count('</template>') == 1
            if not public:
                assert not re.search(r'<script[^>]+ src=|href="https?:', page)
            target = folder/'index.html'
            target.write_text(page, encoding='utf-8')
            print('Built', target.relative_to(HERE), target.stat().st_size, 'bytes')
            if public:
                guide = render('guide.html', {
                    **common, 'LANG': lang, 'METADATA': seo.metadata(guide=True, lang=lang),
                    'SWITCH': switch(lang, guide=True), 'ICON': '../' + prefix + 'favicon.png',
                    **site, 'VISITHASH': visit_hash,
                    'CSS': font_css + bundles['guide.css'],
                }, labels | guide_words[lang])
                (folder/'guide').mkdir(exist_ok=True)
                (folder/'guide/index.html').write_text(guide, encoding='utf-8')
                image = f'recap-{lang}.png'
                shutil.copyfile(ASSETS/'social'/image, web/image)
        shutil.copyfile(ASSETS/'art/hero.png', out/'hero.png')
        shutil.copyfile(ASSETS/'art/icon-64.png', out/'favicon.png')
    counter = (SRC/'metrika.html').read_text(encoding='utf-8')
    (web/'metrika.html').write_text(counter.replace('@@COUNTER@@', bundles['metrika.js']), encoding='utf-8')
    for name, text in seo.search_files().items():
        (web/name).write_text(text, encoding='utf-8')
    for name in VERIFICATION_FILES:
        shutil.copyfile(ASSETS/'verification'/name, web/name)


if __name__ == '__main__':
    build()
