"""Build the standalone reader for offline use and GitHub Pages. Only explicitly listed, non-chat assets are bundled."""
import base64
from pathlib import Path
import re
import subprocess
import shutil

HERE = Path(__file__).resolve().parent
SRC = HERE / 'src'
ASSETS = HERE / 'assets'


def data(path, mime='image/png'):
    return 'data:' + mime + ';base64,' + base64.b64encode(path.read_bytes()).decode('ascii')


def reaction_animation():
    # Each sheet stores 90 consecutive frames, ten per row. Change both
    # coordinates in one discrete step, including when a new row starts.
    columns, rows, duration = 10, 9, 2896
    count = columns * rows
    yield (f'.rx-sprite{{background-size:{columns * 100}% {rows * 100}%;'
           f'animation:reaction-frames {duration}ms step-end infinite}}')
    yield '@keyframes reaction-frames{'
    for frame in range(count):
        y, x = divmod(frame, columns)
        yield (f'{100 * frame / count:.8f}%{{background-position:'
               f'{100 * x / (columns - 1):.8f}% {100 * y / (rows - 1):.8f}%}}')
    yield '100%{background-position:0% 0%}}'


def styles():
    for name, weights in [('Onest', '100 900'), ('Unbounded', '200 900')]:
        url = data(ASSETS/'fonts'/f'{name}.woff2', 'font/woff2')
        yield '/*! ' + (ASSETS/'fonts'/f'{name}.license').read_text(encoding='utf-8') + ' */'
        yield f'@font-face{{font-family:{name};font-weight:{weights};font-display:swap;src:url({url}) format("woff2")}}'
    for filename in ['reader.css', 'typography.css']:
        yield (SRC/filename).read_text(encoding='utf-8')
    yield '/* Animated Emoji by Telegram via Telemoji, 90 frames in 2896 ms. */'
    yield from reaction_animation()
    for face in ['heart', 'smile', 'eyes', 'tears']:
        url = data(ASSETS/'reactions'/f'{face}.webp', 'image/webp')
        yield f'.rx-{face} .rx-sprite{{background-image:url({url})}}'
    for filename in ['local.css', 'stories.css']:
        yield (SRC/filename).read_text(encoding='utf-8')


def scripts():
    for path in [SRC/'generic-parser.js', SRC/'import.js', SRC/'demo.js', SRC/'stories.js', SRC/'app.js']:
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
