import unittest
from scripts.catalog import load, render, ROOT, parse_row, FIELDS
import csv


class CatalogTests(unittest.TestCase):
    def setUp(self):
        self.path = ROOT/'catalog/equipment.csv'
        self.rows = load(self.path)
        self.template = (ROOT/'catalog/page.md').read_text(encoding='utf-8')
        with self.path.open(encoding='utf-8-sig', newline='') as f:
            self.raw = next(csv.DictReader(f, delimiter=';'))

    def test_change_price_once(self):
        row = next(r for r in self.rows if r['src'] == 'К Телеком')
        row['price'] = 999993
        data, page = render(self.rows, self.template)
        self.assertIn('| 999993 |', page)
        self.assertEqual(next(d for d in data['items'] if d['id'] == row['id'])['price'], 999993)
        self.assertEqual(page.count('| Модель |'), 6)
        self.assertNotIn('{{TABLE_', page)

    def test_validate(self):
        for key, bad in [('price','-4'), ('date','30.02.2026'), ('price','NaN'), ('bands','8'), ('wifi','0')]:
            with self.subTest(key=key), self.assertRaises(ValueError):
                parse_row({**self.raw, FIELDS[key]: bad})

    def test_decimal_price(self):
        self.assertEqual(parse_row({**self.raw, FIELDS['price']: '8494,5'})['price'], 8494.5)

    def test_quoting(self):
        row = next(r for r in self.rows if r['src'] == 'К Телеком')
        row['name'] = 'A|B <b>'
        _, page = render(self.rows, self.template)
        self.assertIn('A&#124;B &lt;b&gt;', page)
