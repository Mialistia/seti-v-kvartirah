# -*- coding: utf-8 -*-
"""И4. Эталонный расчёт калькулятора «Сети в квартирах» (Python 3, numpy).
Шаги методики: Ш2 классификация и I_сл -> Ш3 требования (B_треб, KPI) -> Ш4 покрытие (4.5), K_пок (4.12), запас (4.9)
-> Ш5 архитектура по дереву решений -> Ш6 размещение -> Ш7 частотный план -> Ш8 кабельный журнал
-> Ш9 подбор моделей (фильтры, расчёт, AHP, TCO 4.19) -> Ш12 паспорт сети (прогноз для верификации Ш11).
Тот же алгоритм переносится в JavaScript (docs/assets/js/calc.js); контрольные примеры — cases_i4.json.
Эталон использует проверяемый каталог из tests/fixtures и типовые планы из docs."""
import json, math, copy
from pathlib import Path
import numpy as np
ROOT = Path(__file__).resolve().parents[1]
PLD = json.loads((ROOT / 'docs/assets/data/plans.json').read_text(encoding='utf-8'))
CAT = json.loads((ROOT / 'tests/fixtures/equipment_i4.json').read_text(encoding='utf-8'))['items']
VERSION = 'engine_i4 1.6 (21.12.2026)'
# ------------------------------------------------------------------ константы (источники — в отчёте И4, табл. 2)
BANDS = {'2,4': 2437.0, '5': 5500.0, '6': 6200.0}            # центральные частоты расчёта, МГц
BI = {'2,4': 0, '5': 1, '6': 2}                               # индекс диапазона в таблице потерь стен
EIRP_DEF = {'2,4': 20.0, '5': 23.0, '6': 23.0}                # ЭИИМ по умолчанию, дБм (страница «Радиопараметры по умолчанию (И4)»)
EIRP_MAX = {'2,4': 20.0, '5': 23.0, '6': 23.0}                # нормы РФ (решения ГКРЧ), дБм
SIG = 5.01                                                    # СКО затенения, дБ (И2)
Z = {'K90': 1.28, 'K95': 1.645}
P_THR = -67.0                                                 # порог покрытия, дБм
N20 = -174 + 10 * math.log10(20e6) + 7                        # шум канала 20 МГц, NF 7 дБ: −94,0 дБм
ETA = 0.6                                                     # TCP / R_PHY (И1, И2)
ETH = 0.94                                                    # TCP / скорость порта Ethernet
P_BH = -46.0                                                  # минимальный уровень радио-backhaul, дБм (И2: порог MCS 11 при 80 МГц)
STEP = 0.25                                                   # шаг сетки, м
LEVELS = {1: dict(name='бюджетный', kkey='K90', K=80, Pz=-72, SNR=20, TCP=100, std=6, wan=1000, ahp='Б'),
          2: dict(name='оптимальный', kkey='K90', K=90, Pz=-67, SNR=25, TCP=300, std=6, wan=1000, ahp='С'),
          3: dict(name='премиальный', kkey='K95', K=95, Pz=-65, SNR=30, TCP=600, std=7, wan=2500, ahp='П')}
AHP = {'Б': [0.164, 0.095, 0.059, 0.164, 0.519], 'С': [0.298, 0.158, 0.089, 0.158, 0.298], 'П': [0.375, 0.215, 0.215, 0.121, 0.073]}
CAB, DUCT, LAY, RJ, SET1, SET2 = 34.0, 50.0, 80.0, 150.0, 1500.0, 2500.0   # руб./м, руб./м, руб./м, руб., руб., руб. (И3)
TARIFF, R_, T_ = 7.15, 0.14, 5
ANN = sum(1 / (1 + R_) ** t for t in range(1, T_ + 1))       # 3,4331
DEV = {'tv': ('Smart TV 4K', 100.0, 0.60), 'console': ('Игровая консоль', 50.0, 0.40), 'laptop': ('Ноутбук', 150.0, 0.275),
       'phone': ('Смартфон', 100.0, 0.275), 'pc': ('ПК', 50.0, 0.40), 'tablet': ('Планшет', 60.0, 0.275), 'iot': ('IoT', 0.1, 0.075)}   # И1, формула (4.13)
B_CONST, K_ZAP = 6.0, 0.25
Q_SEG = (4899.0, 9029.5, 15144.5)                             # квартили цен рынка И3, руб.: границы сегментов I | II | III | IV
SEG_CAP = {1: Q_SEG[1], 2: Q_SEG[2], 3: None}                 # сегменты уровня: бюджет — I–II, оптимальный — I–III, премиум — I–IV
CLASS_AREA = {'К1': (20, 35), 'К2': (30, 45), 'К3': (45, 65), 'К4': (60, 90), 'К5': (90, 200)}
PLAN_OF = {'К1': 'К1-С-М', 'К2': 'К2-Л-П', 'К3': 'К3-Р-П', 'К4': 'К4-У-М', 'К5': 'К5-Е-М'}
# значения по умолчанию для пользовательского оборудования (раздел «Радиопараметры по умолчанию (И4)»)
CLASS_DEF = {'N300': (300, 40, 2, 4), 'AC750': (433, 80, 1, 5), 'AC1200': (867, 80, 2, 6), 'AC1300': (867, 80, 2, 6),
             'AX1500': (1201, 80, 2, 6), 'AX1800': (1201, 80, 2, 6), 'AX3000': (2402, 160, 2, 7), 'AX5400': (2402, 160, 2, 10),
             'AX6000': (2402, 160, 2, 10), 'BE3600': (2882, 160, 2, 8), 'BE5000': (2882, 160, 2, 9), 'BE6500': (2882, 160, 2, 12),
             'BE7200': (2882, 160, 2, 13), 'BE9300': (5765, 320, 2, 15)}       # R_PHY 5 ГГц, ширина, NSS, Вт
