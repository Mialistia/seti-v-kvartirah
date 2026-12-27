"""Одна таблица для движка И4 и страницы оборудования. Только стандартная библиотека."""
from pathlib import Path
from datetime import datetime
import csv
import html
import json
import math
import re

ROOT = Path(__file__).resolve().parents[1]
FIELDS = {'id': 'ID',
 'name': 'Модель',
 'src': 'Источник',
 'price': 'Цена ₽',
 'date': 'Дата',
 'brand': 'Бренд',
 'type': 'Тип',
 'wifi': 'Wi-Fi',
 'cls': 'Класс',
 'bands': 'Диапазоны ГГц',
 'nss': 'Потоки',
 'ch': 'Канал МГц',
 'r2': 'Скорость 2×2',
 'wan': 'WAN',
 'lan': 'LAN',
 'lan25': 'LAN 2.5G',
 'u': 'Узлов',
 'mesh': 'Mesh',
 'e24': 'ЭИИМ 2.4',
 'e5': 'ЭИИМ 5',
 'e6': 'ЭИИМ 6',
 'tariff_max': 'Тариф до',
 'dev_max': 'Устройств до',
 'pw': 'Мощность Вт',
 'pw_default': 'Оценка мощности',
 'vpn': 'VPN',
 'iptv': 'IPTV',
 'usb': 'USB',
 'fw': 'ПО',
 'sale_off': 'Распродажа',
 'nocat': 'Нет на сайте',
 'pkg': 'Пакеты',
 'sat_port': 'Порт спутника',
 'url': 'Ссылка',
 'group': 'Раздел',
 'suffix': 'Уточнение модели',
 'clients': 'Устройства на витрине',
 'area': 'Площадь м²',
 'mesh_note': 'Mesh по данным продавца',
 'tariff_note': 'Тариф по данным продавца',
 'price2': 'Вторая цена ₽'}
DISPLAY = ('group', 'suffix', 'clients', 'area', 'mesh_note', 'tariff_note', 'price2')
WIFI = {'Wi-Fi 4': 4, 'Wi-Fi 5': 5, 'Wi-Fi 6': 6, 'Wi-Fi 6E': 6, 'Wi-Fi 7': 7}
BOOL = {'да': True, 'нет': False, '1': True, '0': False, 'true': True, 'false': False}
INTS = 'id nss ch r2 wan lan u'.split()


def read_date(value):
    for fmt in ('%Y-%m-%d', '%d.%m.%Y'):
        try:
            return datetime.strptime(value, fmt).date().isoformat()
        except ValueError:
            pass
    raise ValueError('Дата должна быть ГГГГ-ММ-ДД или ДД.ММ.ГГГГ')


def parse_row(row):
    d = {k: row[label].strip() for k, label in FIELDS.items()}
    for k in ('name', 'brand', 'type', 'cls', 'mesh', 'src'):
        if not d[k]:
            raise ValueError('Не заполнено поле «' + FIELDS[k] + '»')
    for k in INTS + ['tariff_max', 'dev_max', 'sat_port', 'price2', 'group']:
        if not d[k] and k not in INTS:
            d[k] = None
        elif not re.fullmatch('[0-9]+', d[k]) or int(d[k]) < (0 if k == 'lan' else 1):
            raise ValueError('Проверьте целое число в поле «' + FIELDS[k] + '»')
        else:
            d[k] = int(d[k])
    for k in ('price', 'pw', 'e24', 'e5', 'e6', 'vpn', 'iptv', 'usb', 'fw'):
        x = float(d[k].replace(',', '.')) if d[k] else None
        if x is not None and not math.isfinite(x):
            raise ValueError(FIELDS[k])
        if k in ('pw', 'price') and (x is None or x <= 0):
            raise ValueError('Проверьте поле «' + FIELDS[k] + '»')
        if k in ('e24', 'e5', 'e6') and x is not None and not 0 <= x <= 36:
            raise ValueError('ЭИИМ вне диапазона 0–36')
        if k in ('vpn', 'iptv', 'usb', 'fw') and x not in (0, 0.5, 1, None):
            raise ValueError(FIELDS[k] + ' принимает 0, 0.5, 1 или пустое значение')
        d[k] = int(x) if x is not None and x.is_integer() else x
    for k in ('lan25', 'pw_default', 'sale_off', 'nocat'):
        if d[k].lower() not in BOOL:
            raise ValueError(FIELDS[k] + ' требует да или нет')
        d[k] = BOOL[d[k].lower()]
    for k in ('bands', 'pkg'):
        d[k] = [s.strip() for s in d[k].split('+') if s.strip()]
    d['bands'] = [s.replace('.', ',') for s in d['bands']]
    if not d['bands'] or set(d['bands']) - {'2,4', '5', '6'}:
        raise ValueError('Проверьте диапазоны')
    if d['wifi'] not in WIFI or d['ch'] not in (20, 40, 80, 160, 320):
        raise ValueError('Проверьте стандарт Wi-Fi и ширину канала')
    d['date'] = read_date(d['date'])
    d['std'] = WIFI[d['wifi']]
    d['url'] = d['url'] or None
    if d['url'] and not d['url'].startswith('https://'):
        raise ValueError('Для ссылки нужен https')
    d['eirp'] = {b: d.pop(k) for b, k in [('2,4', 'e24'), ('5', 'e5'), ('6', 'e6')]}
    if d['src'] == 'К Телеком':
        if d['group'] not in range(1, 7):
            raise ValueError('Для парка укажите раздел от 1 до 6')
        for k, key in [('clients', 'dev_max'), ('tariff_note', 'tariff_max')]:
            nums = re.findall('[0-9]+', d[k])
            if d[k] and (not nums or int(nums[-1]) != d[key]):
                raise ValueError('Расхождение между «' + FIELDS[k] + '» и «' + FIELDS[key] + '»')
    elif d['src'] != 'Рынок' or d['group'] is not None:
        raise ValueError('Проверьте источник и раздел')
    return d


def load(path):
    rows, seen = [], set()
    with path.open(encoding='utf-8-sig', newline='') as stream:
        r = csv.DictReader(stream, delimiter=';', strict=True)
        if sorted(r.fieldnames or []) != sorted(FIELDS.values()):
            raise ValueError('Проверьте заголовки таблицы и разделитель полей')
        for row in r:
            try:
                if None in row or None in row.values():
                    raise ValueError('Неверное количество столбцов')
                item = parse_row(row)
                if item['id'] in seen:
                    raise ValueError('Повтор ID ' + str(item['id']))
                seen.add(item['id'])
                rows.append(item)
            except ValueError as exc:
                raise ValueError(f'{path.name}, строка {r.line_num}. {exc}') from exc
    if len(rows) < 10 or {d['src'] for d in rows} != {'К Телеком', 'Рынок'}:
        raise ValueError('Проверьте полноту таблицы и наличие обоих источников')
    return sorted(rows, key=lambda x: x['id'])


def cell(value):
    if value is None:
        return '—'
    s = html.escape(' '.join(str(value).split()))
    return re.sub(r'[|*_\[\]\\`]', lambda m: '&#' + str(ord(m.group())) + ';', s)


def display_row(d):
    name = ' '.join(filter(None, [d['name'], d['suffix'], '¹' if d['sale_off'] else '']))
    price = str(d['price']) + (' / ' + str(d['price2']) if d['price2'] else '')
    return [name, d['wifi'].split()[-1], ' + '.join(d['bands']), d['lan'],
            d['tariff_note'] or d['tariff_max'], d['clients'] or d['dev_max'],
            d['area'] or '—', d['mesh_note'] or d['mesh'], price, display_date(d['date'])]


def display_date(iso):
    return '.'.join(reversed(iso.split('-')))


def render(rows, template):
    items = [{k: v for k, v in d.items() if k not in DISPLAY} for d in rows]
    kt = [r for r in rows if r['src'] == 'К Телеком']
    catalog = dict(source='local', format='engine_i4', updated=max(r['date'] for r in rows),
                   count=len(items), kt=len(kt), items=items)
    dates = sorted(set(r['date'] for r in kt))
    date = ' – '.join(display_date(x) for x in sorted(set([dates[0], dates[-1]])))
    page = template.replace('{{DATE}}', date).replace('{{COUNT}}', str(len(kt)))
    for n in range(1, 7):
        marker = '{{TABLE_' + str(n) + '}}'
        if page.count(marker) != 1:
            raise ValueError('Проверьте шаблон ' + marker)
        table = ['| Модель | Wi-Fi | Диапазоны, ГГц | LAN | Тариф до, Мбит/с | Устройств | Площадь, м² | Mesh | Цена, ₽ | Дата |',
                 '|' + ' --- |' * 10]
        for d in kt:
            if d['group'] == n:
                table.append('| ' + ' | '.join(map(cell, display_row(d))) + ' |')
        page = page.replace(marker, '\n'.join(table) if len(table) > 2 else 'Пока нет моделей.')
    table = ['| Название | Источник | Wi-Fi | ГГц | WAN, Мбит/с | Цена, ₽ | Дата |', '|' + ' --- |' * 7]
    for d in rows:
        values = [d['name'], d['src'], d['wifi'], ' + '.join(d['bands']), d['wan'], d['price'], display_date(d['date'])]
        table.append('| ' + ' | '.join(map(cell, values)) + ' |')
    return catalog, page.replace('{{ALL_MODELS}}', '\n'.join(table))


def generate():
    data, page = render(load(ROOT/'catalog/equipment.csv'), (ROOT/'catalog/page.md').read_text(encoding='utf-8'))
    for dest, body in [('docs/assets/data/equipment.json', json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + '\n'),
                       ('docs/oborudovanie.md', page)]:
        path = ROOT/dest
        if not path.exists() or path.read_text(encoding='utf-8') != body:
            path.write_text(body, encoding='utf-8', newline='\n')
    print(f"Моделей {data['count']}, из них К Телеком {data['kt']}")


if __name__ == '__main__':
    generate()
