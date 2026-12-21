"""Сборка обычного сайта или автономной версии для открытия с диска."""
import argparse
import json
import subprocess
import sys
from catalog import ROOT, generate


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


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--offline', action='store_true', help='для открытия без веб-сервера')
    build(parser.parse_args().offline)