STD_CLASS = {4: 'N300', 5: 'AC1200', 6: 'AX1500', 7: 'BE3600'}
AIR160 = [True]                                               # премиум: 160 МГц допускается, если по обзору эфира свободны каналы 36–64 (правило 6 п. 5)
D_EIRP = [0.0]                                                # поправка ЭИИМ для анализа чувствительности (мебель, люди), дБ
ORDER = ['А', 'Б', 'В-радио', 'В-кабель', 'В-PL', 'Г-радио', 'Г-кабель']
ARCH_NAME = {'А': 'один узел у ввода', 'Б': 'один узел в центре, кабель от ввода', 'В-радио': 'два узла, беспроводной backhaul',
             'В-кабель': 'два узла, кабельный backhaul', 'В-PL': 'два узла, backhaul Powerline (после теста)',
             'Г-радио': 'три узла, беспроводной backhaul', 'Г-кабель': 'три узла, кабельный backhaul'}
# ------------------------------------------------------------------ скорость PHY (IEEE 802.11-2024)
MOD = [(1, 1/2), (2, 1/2), (2, 3/4), (4, 1/2), (4, 3/4), (6, 2/3), (6, 3/4), (6, 5/6), (8, 3/4), (8, 5/6), (10, 3/4), (10, 5/6)]
SENS20 = [-82, -79, -77, -74, -70, -66, -65, -64, -59, -57, -54, -52]
PHY = {'HE': dict(nsd={20: 234, 40: 468, 80: 980, 160: 1960}, ts=13.6, mcs=12),
       'VHT': dict(nsd={20: 52, 40: 108, 80: 234, 160: 468}, ts=3.6, mcs=10),
       'HT': dict(nsd={20: 52, 40: 108}, ts=3.6, mcs=8)}
def rate_table(phy, nss, w):
    """Пороги чувствительности (дБм) и R_PHY (Мбит/с) для MCS 0…max: R = N_SS·N_SD·b·R_c / T_s."""
    p = PHY[phy]; th = [SENS20[m] + 3 * math.log2(w / 20) for m in range(p['mcs'])]
    r = [nss * p['nsd'][w] * MOD[m][0] * MOD[m][1] / p['ts'] for m in range(p['mcs'])]
    return np.array(th), np.array(r)
def rphy(P, phy, nss, w):
    th, r = rate_table(phy, nss, w); i = np.searchsorted(th, P, side='right') - 1
    return np.where(i >= 0, r[np.clip(i, 0, None)], 0.0)
def fspl(d, f): return 20 * np.log10(np.maximum(d, 1.0)) + 20 * math.log10(f) - 27.55   # (4.2), d ≥ 1 м
# ------------------------------------------------------------------ Ш2. геометрия плана
def wall_table(constr='М', L_W1=None):
    """Потери стен по типам (2,4 / 5 / 6 ГГц). К — несущие кирпичные (W1k); L_W1 — переопределение потерь несущей стены на 5 ГГц."""
    WT = {k: list(v) for k, v in PLD['WT'].items()}
    if constr == 'К':
        WT['W1'] = list(WT['W1k']); WT['W7b'] = [x + 3 for x in WT['W1k']]
    if L_W1 is not None:
        base = WT['W1']; k = L_W1 / base[1]; WT['W1'] = [base[0] * k, float(L_W1), base[2] * k]; WT['W7b'] = [x + 3 for x in WT['W1']]
    return WT
def geometry(cls, area=None, constr=None, L_W1=None):
    code = PLAN_OF[cls]; pl = PLD['plans'][code]
    S0 = pl['area']; S = float(area) if area else S0; k = math.sqrt(S / S0)
    sc = lambda p: [round(p[0] * k, 3), round(p[1] * k, 3)]
    g = dict(cls=cls, plan=code, title=pl['title'], area=S, area_plan=S0, k=k, W=pl['W'] * k, H=pl['H'] * k,
             constr=constr or code[-1], rooms=[[n, t, [[c * k for c in r] for r in rs]] for n, t, rs in pl['rooms']],
             walls=[[a * k, b * k, c * k, d * k, t] for a, b, c, d, t in pl['walls']],
             pos=dict(entry=sc(pl['pos']['entry']), center=sc(pl['pos']['center']), sat=[sc(s) for s in pl['pos']['sat']]))
    g['WT'] = wall_table(g['constr'], L_W1)
    X, Y, Zt, N = [], [], [], []
    for name, t, rs in g['rooms']:
        for x0, y0, x1, y1 in rs:
            xs = np.arange(x0 + STEP / 2, x1 - 1e-9, STEP); ys = np.arange(y0 + STEP / 2, y1 - 1e-9, STEP)
            gx, gy = np.meshgrid(xs, ys); X += list(gx.ravel()); Y += list(gy.ravel()); Zt += [t] * gx.size; N += [name] * gx.size
    g['X'], g['Y'], g['Z'], g['N'] = np.array(X), np.array(Y), np.array(Zt), np.array(N)
    g['liv'] = np.isin(g['Z'], ['ж', 'к']); g['lrooms'] = list(dict.fromkeys(g['N'][g['liv']]))
    g['cache'] = {}
    return g
def _o(ux, uy, vx, vy, wx, wy): return np.sign((vx - ux) * (wy - uy) - (vy - uy) * (wx - ux))
def wall_loss(g, ap, X, Y, band):
    L = np.zeros(X.size); bi = BI[band]
    for x1, y1, x2, y2, t in g['walls']:
        if t == 'O': continue
        c = (_o(ap[0], ap[1], X, Y, x1, y1) != _o(ap[0], ap[1], X, Y, x2, y2)) & (_o(x1, y1, x2, y2, ap[0], ap[1]) != _o(x1, y1, x2, y2, X, Y))
        L += c * g['WT'][t][bi]
    return L
def rssi(g, ap, band='5', eirp=None, X=None, Y=None):
    """Многостеновая модель (4.5): P = ЭИИМ − L_св(d) − Σ L_w (усиление антенны клиента 0 дБи)."""
    E = EIRP_DEF[band] if eirp is None else eirp
    if X is None:
        key = (tuple(ap), band, E)
        if key not in g['cache']:
            d = np.hypot(g['X'] - ap[0], g['Y'] - ap[1]); g['cache'][key] = E - fspl(d, BANDS[band]) - wall_loss(g, ap, g['X'], g['Y'], band)
        return g['cache'][key]
    d = np.hypot(X - ap[0], Y - ap[1]); return E - fspl(d, BANDS[band]) - wall_loss(g, ap, X, Y, band)
