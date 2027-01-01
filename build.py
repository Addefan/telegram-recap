"""Build the standalone reader for offline use and GitHub Pages. Only explicitly listed, non-chat assets are bundled."""
import base64
import json
from pathlib import Path
import re
import subprocess
import shutil

from tools import seo

HERE = Path(__file__).resolve().parent
SRC = HERE / 'src'
ASSETS = HERE / 'assets'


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


def styles():
    yield from fonts()
    for filename in ['reader.css', 'typography.css', 'local.css', 'stories.css']:
        yield (SRC/filename).read_text(encoding='utf-8')


def scripts(bank, web=None):
    vendor = ASSETS / 'vendor'
    license_text = (vendor/'lottie-web.LICENSE').read_text(encoding='utf-8')
    player = (vendor/'lottie_light_canvas.min.js').read_text(encoding='utf-8')
    yield f'<script id="lottie-web">/*! {license_text} */\n{player}</script>'
    embedded = bank if web is None else {}
    yield f'<script id="emoji-bank" type="application/json">{json.dumps(embedded, ensure_ascii=False)}</script>'
    if web is not None:
        # Fixed same-origin files, independent of the chat. Each stays under 2 MB.
        items = list(bank.items())
        for part in range(2):
            name = f'emoji-{part + 1}.js'
            chunk = json.dumps(dict(items[part::2]), ensure_ascii=False)
            (web/name).write_text('Object.assign(window.recapPacks ??= {}, ' + chunk + ');\n', encoding='utf-8')
            yield f'<script data-pack src="{name}"></script>'
    for path in [SRC/'generic-parser.js', SRC/'import.js', SRC/'demo.js', SRC/'reactions.js', SRC/'stories.js', SRC/'app.js']:
        code = path.read_text(encoding='utf-8')
        subprocess.run(['node', '--check', str(path)], check=True)
        assert '</script' not in code.lower()
        yield f'<script>\n{code}\n</script>'


def render(template, values):
    source = (SRC/template).read_text(encoding='utf-8')
    page = re.sub(r'@@([A-Z]+)@@', lambda m: values[m[1]], source)
    assert not re.search(r'@@[A-Z]+@@|src="https?:|data:audio/', page)
    return page


def build():
    local, web = HERE/'dist', HERE/'pages'
    local.mkdir(exist_ok=True)
    (web/'guide').mkdir(parents=True, exist_ok=True)
    common = {name.upper(): (SRC/f'{name}.html').read_text(encoding='utf-8')
              for name in ['logo', 'symbols', 'report', 'steps']}
    bank = animations()
    css = '\n'.join(styles())
    icon = data(ASSETS/'art/icon-64.png')
    for out in [local, web]:
        public = out == web
        page = render('template.html', {
            **common, 'LICENSE': (HERE/'LICENSE').read_text(encoding='utf-8'),
            'METADATA': seo.metadata() if public else (
                '<title>Telegram Recap · Год в переписке</title>\n<meta name="robots" content="noindex,nofollow">'),
            'SELF': " 'self'" if public else '',
            'HELP': 'guide/' if public else '#instructions',
            'GUIDELINK': ('<a class="guide-link" href="guide/">Инструкция и ответы на вопросы</a>'
                          if public else ''),
            'CSS': css, 'SCRIPTS': '\n'.join(scripts(bank,web if public else None)),
            'HERO': data(ASSETS/'art/hero.png'),
            'ICON': 'favicon.png' if public else icon,
            'BACKUP': f' data-offline="{icon}"' if public else '',
            'TOUCH': data(ASSETS/'art/icon-180.png'),
        })
        assert page.count('<template ') == page.count('</template>') == 1
        if not public:
            assert not re.search(r'<script[^>]+ src=|href="https?:', page)
        (out/'index.html').write_text(page, encoding='utf-8')
        shutil.copyfile(ASSETS/'art/hero.png', out/'hero.png')
        shutil.copyfile(ASSETS/'art/icon-64.png', out/'favicon.png')
        print('Built', out.name + '/index.html', (out/'index.html').stat().st_size, 'bytes')

    guide = render('guide.html', {
        **common, 'METADATA': seo.metadata(guide=True),
        'CSS': '\n'.join(fonts()) + (SRC/'guide.css').read_text(encoding='utf-8'),
    })
    (web/'guide/index.html').write_text(guide, encoding='utf-8')
    shutil.copyfile(ASSETS/'social/recap-ru.png', web/'recap-ru.png')
    for name, text in seo.search_files().items():
        (web/name).write_text(text, encoding='utf-8')


if __name__ == '__main__':
    build()
