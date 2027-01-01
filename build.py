"""Build the standalone reader for offline use and GitHub Pages. Only explicitly listed, non-chat assets are bundled."""
import base64
import json
from pathlib import Path
import re
import subprocess
import shutil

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
    return json.dumps(bank, ensure_ascii=False, separators=(',', ':'))


def styles():
    for name, weights in [('Onest', '100 900'), ('Unbounded', '200 900')]:
        url = data(ASSETS/'fonts'/f'{name}.woff2', 'font/woff2')
        yield '/*! ' + (ASSETS/'fonts'/f'{name}.license').read_text(encoding='utf-8') + ' */'
        yield f'@font-face{{font-family:{name};font-weight:{weights};font-display:swap;src:url({url}) format("woff2")}}'
    for filename in ['reader.css', 'typography.css', 'local.css', 'stories.css']:
        yield (SRC/filename).read_text(encoding='utf-8')


def scripts():
    vendor = ASSETS / 'vendor'
    license_text = (vendor/'lottie-web.LICENSE').read_text(encoding='utf-8')
    player = (vendor/'lottie_light_canvas.min.js').read_text(encoding='utf-8')
    yield f'<script id="lottie-web">/*! {license_text} */\n{player}</script>'
    yield f'<script id="emoji-bank" type="application/json">{animations()}</script>'
    for path in [SRC/'generic-parser.js', SRC/'import.js', SRC/'demo.js', SRC/'reactions.js', SRC/'stories.js', SRC/'app.js']:
        code = path.read_text(encoding='utf-8')
        subprocess.run(['node', '--check', str(path)], check=True)
        assert '</script' not in code.lower()
        yield f'<script>\n{code}\n</script>'


def build():
    values = {
        'LICENSE': (HERE/'LICENSE').read_text(encoding='utf-8'),
        'CSS': '\n'.join(styles()), 'SCRIPTS': '\n'.join(scripts()),
        'HERO': data(ASSETS/'art/hero.png'), 'ICON': data(ASSETS/'art/icon-64.png'), 'TOUCH': data(ASSETS/'art/icon-180.png'),
        **{name.upper(): (SRC/f'{name}.html').read_text(encoding='utf-8') for name in ['logo', 'symbols', 'report']},
    }
    page = re.sub(r'@@([A-Z]+)@@', lambda m: values[m[1]], (SRC/'template.html').read_text(encoding='utf-8'))
    assert page.count('<style>') == page.count('</style>') == 1
    assert page.count('<template ') == page.count('</template>') == 1
    assert not re.search(r'@@[A-Z]+@@|<script[^>]+ src=|(?:href|src)="https?:|data:audio/', page)
    out = HERE / 'dist'
    out.mkdir(exist_ok=True)
    (out/'index.html').write_text(page, encoding='utf-8')
    shutil.copyfile(ASSETS/'art/hero.png', out/'hero.png')
    shutil.copyfile(ASSETS/'art/icon-64.png', out/'favicon.png')
    print('Built dist/index.html', (out/'index.html').stat().st_size, 'bytes')


if __name__ == '__main__':
    build()