def cable(a, b): return math.ceil(1.1 * (abs(a[0] - b[0]) + abs(a[1] - b[1])) + 1.0) if a != b else 0
def room_centers(g):
    out = []
    for name, t, rs in g['rooms']:
        if t in ('ж', 'к'):
            x0, y0, x1, y1 = max(rs, key=lambda r: (r[2] - r[0]) * (r[3] - r[1])); out.append((name, (x0 + x1) / 2, (y0 + y1) / 2))
    return out
def Ic(g, ap):
    """Индекс сложности: максимум потерь в стенах (5 ГГц) от места узла до центров жилых помещений и кухни."""
    C = room_centers(g); L = wall_loss(g, ap, np.array([c[1] for c in C]), np.array([c[2] for c in C]), '5')
    return float(L.max()), C[int(L.argmax())][0]
def Ldop(d, Pthr, band='5', z=Z['K90'], eirp=None):
    """Допустимые потери в стенах (правило И2): L_доп = ЭИИМ − L_св(d) − P_пор − z·σ."""
    E = EIRP_DEF[band] if eirp is None else eirp; return E - float(fspl(d, BANDS[band])) - Pthr - z * SIG
def classify(rooms=None, area=None):
    """Класс по числу комнат (0 — студия); проверка площади по ориентирам п. 4.7."""
    cls = 'К1' if rooms in (0, None) and (area or 0) <= 35 else 'К%d' % min(5, max(1, (rooms or 0) + 1))
    if (area or 0) > 90 and cls != 'К5' and (rooms or 0) >= 3: cls = 'К5'
    lo, hi = CLASS_AREA[cls]; warn = None
    if area and not (lo <= area <= hi): warn = 'площадь %.1f м² вне ориентира класса %s (%d–%d м²): план масштабируется, проверить замером' % (area, cls, lo, hi)
    return cls, warn
# ------------------------------------------------------------------ Ш3. требования
def breq(dev):
    rows = [(DEV[k][0], n, DEV[k][1], DEV[k][2], n * DEV[k][1] * DEV[k][2]) for k, n in dev.items() if n]
    B = (sum(r[4] for r in rows) + B_CONST) * (1 + K_ZAP)
    return dict(rows=rows, B=B, N=sum(n for n in dev.values()))
# ------------------------------------------------------------------ узлы сети и параметры моделей
def node_params(e, lv, band):
    """Параметры узла для расчёта: PHY клиента 2×2 Wi-Fi 6 (KPI), ширина 80 МГц; премиум — 160 МГц, если модель поддерживает."""
    std = e['std']
    if band == '2,4': phy, w = ('HE' if std >= 6 else 'HT'), 20
    else:
        phy = 'HE' if std >= 6 else ('VHT' if std == 5 else 'HT')
        wmax = min(e['ch'] or 80, 160 if phy != 'HT' else 40)
        w = min(wmax, 160 if (lv == 3 and AIR160[0]) else 80)
        if phy == 'HT': w = min(w, 40)
    E = e['eirp'].get(band) if e.get('eirp') else None
    est = E is None; E = (EIRP_DEF[band] if E is None else min(float(E), EIRP_MAX[band])) + D_EIRP[0]
    port = 2500 if (e.get('lan25') or (e.get('wan') or 0) >= 2500) else (1000 if (e.get('wan') or 0) >= 1000 else 100)
    lanp = 2500 if e.get('lan25') else (1000 if (e.get('wan') or 0) >= 1000 else 100)
    if e.get('sat_port'): port = min(port, e['sat_port'])
    return dict(phy=phy, w=w, nss_c=min(e['nss'] or 2, 2), nss=e['nss'] or 2, E=E, est=est, port=port, lanp=lanp)
def arch_aps(g, arch, entry_at):
    pos = g['pos']; root = pos['center'] if entry_at == 'центр' else pos['entry']; s = pos['sat']
    if arch == 'А': return [root], [0]
    if arch == 'Б': return [pos['center']], [cable(pos['entry'], pos['center'])]
    if arch.startswith('В'): return [root, s[0]], [0, (cable(root, s[0]) if arch == 'В-кабель' else 0)]
    if arch.startswith('Г'): return [root, s[0], s[1]], [0] + ([0, 0] if arch == 'Г-радио' else [cable(root, s[0]), cable(root, s[1])])
def arch_allowed(g, arch, q):
    if arch == 'Б' and (not q['cable_ok'] or q['entry_at'] == 'центр'): return False
    if arch in ('В-кабель', 'Г-кабель') and not q['cable_ok']: return False
    if arch == 'В-PL' and q['cable_ok']: return False          # Powerline — только если кабель проложить нельзя
    if arch.startswith('Г') and len(g['pos']['sat']) < 2: return False
    return True
