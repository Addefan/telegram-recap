"""Notify IndexNow of both languages after a successful Pages deployment."""
import json
from time import sleep
from urllib.request import Request, urlopen
from urllib.parse import urlsplit

from seo import ROOT, PUBLIC_URLS, INDEX_KEY


def notify():
    key_url = ROOT + INDEX_KEY + '.txt'
    for attempt in range(6):
        try:
            with urlopen(key_url, timeout=10) as response:
                if response.read(256).decode().strip() == INDEX_KEY:
                    break
        except OSError:
            if attempt == 5:
                raise
        sleep(5)
    else:
        raise ValueError('IndexNow proof did not match the deployed site')

    # Public URLs only. No exports, generated reports, or query parameters.
    payload = {'host': urlsplit(ROOT).hostname, 'key': INDEX_KEY,
               'keyLocation': key_url, 'urlList': PUBLIC_URLS}
    req = Request('https://api.indexnow.org/indexnow', data=json.dumps(payload).encode(),
                  headers={'Content-Type': 'application/json; charset=utf-8'})
    with urlopen(req, timeout=15) as response:
        if response.status not in (200, 202):
            raise ValueError(f'Unexpected HTTP {response.status}')
        print(f'IndexNow received {len(PUBLIC_URLS)} public URLs, HTTP {response.status}')


if __name__ == '__main__':
    notify()
