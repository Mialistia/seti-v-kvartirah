"""Сборка обычного сайта или автономной версии для открытия с диска."""
import argparse
import hashlib
import json
import re
import subprocess
import sys
from catalog import ROOT, generate


def version_assets(site):
    """Обновлять адрес ресурса при изменении его содержимого на Pages."""
    pattern = re.compile(r'((?:src|href)="(?:\.\./|\./)*assets/)((?:js|css)/[\w.-]+\.(?:js|css))"')
    versions = {f.relative_to(site/'assets').as_posix(): hashlib.sha256(f.read_bytes()).hexdigest()[:16]
                for folder in ('js', 'css') for f in (site/'assets'/folder).glob('*') if f.is_file()}

    def replace(match):
        prefix, name = match.groups()
        return f'{prefix}{name}?v={versions[name]}"'

    for page in site.rglob('*.html'):
        html = page.read_text(encoding='utf-8')
        updated = pattern.sub(replace, html)
        if updated != html:
            page.write_text(updated, encoding='utf-8')


def build(offline):
    generate()
    config = 'mkdocs.offline.yml' if offline else 'mkdocs.yml'
    subprocess.run([sys.executable, '-m', 'mkdocs', 'build', '--strict', '-f', config],
                   cwd=ROOT, check=True)
    if offline:
        dest = ROOT/'offline'
        data = {n: json.loads((dest/'assets/data'/n).read_text(encoding='utf-8'))
                for n in ('equipment.json', 'plans.json')}
        script = 'window.SetiOfflineData = ' + json.dumps(data, ensure_ascii=True) + ';\n'
        (dest/'assets/js/local-data.js').write_text(script, encoding='utf-8')
        page = dest/'calculator.html'
        html = page.read_text(encoding='utf-8').replace('../assets/', 'assets/')
        marker = '<script src="assets/js/calc.js"></script>'
        if html.count(marker) != 1:
            raise ValueError('Не найдено подключение calc.js')
        html = html.replace(marker, '<script src="assets/js/local-data.js"></script>\n' + marker)
        page.write_text(html, encoding='utf-8')
        print('Откройте offline/index.html')
    else:
        version_assets(ROOT/'site')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--offline', action='store_true', help='для открытия без веб-сервера')
    build(parser.parse_args().offline)
