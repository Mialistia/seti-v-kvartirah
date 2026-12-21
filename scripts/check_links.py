"""Проверка внутренних ссылок и внешних зависимостей разметки после сборки."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote
import sys


class Links(HTMLParser):
    def handle_starttag(self, tag, attrs):
        for k, v in attrs:
            if k not in ('href','src','poster') or not v:
                continue
            url = urlsplit(v)
            if url.scheme == 'data':
                continue
            if url.scheme or url.netloc:
                if not (tag == 'a' and k == 'href'):
                    raise ValueError(f'{page} загружает внешний ресурс {v}')
                continue
            if not url.path:
                continue
            p = (page.parent / unquote(url.path)).resolve()
            if p.is_dir():
                p = p / 'index.html'
            if not p.is_relative_to(folder) or not p.is_file():
                raise ValueError(f'{page} ссылается на отсутствующий файл {v}')


if __name__ == '__main__':
    folder = Path(sys.argv[1]).resolve()
    pages = [p for p in folder.rglob('*.html') if p.name != '404.html']
    if len(pages) < 7:
        raise ValueError('Ожидалось минимум семь страниц')
    for page in pages:
        Links().feed(page.read_text(encoding='utf-8'))
    print(folder.name, 'Проверены ссылки и ресурсы HTML на страницах', len(pages))