def evaluate(g, arch, nodes, lv, entry_at='прихожая', pl_mbps=None, band='5'):
    """Ш4 + KPI для архитектуры arch и параметров узлов nodes (список node_params). Возвращает показатели табл. 4.6."""
    aps, cab = arch_aps(g, arch, entry_at); L = LEVELS[lv]
    Ps = np.array([rssi(g, a, band, nodes[i]['E']) for i, a in enumerate(aps)]); P = Ps.max(axis=0); srv = Ps.argmax(axis=0)
    out = dict(arch=arch, aps=aps, cable=cab, L=sum(cab), band=band, width=nodes[0]['w'], eirp5=nodes[0]['E'])
    out['K'] = float((P >= P_THR).mean() * 100)
    out['K90'] = float((P >= P_THR + Z['K90'] * SIG).mean() * 100); out['K95'] = float((P >= P_THR + Z['K95'] * SIG).mean() * 100)
    N, liv = g['N'], g['liv']
    out['rooms'] = {n: round(float(np.percentile(P[N == n], 10)), 2) for n in g['lrooms']}
    out['Pz'] = min(out['rooms'].values()); out['Pz_room'] = min(out['rooms'], key=out['rooms'].get); out['SNRz'] = out['Pz'] - N20
    out['Pmin'] = float(P[liv].min()); out['Kliv'] = float((P[liv] >= P_THR).mean() * 100)
    tcp = np.zeros(P.size); bh = []; cond = False
    root = nodes[0]
    for k, a in enumerate(aps):
        nd = nodes[k]; m = srv == k
        R = rphy(P[m], nd['phy'], nd['nss_c'], nd['w'])
        if k == 0: t = ETA * R
        elif arch.endswith('радио'):
            b6 = nd.get('b6', False)                                   # трёхдиапазонный узел с 6 ГГц — выделенный backhaul
            bb = '6' if b6 else band
            Pbh = float(rssi(g, aps[0], bb, root['E'] if bb == band else EIRP_DEF['6'], np.array([a[0]]), np.array([a[1]]))[0])
            Rbh = float(rphy(np.array([Pbh]), nd['phy'], nd['nss'], nd['w'])[0]); bh.append(dict(P=round(Pbh, 2), R=round(Rbh, 1), ded=b6))
            t = ETA * (np.minimum(Rbh, R) if b6 else np.where(R > 0, Rbh * R / (Rbh + R + 1e-9), 0.0))
        elif arch.endswith('кабель'): t = np.minimum(ETA * R, ETH * min(root['lanp'], nd['port']))
        else:   # Powerline: пропускная способность — по тесту на объекте
            t = ETA * R if pl_mbps is None else np.minimum(ETA * R, pl_mbps); cond = pl_mbps is None; out['pl'] = pl_mbps
        tcp[m] = t
    tcp = np.minimum(tcp, ETH * root['lanp'])                          # сервер iperf3 подключён к LAN корневого узла
    out['rooms_tcp'] = {n: round(float(np.percentile(tcp[N == n], 10)), 1) for n in g['lrooms']}
    out['TCPz'] = min(out['rooms_tcp'].values())
    tl = tcp[liv]; out['C'] = float(len(tl) / np.sum(1 / np.maximum(tl, 1e-6))) if tl.min() > 0 else 0.0   # гармоническое среднее
    out['bh'] = bh; out['conditional'] = cond; out.setdefault('pl', None)
    # проверка KPI уровня
    f = []
    if out[L['kkey']] < L['K']: f.append('K_пок(%s) %.1f %% < %d %%' % ('z=1,28' if L['kkey'] == 'K90' else 'z=1,645', out[L['kkey']], L['K']))
    if out['Pz'] < L['Pz']: f.append('P_z %.1f < %d дБм' % (out['Pz'], L['Pz']))
    if out['SNRz'] < L['SNR']: f.append('SNR_z %.1f < %d дБ' % (out['SNRz'], L['SNR']))
    if out['TCPz'] < L['TCP']: f.append('TCP_z %.0f < %d Мбит/с' % (out['TCPz'], L['TCP']))
    if lv == 3 and out['Kliv'] < 100: f.append('жилые зоны с P ≥ −67 дБм %.1f %% < 100 %%' % out['Kliv'])
    if bh and min(b['P'] for b in bh) < P_BH: f.append('P_bh %.1f < −46 дБм' % min(b['P'] for b in bh))
    out['fails'] = f; out['ok'] = not f
    out['level'] = max([0] + [l for l in (1, 2, 3) if _meets(out, l)])
    return out
def _meets(o, l):
    L = LEVELS[l]
    if l == 3 and o['Kliv'] < 100: return False
    return o[L['kkey']] >= L['K'] and o['Pz'] >= L['Pz'] and o['SNRz'] >= L['SNR'] and o['TCPz'] >= L['TCP'] and not (o['bh'] and min(b['P'] for b in o['bh']) < P_BH)
# ------------------------------------------------------------------ Ш9. модели: нормализация показателей
def k1raw(e):
    r2 = e.get('r2') or CLASS_DEF.get(e.get('cls'), (867,))[0]
    return 0.5 * r2 / 5765 + 0.25 * (e.get('nss') or 2) / 4 + 0.15 * (e['std'] == 7) + 0.10 * ('6' in e['bands'])
K1MAX = max(k1raw(e) for e in CAT)
def k3raw(e): return 0.4 * ((e.get('wan') or 0) >= 2500) + 0.3 * min(e.get('lan') or 0, 4) / 4 + 0.3 * bool(e.get('lan25'))
def k4raw(e):
    v = lambda x: 0.5 if x is None else x
    return (1 + v(e.get('iptv')) + v(e.get('vpn')) + 0.5 * v(e.get('usb')) + v(e.get('fw'))) / 4.5
