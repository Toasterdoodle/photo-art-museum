"""Serve the museum locally or save Flickr metadata for a static deployment."""
import hashlib
import json
import shutil
import time
import re
import ssl
import sys
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
TLS = ssl.create_default_context()
if sys.platform == 'darwin':
    TLS.load_verify_locations('/etc/ssl/cert.pem')


class PhotoPage(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags = {}

    def handle_starttag(self, tag, attrs):
        if tag == 'meta':
            values = dict(attrs)
            self.tags[values.get('property')] = values.get('content', '')


def metadata(photo_id):
    # Resolve only numeric IDs against Flickr, never fetch a user-provided URL.
    if not re.fullmatch(r'[0-9]{1,20}', photo_id):
        raise ValueError('Invalid photo ID')
    page = PhotoPage()
    with urlopen('https://www.flickr.com/photo.gne?id=' + photo_id,
                 context=TLS, timeout=10) as response:
        page.feed(response.read(512 * 1024).decode('utf-8', 'replace').split('</head>')[0])
    tags = page.tags
    if not re.fullmatch(r'https://www\.flickr\.com/photos/[^/]+/' + photo_id + '/?', tags.get('og:url', '')):
        raise ValueError('Public photo unavailable')
    return dict(title=tags['og:title'], src=tags['og:image'],
                flickr=tags['og:url'], caption=tags.get('og:description', ''))


class Museum(SimpleHTTPRequestHandler):
    def do_GET(self):
        match = re.fullmatch(r'/api/flickr/([0-9]{1,20})', self.path)
        if not match:
            return super().do_GET()
        try:
            body = json.dumps(metadata(match[1])).encode()
        except (OSError, ValueError, KeyError):
            self.send_error(502, 'Flickr metadata unavailable')
            return
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'private, max-age=300')
        self.end_headers()
        self.wfile.write(body)


def photo_ids(lists):
    for filename, text in lists.items():
        for line in text.splitlines():
            link = line.partition('|')[0].strip()
            if link in ('', '-') or link.startswith('#'):
                continue
            match = re.search(r'flickr\.com/photos/[^/]+/(\d+)|staticflickr\.com/.+?/(\d+)_', link)
            if match:
                yield match[1] or match[2]
            elif short := re.search(r'flic\.kr/p/([a-zA-Z0-9]+)', link):
                number = 0
                for letter in short[1]:
                    number = number * 58 + '123456789abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ'.index(letter)
                yield str(number)
            else:
                raise ValueError(f'Unrecognized Flickr link in {filename}: {link}')


def fetch_photo(photo_id):
    for attempt in range(3):
        try:
            return metadata(photo_id)
        except (OSError, ValueError, KeyError) as error:
            if attempt == 2:
                raise RuntimeError(f'Could not load Flickr photo {photo_id}: {error}') from error
            time.sleep(2 ** attempt)


def sync(pages=False):
    lists = {p.name: p.read_text(encoding='utf-8') for p in sorted((ROOT / 'photos').glob('*.txt'))}
    ids = sorted(set(photo_ids(lists)))
    with ThreadPoolExecutor(max_workers=4) as pool:
        photos = dict(zip(ids, pool.map(fetch_photo, ids)))
    data = 'const flickrCache = ' + json.dumps(photos, indent=2) + '\n'
    data += 'const savedLists = ' + json.dumps(lists, indent=2) + '\n'
    if pages:
        # Publish a consistent snapshot even when a browser caches an older page.
        site = ROOT / '_site'
        site.mkdir()
        cache = 'flickr-' + hashlib.sha256(data.encode()).hexdigest()[:16] + '.js'
        (site / cache).write_text(data, encoding='utf-8')
        html = (ROOT / 'index.html').read_text(encoding='utf-8')
        html = html.replace('flickr-cache.js', cache).replace('<html lang="en">', '<html lang="en" data-static>')
        (site / 'index.html').write_text(html, encoding='utf-8')
        for name in ('game.js', 'style.css', 'flickr.js'):
            shutil.copyfile(ROOT / name, site / name)
        shutil.copytree(ROOT / 'assets', site / 'assets')
    else:
        (ROOT / 'flickr-cache.js').write_text(data, encoding='utf-8')
    print(f'Saved metadata for {len(ids)} photos.')


if __name__ == '__main__':
    if sys.argv[1:] == ['--pages']:
        sync(pages=True)
    elif sys.argv[1:] == ['--sync']:
        sync()
    else:
        port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
        with ThreadingHTTPServer(('127.0.0.1', port), Museum) as server:
            print(f'Open http://127.0.0.1:{port}/')
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass
