"""Пересчитать ожидаемые значения 31 сценария в новом каталоге или сверить их с сохранёнными."""
import json
import sys
from pathlib import Path
import engine_i4 as E

def brief(r):
    o = r['rec'].get('opt'); a = r['arch_ref']
    return dict(code=r['sh2']['code'], Ic_A=r['sh2']['ic_A']['Ic'], Ldop_A=r['sh2']['ic_A']['Ldop'], B=r['sh3']['B'], N=r['sh3']['N'],
                arch_ref=a['arch'] if a else None, TCP_ref=round(a['TCPz']) if a else None, L_ref=a['L'] if a else None, Pz_ref=round(a['Pz'], 1) if a else None,
                K_ref=round(a['K95' if r['input']['level'] == 3 else 'K90'], 1) if a else None, flag=r['flag'],
                opt=None if not o else dict(id=o['id'], name=o['name'], src=o['src'], n=o['n'], arch=o['arch'], L=o['L'], TCPz=o['TCPz'], Pz=o['Pz'], K90=o['K90'], K95=o['K95'],
                                            SNRz=o['SNRz'], C=o['C'], capex=o['capex'], opex=o['opex'], tco=o['tco'], rub_m2=o['rub_m2'], S=o['S'], notes=o['notes']),
                alt={k: dict(id=v['id'], name=v['name'], src=v['src'], n=v['n'], arch=v['arch'], TCPz=v['TCPz'], tco=v['tco'], S=v['S']) for k, v in r['rec'].items() if k in ('eco', 'res', 'best_market')},
                user=[dict(name=u['name'], arch=u['arch'], n=u['n'], TCPz=u['TCPz'], tco=u['tco'], S=u['S'], notes=u['notes']) for u in r['rec'].get('user', [])],
                user_excl=[x for x in r['excluded'] if x.get('user')], counts=r['counts'], seg_note=r.get('seg_note'), kt_fallback=r['rec'].get('kt_fallback'), best_effort=r.get('best_effort'),
                robust=r['robust'], tree=[(t['arch'], 'skip' if t['skip'] else ('ok' if t['ok'] else 'нет'), t.get('TCPz'), t.get('L')) for t in r['tree']])

def main():
    directory = E.ROOT / "tests/fixtures"
    for suffix in ("base", "spec"):
        path = directory / ("cases_i4_" + suffix + ".json")
        group = json.loads(path.read_text(encoding="utf-8"))
        cases = group["cases"]
        dirty = []
        for c in cases:
            result = json.loads(json.dumps(brief(E.calc(c["input"])), default=float))
            if result != c["expect"]:
                dirty.append(c["id"])
                c["expect"] = result
        print(suffix, len(cases), "различия", dirty)
        if len(sys.argv) > 1:
            out = Path(sys.argv[1])
            out.mkdir(parents=True, exist_ok=True)
            data = dict(version=E.VERSION, date="21.12.2026", source="reference/engine_i4.py", cases=cases)
            header = json.dumps({k:v for k,v in data.items() if k != "cases"}, ensure_ascii=False, separators=(",",":"))
            lines = [json.dumps(c, ensure_ascii=False, separators=(",",":")) for c in cases]
            (out/path.name).write_text(header[:-1] + ',"cases":[\n' + ',\n'.join(lines) + '\n]}\n', encoding="utf-8")
        elif dirty or group["version"] != E.VERSION:
            raise SystemExit(1)


if __name__ == "__main__":
    main()