def _median_price(cls):
    ps = sorted(e['price'] for e in CAT if e['src'] == 'Рынок' and e['cls'] == cls and e['type'] == 'Роутер')
    if len(ps) < 3:
        std = 7 if cls.startswith('BE') else 6 if cls.startswith('AX') else 5 if cls.startswith('AC') else 4
        ps = sorted(e['price'] for e in CAT if e['src'] == 'Рынок' and e['std'] == std and e['type'] == 'Роутер') or sorted(e['price'] for e in CAT if e['type'] == 'Роутер')
    n = len(ps); return float(ps[n // 2] if n % 2 else (ps[n // 2 - 1] + ps[n // 2]) / 2)
def user_item(u, idx=0):
    """Пользовательское оборудование: обязательные поля — name, type, std, bands, wan, lan; остальное — по умолчанию (оценка)."""
    req = ['name', 'type', 'std', 'bands', 'wan', 'lan']; miss = [k for k in req if u.get(k) in (None, '', [])]
    if miss: raise ValueError('не заполнены обязательные поля: ' + ', '.join(miss))
    warn = []; std = int(str(u['std']).replace('Wi-Fi ', '').replace('6E', '6'))
    if std not in (4, 5, 6, 7): raise ValueError('стандарт Wi-Fi: 4, 5, 6, 6E или 7')
    if u['wan'] not in (100, 1000, 2500, 5000, 10000): raise ValueError('скорость WAN: 100, 1000, 2500, 5000 или 10000 Мбит/с')
    cls = u.get('cls') or STD_CLASS[std]; d = CLASS_DEF.get(cls, CLASS_DEF[STD_CLASS[std]])
    eirp = {b: u.get('eirp', {}).get(b) for b in ('2,4', '5', '6')}
    for b, E in eirp.items():
        if E is not None:
            if not (0 <= E <= 36): raise ValueError('ЭИИМ %s ГГц: допустимо 0–36 дБм' % b)
            if E > EIRP_MAX[b]: warn.append('ЭИИМ %s ГГц %.0f дБм выше нормы РФ (%.0f дБм): в расчёте принято %.0f дБм, мощность в настройках снизить' % (b, E, EIRP_MAX[b], EIRP_MAX[b]))
    est = [k for k in ('eirp', 'cls', 'nss', 'ch', 'pw') if u.get(k) in (None, {}, '')]
    e = dict(id='U%d' % (idx + 1), name=u['name'], brand=u.get('brand', ''), type=u['type'], std=std, wifi='Wi-Fi %s' % u['std'], cls=cls,
             bands=list(u['bands']), nss=u.get('nss') or d[2], ch=u.get('ch') or d[1], r2=u.get('r2') or d[0], wan=u['wan'], lan=u['lan'],
             lan25=bool(u.get('lan25')), u=u.get('u', 1), mesh=u.get('mesh') or 'не указан', src='Пользователь',
             price=float(u.get('price') or _median_price(cls)), price_est=not u.get('price'), owned=bool(u.get('owned')), eirp=eirp, tariff_max=u.get('tariff_max'),
             dev_max=u.get('dev_max'), pw=u.get('pw') or d[3], vpn=u.get('vpn'), iptv=u.get('iptv'), usb=u.get('usb'), fw=u.get('fw'),
             sale_off=False, nocat=False, sat_port=u.get('sat_port'), url=None, estimate=bool(est), est_fields=est, warn=warn)
    return e
# ------------------------------------------------------------------ Ш9. фильтры
ROOT_TYPES = ('Роутер', 'Интернет-центр', 'Mesh-система')
def filters(e, q, lv):
    """Причины исключения модели (пустой список — модель допускается). Пользовательская модель рассчитывается всегда."""
    L = LEVELS[lv]; r = []
    if e.get('sale_off'): r.append('распродажа остатков (заказ партии не планируется)')
    if e['type'] not in ROOT_TYPES: r.append('тип «%s» — не корневой узел' % e['type'])
    if e['std'] < L['std']: r.append('стандарт %s ниже требования уровня (Wi-Fi %d)' % (e.get('wifi', e['std']), L['std']))
    if '5' not in e['bands']: r.append('нет диапазона 5 ГГц')
    if q.get('need6') and '6' not in e['bands']: r.append('нет диапазона 6 ГГц')
    if not q.get('need6') and '6' in e['bands'] and e['src'] != 'Пользователь': r.append('диапазон 6 ГГц — пакет П4-6G только по запросу абонента (И3)')
    wmin = max(q['tariff'], L['wan'])
    if (e.get('wan') or 0) < wmin: r.append('WAN %s Мбит/с < %d Мбит/с' % (e.get('wan'), wmin))
    if e.get('tariff_max') and e['tariff_max'] < q['tariff']: r.append('«тариф до» %d < %d Мбит/с' % (e['tariff_max'], q['tariff']))
    nd = q['_N']
    if e.get('dev_max') and e['dev_max'] < 1.25 * nd: r.append('клиентов до %d < 1,25 × %d' % (e['dev_max'], nd))
    for k, lab in (('iptv', 'IPTV'), ('vpn', 'VPN')):
        if q.get(k) and e.get(k) == 0: r.append('нет %s' % lab)
    return r
def notes_of(e, q):
    n = []
    for k, lab in (('iptv', 'IPTV'), ('vpn', 'VPN')):
        if q.get(k) and e.get(k) is None: n.append('%s — уточнить' % lab)
        if q.get(k) and e.get(k) == 0.5: n.append('%s — частично' % lab)
    if e.get('nocat'): n.append('нет карточки в каталоге сайта К Телеком')
    if e.get('sat_port'): n.append('порты спутника %d Мбит/с' % e['sat_port'])
    if all(v is None for v in e['eirp'].values()): n.append('ЭИИМ по умолчанию (оценка)')
    if e.get('pw_default'): n.append('мощность по классу (оценка)')
    return n
def configs(e):
    """Варианты числа узлов: роутер — 1 узел или n одинаковых узлов одной Mesh-экосистемы; комплект — n ≤ u узлов (докупается комплект)."""
    meshok = e.get('mesh') not in (None, 'нет', 'не подтверждён', 'не указан')
    if e['type'] == 'Mesh-система':
        return [(n, math.ceil(n / e['u'])) for n in (2, 3)]
    return [(1, 1)] + ([(2, 2), (3, 3)] if meshok else [])
def tco(price_eq, L, runs, nodes_n, pw):
    cab = L * (CAB + DUCT); lay = L * LAY + 2 * RJ * runs; st = SET1 if nodes_n == 1 else SET2
    capex = price_eq + cab + lay + st; opex = pw * nodes_n * 8760 / 1000 * TARIFF * ANN
    return dict(eq=price_eq, cab=cab, lay=lay, set=st, capex=capex, opex=opex, tco=capex + opex)
def run_model(g, e, q, lv):
    """Для модели — архитектуры по порядку дерева (ORDER) до первой, где выполнены KPI уровня."""
    nodes1 = node_params(e, lv, '5'); nodes1['b6'] = '6' in e['bands']
    best_fail = None
    for n, kits in configs(e):
        for arch in ORDER:
            na = {'А': 1, 'Б': 1}.get(arch, 2 if arch.startswith('В') else 3)
            if na != n or not arch_allowed(g, arch, q): continue
            o = evaluate(g, arch, [nodes1] * n, lv, q['entry_at'], q.get('pl_mbps'))
            runs = sum(1 for c in o['cable'] if c)
            buy = kits - (1 if e.get('owned') else 0)
            pl_cost = q.get('pl_cost') if arch == 'В-PL' else 0
            cost = tco(buy * e['price'] + (pl_cost or 0), o['L'], runs, n, e['pw'])
            o.update(n=n, kits=kits, buy=buy, cost=cost, plCost=pl_cost)
            o['fails'].extend(capacity_issues(o, q))
            if o['conditional']:
                o['fails'].append('нужен тест Powerline в D4')
            if q.get('budget') and cost['capex'] > q['budget']:
                o['fails'].append('CAPEX %.0f ₽ > бюджета %.0f ₽' % (cost['capex'], q['budget']))
            if q.get('budget') and pl_cost is None:
                o['fails'].append('для проверки бюджета нужна стоимость Powerline в D5')
            if not o['fails']:
                return o, None
            def rank_fail(x):
                return x['ok'], x['level'], x['TCPz']
            if best_fail is None or rank_fail(o) > rank_fail(best_fail):
                best_fail = o
    return None, best_fail

def capacity_issues(o, q):
    issues = []
    if o['C'] < q['_Beff']:
        issues.append('C %.0f < B_эфф %.0f' % (o['C'], q['_Beff']))
    if o.get('pl') is not None and o['pl'] < q['_Beff']:
        issues.append('Powerline %.0f < B_эфф %.0f' % (o['pl'], q['_Beff']))
    return issues

# ------------------------------------------------------------------ главный расчёт
DEFAULTS = dict(cls=None, rooms=None, area=None, constr=None, L_W1=None, entry_at='прихожая', cable_ok=True, tariff=500,
                dev=dict(tv=1, console=1, laptop=2, phone=3, tablet=1, iot=8), iptv=False, vpn=False, level=2, need6=False,
                budget=None, user=[], pl_mbps=None, catalog=True, d_eirp=0.0, air160=True, robust=True)
def calc(params):
    q = dict(copy.deepcopy(DEFAULTS)); q.update(params or {})
    if q.get('pl_cost') is not None and (not math.isfinite(q['pl_cost']) or q['pl_cost'] < 0):
        raise ValueError('Проверьте стоимость Powerline')
    lv = int(q['level']); L = LEVELS[lv]; R = dict(version=VERSION, input={k: v for k, v in q.items() if not k.startswith('_')})
    D_EIRP[0] = float(q.get('d_eirp') or 0.0); AIR160[0] = bool(q.get('air160', True))
    # Ш2
    cls, warn = (q['cls'], None) if q['cls'] else classify(q['rooms'], q['area'])
    if q['cls'] and q['area']:
        lo, hi = CLASS_AREA[cls]
        if not (lo <= q['area'] <= hi): warn = 'площадь %.1f м² вне ориентира класса %s (%d–%d м²)' % (q['area'], cls, lo, hi)
    g = geometry(cls, q['area'], q['constr'], q['L_W1'])
    code = '%s-%s-%s' % (cls, g['plan'].split('-')[1], g['constr'])
    root = g['pos']['center'] if q['entry_at'] == 'центр' else g['pos']['entry']
    sh2 = dict(cls=cls, code=code, plan=g['plan'], area=round(g['area'], 1), k=round(g['k'], 3), warn=warn, constr=g['constr'],
               W1=[round(x, 1) for x in g['WT']['W1']])
    for lab, ap in (('у ввода', root), ('в центре', g['pos']['center'])):
        ic, room = Ic(g, ap); dmax = float(np.hypot(g['X'][g['liv']] - ap[0], g['Y'][g['liv']] - ap[1]).max())
        ld = Ldop(dmax, L['Pz']); sh2['ic_' + ('A' if lab == 'у ввода' else 'B')] = dict(Ic=ic, room=room, dmax=round(dmax, 2), Ldop=round(ld, 1), one_node=ic <= ld)
    R['sh2'] = sh2
    # Ш3
    b = breq(q['dev']); q['_N'] = b['N']; q['_Beff'] = min(b['B'], q['tariff'])
    R['sh3'] = dict(B=round(b['B'], 2), Beff=round(q['_Beff'], 1), N=b['N'], rows=b['rows'], level=lv, kpi=L,
                    note='B_эфф = min(B_треб, тариф) сравнивается с ёмкостью сети C (гармоническое среднее TCP по жилой площади)')
    # Ш4–Ш5: эталонный узел
    tree, arch_ref = ref_tree(g, q, lv)
    # проверка устойчивости решения Ш5: площадь ±5 %, потери несущей стены ±2 дБ
    rob = []
    W15 = g['WT']['W1'][1]
    for lab, kw in ([] if not q.get('robust', True) else (('S −5 %', dict(area=g['area'] * 0.95)), ('S +5 %', dict(area=g['area'] * 1.05)), ('W1 −2 дБ', dict(L_W1=W15 - 2)), ('W1 +2 дБ', dict(L_W1=W15 + 2)))):
        gg = geometry(cls, kw.get('area', g['area']), g['constr'], kw.get('L_W1', q['L_W1']))
        _, ar = ref_tree(gg, q, lv); rob.append((lab, ar['arch'] if ar else None))
    R['robust'] = dict(variants=rob, stable=all(a == (arch_ref['arch'] if arch_ref else None) for _, a in rob))
    if not R['robust']['stable']:
        R['robust']['note'] = 'решение на границе: при малом изменении площади или потерь стены архитектура меняется; выполнить замер «до» (блок H чек-листа) и при сомнении принять более надёжный вариант'
    R['tree'] = tree; R['arch_ref'] = None if arch_ref is None else {k: arch_ref[k] for k in ('arch', 'aps', 'cable', 'L', 'K90', 'K95', 'Pz', 'SNRz', 'TCPz', 'C', 'rooms', 'bh', 'n')}
    R['flag'] = None if arch_ref else 'типовые архитектуры не обеспечивают KPI уровня — нужен индивидуальный проект (Ш6) с замерами; см. условные варианты (Powerline после теста)'
    # Ш9: каталог + пользовательское оборудование
    items = (list(CAT) if q.get('catalog', True) else []) + [user_item(u, i) for i, u in enumerate(q.get('user') or [])]
    excl, cand = [], []
    for e in items:
        rs = filters(e, q, lv)
        if rs and e['src'] != 'Пользователь': excl.append(dict(id=e['id'], name=e['name'], src=e['src'], why=rs)); continue
        o, bf = run_model(g, e, q, lv)
        if o is None or rs:
            why = rs + (['нет подходящей схемы, ближайшая — %s' % bf['arch']] + bf['fails'][:2] if bf and not rs else [])
            if o is not None and rs: why = rs
            if e['src'] == 'Пользователь' and len(configs(e)) == 1: why = why + ['Mesh-экосистема не указана — варианты из 2–3 узлов не рассчитывались']
            excl.append(dict(id=e['id'], name=e['name'], src=e['src'], why=why, best=None if not bf else dict(arch=bf['arch'], level=bf['level'], TCPz=round(bf['TCPz']), Pz=round(bf['Pz'], 1), cond=bool(bf.get('conditional'))),
                             user=e['src'] == 'Пользователь', warn=e.get('warn', []), estimate=e.get('estimate', False)))
            continue
        cand.append(dict(e=e, o=o))
    # ценовой сегмент уровня (И3): в ранжирование входят варианты, у которых цена оборудования не выше границы сегмента
    cap = SEG_CAP[lv]; above = []
    if cap is not None:
        above = [c for c in cand if c['o']['cost']['eq'] > cap and c['e']['src'] == 'Рынок']
        pool = [c for c in cand if c not in above]
        if pool or not cand: cand = pool
        else: above = []; R['seg_note'] = 'нет вариантов в ценовом сегменте уровня — показаны варианты дороже %.0f руб.' % cap
    for c in above: excl.append(dict(id=c['e']['id'], name=c['e']['name'], src=c['e']['src'], why=['оборудование %.0f руб. выше границы сегмента уровня %.0f руб.' % (c['o']['cost']['eq'], cap)], seg=True))
    # ранжирование: S = Σ w_j·k_j (веса AHP уровня)
    w = AHP[L['ahp']]
    if cand:
        tmax = max(c['o']['TCPz'] for c in cand)
        tmin_tco = min([c['o']['cost']['tco'] for c in cand if not c['e'].get('owned')] or [c['o']['cost']['tco'] for c in cand])
        for c in cand:
            e, o = c['e'], c['o']
            k1 = 0.5 * o['TCPz'] / tmax + 0.5 * min(1.0, k1raw(e) / K1MAX)
            k2 = 0.5 * o[L['kkey']] / 100 + 0.5 * min(1.0, max(0.0, (o['Pz'] - L['Pz']) / 10))
            k3 = k3raw(e); k4 = k4raw(e); k5 = min(1.0, tmin_tco / o['cost']['tco'])
            c['k'] = [k1, k2, k3, k4, k5]; c['S'] = sum(a * b for a, b in zip(w, c['k']))
        cand.sort(key=lambda c: (-round(c['S'], 6), c['e']['src'] != 'К Телеком', c['o']['cost']['tco']))
    def card(c, role):
        e, o = c['e'], c['o']; cs = o['cost']
        return dict(role=role, id=e['id'], name=e['name'], src=e['src'], type=e['type'], wifi=e.get('wifi'), cls=e['cls'], n=o['n'], kits=o['kits'],
                    arch=o['arch'], arch_name=ARCH_NAME[o['arch']], width=o['width'], eirp5=o['eirp5'], plCost=o['plCost'], incomplete=o['plCost'] is None, aps=o['aps'], cable=o['cable'], L=o['L'], K90=round(o['K90'], 1), K95=round(o['K95'], 1),
                    Pz=round(o['Pz'], 1), Pz_room=o['Pz_room'], SNRz=round(o['SNRz'], 1), TCPz=round(o['TCPz']), C=round(o['C']), bh=o['bh'], rooms=o['rooms'],
                    margin=dict(Pz=round(o['Pz'] - L['Pz'], 1), TCP=round(o['TCPz'] / L['TCP'], 2), C=round(o['C'] / max(q['_Beff'], 1e-9), 2)),
                    price=e['price'], buy=o.get('buy', o['kits']), eq=cs['eq'], capex=round(cs['capex']), opex=round(cs['opex']), tco=round(cs['tco']),
                    rub_m2=round(cs['tco'] / g['area']), rub_mbps=round(cs['tco'] / o['TCPz'], 1), k=[round(x, 3) for x in c['k']], S=round(c['S'], 3),
                    notes=notes_of(e, q) + (['выше ценового сегмента уровня (%.0f руб.)' % SEG_CAP[lv]] if SEG_CAP[lv] and cs['eq'] > SEG_CAP[lv] else []) + (['пользовательское' + (': первый узел уже есть' if e.get('owned') else '') + ('; цена узла %.0f руб. — медиана рынка (оценка)' % e['price'] if e.get('price_est') and o.get('buy', 1) else '')] if e['src'] == 'Пользователь' else [])
                          + (['Смета неполная. Цена адаптеров и коротких кабелей Powerline не указана.' if o['plCost'] is None else 'Комплект Powerline с кабелями учтён в стоимости оборудования (%.0f ₽)' % o['plCost']] if o['arch'] == 'В-PL' else []) + (['оценка: ' + ', '.join(e['est_fields'])] if e.get('estimate') else []) + e.get('warn', []),
                    url=e.get('url'))
    rec = {}
    kt = [c for c in cand if c['e']['src'] == 'К Телеком']
    if cand:
        opt = kt[0] if kt else cand[0]
        rec['opt'] = card(opt, 'оптимум'); 
        if not kt: rec['opt']['notes'].insert(0, 'нет в каталоге К Телеком: ни одна модель парка не проходит фильтры и KPI')
        rest = [c for c in cand if c is not opt]
        if rest:
            eco = min(rest, key=lambda c: (round(c['o']['cost']['tco']), c['e']['src'] != 'К Телеком', -c['S'])); rec['eco'] = card(eco, 'эконом')
            rest2 = [c for c in rest if c is not eco]
            if rest2:
                res_ = max(rest2, key=lambda c: (round(c['o']['TCPz']), c['S'])); rec['res'] = card(res_, 'запас')
        mk = [c for c in cand if c['e']['src'] == 'Рынок']
        if mk: rec['best_market'] = card(mk[0], 'лучший рынка')
        us = [c for c in cand if c['e']['src'] == 'Пользователь']
        if us: rec['user'] = [card(c, 'пользовательское') for c in us]
    if not kt and q.get('catalog', True):   # в парке нет подходящей модели: ближайший вариант парка без требования к стандарту (для объяснения)
        fb = []
        for e in CAT:
            if e['src'] != 'К Телеком' or [x for x in filters(e, q, lv) if not x.startswith('стандарт')]: continue
            o, bf = run_model(g, e, q, lv); x = o or bf
            if x: fb.append((e, x, o is not None))
        if fb:
            e, x, ok = max(fb, key=lambda t: (t[2], t[1]['level'], t[1]['TCPz'], -t[0]['price']))
            reasons = (['у модели %s, требуется Wi-Fi %d' % (e['wifi'], L['std'])] if e['std'] < L['std'] else []) + x['fails']
            why = 'Ближайший вариант не подходит, поскольку ' + ', '.join(reasons)
            rec['kt_fallback'] = dict(id=e['id'], name=e['name'], wifi=e['wifi'], n=x['n'], arch=x['arch'], TCPz=round(x['TCPz']), Pz=round(x['Pz'], 1), level=x['level'], kpi_ok=ok,
                                      conditional=bool(x.get('conditional')), why=why)
    R['rec'] = rec
    if not cand:   # нет ни одного варианта: максимально достижимый уровень (для объяснения)
        be = [x for x in excl if x.get('best')]
        if be:
            x = max(be, key=lambda x: (x['best']['level'], x['best']['TCPz']))
            cnd = x['best'].get('cond')
            R['best_effort'] = dict(name=x['name'], src=x['src'], **x['best'], why='нет подходящего варианта для уровня «%s»; ' % L['name'] +
                                    ('условный вариант — %s: нужен тест Powerline ≥ %.0f Мбит/с (B_эфф)' % (ARCH_NAME[x['best']['arch']], math.ceil(q['_Beff'])) if cnd else ', '.join(x['why'])))
    R['rank'] = [dict(id=c['e']['id'], name=c['e']['name'], src=c['e']['src'], n=c['o']['n'], arch=c['o']['arch'], TCPz=round(c['o']['TCPz']),
                      Pz=round(c['o']['Pz'], 1), tco=round(c['o']['cost']['tco']), S=round(c['S'], 3), k=[round(x, 3) for x in c['k']]) for c in cand]
    R['excluded'] = excl
    R['counts'] = dict(total=len(items), passed=len(cand), passed_kt=len(kt), excluded=len(excl))
    # Ш6–Ш8, Ш12 для рекомендованного варианта
    if 'opt' in rec:
        o = rec['opt']; R['sh6'] = dict(aps=o['aps'], roles=['корневой узел'] + ['спутник %d' % i for i in range(1, o['n'])], cable=o['cable'])
        R['sh7'] = freq_plan(o, lv); R['sh8'] = cable_journal(g, o, q); R['sh12'] = passport(g, o, lv)
    R['geom'] = dict(W=round(g['W'], 2), H=round(g['H'], 2), pos=g['pos'], rooms=g['rooms'], walls=g['walls'])
    return R
def ref_tree(g, q, lv):
    """Ш5: дерево решений для эталонного узла (AX3000 80 МГц, ЭИИМ по умолчанию; премиум — BE3600 160 МГц, LAN 2,5 Гбит/с)."""
    ref = dict(std=7 if lv == 3 else 6, nss=2, ch=160, wan=2500 if lv == 3 else 1000, lan25=lv == 3, eirp={}, bands=['2,4', '5'])
    nref = node_params(ref, lv, '5'); tree = []; arch_ref = None
    for arch in ORDER:
        if not arch_allowed(g, arch, q): tree.append(dict(arch=arch, skip=True)); continue
        n = {'А': 1, 'Б': 1}.get(arch, 2 if arch.startswith('В') else 3)
        o = evaluate(g, arch, [nref] * n, lv, q['entry_at'], q.get('pl_mbps'))
        issues = capacity_issues(o, q)
        tree.append(dict(arch=arch, skip=False, ok=o['ok'] and not issues, cond=o['conditional'], fails=o['fails'] + issues,
                         K90=round(o['K90'], 1), K95=round(o['K95'], 1), Pz=round(o['Pz'], 1), TCPz=round(o['TCPz']), C=round(o['C']), L=o['L'], level=o['level'], bh=o['bh']))
        if arch_ref is None and tree[-1]['ok'] and not o['conditional']: arch_ref = dict(o, n=n)
    return tree, arch_ref
def freq_plan(o, lv):
    w = o['width']
    p = ['2,4 ГГц: 20 МГц, каналы 1 / 6 / 11 (наименее загруженный по обзору эфира), ЭИИМ ≤ 20 дБм',
         '5 ГГц: %d МГц; %s; ЭИИМ ≤ 23 дБм; полоса 5470–5650 МГц (каналы 100–128) в РФ не выделена' % (w, 'каналы 36–64 (160 МГц — только при свободном эфире)' if w == 160 else 'блоки 36–48, 52–64, 132–144 или 149–161')]
    if o['n'] > 1:
        p.append('Mesh: один SSID, 802.11k/v; ' + ('один канал 5 ГГц для всех узлов (беспроводной backhaul)' if o['arch'].endswith('радио') else 'связь через электропроводку (Powerline), проверьте скорость между розетками' if o['arch'] == 'В-PL' else 'узлы на разных непересекающихся каналах 5 ГГц при наличии свободных каналов (кабельный backhaul)'))
    p += ['WPA3 (или WPA2/WPA3 Transitional), WPS выключен, пароль администратора сменён, прошивка обновлена', 'отдельный SSID/VLAN для гостей и IoT' + (' (обязательно для премиума)' if lv == 3 else '')]
    return p
def cable_journal(g, o, q):
    j = []; e0 = g['pos']['entry']
    for i, (a, L) in enumerate(zip(o['aps'], o['cable'])):
        if L: j.append(dict(n=len(j) + 1, frm='ввод (прихожая)' if o['arch'] == 'Б' or q['entry_at'] != 'центр' else 'центр', to='корневой узел' if o['arch'] == 'Б' else 'спутник %d' % i,
                            L=L, cat='U/UTP кат. 5e (2,5GBASE-T до 100 м, IEEE 802.3bz)', route='плинтус-канал / кабель-канал'))
    return j
def passport(g, o, lv):
    """Прогноз для верификации (Ш11): уровень в центрах жилых помещений, ожидаемый TCP в худшей зоне."""
    pts = room_centers(g); out = []
    for name, x, y in pts:
        P = max(float(rssi(g, a, '5', o['eirp5'], np.array([x]), np.array([y]))[0]) for a in o['aps'])
        out.append(dict(room=name, x=round(x, 2), y=round(y, 2), P=round(P, 1)))
    return dict(points=out, Pz=o['Pz'], TCPz=o['TCPz'], kpi=LEVELS[lv]['name'])
if __name__ == '__main__':
    r = calc(dict(cls='К3', level=2, tariff=500))
    print(json.dumps({k: r[k] for k in ('sh2', 'counts', 'arch_ref')}, ensure_ascii=False, default=float)[:1500])
    for k, v in r['rec'].items():
        if isinstance(v, dict): print(k, v['name'], v['src'], v['n'], v['arch'], v['TCPz'], v['Pz'], v['tco'], v['S'], v['notes'])
