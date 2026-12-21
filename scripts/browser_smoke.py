"""Проверка автономной сборки в установленном Chrome. Используется временная копия сайта."""
from pathlib import Path
import json
import tempfile
import shutil
import subprocess

root = Path(__file__).resolve().parents[1] / 'offline'
browser = shutil.which('google-chrome') or shutil.which('chromium')
if not browser:
    raise SystemExit('Для этой проверки нужен Chrome или Chromium')

probe = r"""
<script>
window.addEventListener("load", () => {
  const values = VALUES;
  const form = document.getElementById("nc-form");
  for (const [k,v] of Object.entries(values)) {
    const field = form.elements[k];
    field.value = v;
    field.dispatchEvent(new Event("change", {bubbles:true}));
  }
  document.getElementById("nc-run").click();
  const out = document.getElementById("nc-out");
  const text = out.querySelector(".nc-pv-out")?.textContent || "";
  const ok = text.includes("EXPECTED") && out.querySelector("svg") &&
    !document.getElementById("nc-json").hidden && !/NaN|undefined/.test(text);
  document.body.dataset.smoke = ok ? "passed" : "failed";
});
</script>
"""
cases = [
    (1350, dict(rooms=2,dev_tv=2), "В-кабель"),
    (390, dict(rooms=3,dev_tv=2,dev_laptop=3,dev_phone=4,dev_iot=10,cable_ok="",pl_mbps=500,pl_cost=2500), "В-PL"),
    (1350, dict(rooms=0,level=3,tariff=1000,air160="",dev_console=0,dev_laptop=1,dev_phone=1,dev_pc=0,dev_iot=2), "5 ГГц: 80 МГц"),
]
with tempfile.TemporaryDirectory() as work:
    root = shutil.copytree(root, Path(work) / "offline")
    for i, (width, fields, expected) in enumerate(cases):
        script = probe.replace('VALUES', json.dumps(fields)).replace('EXPECTED', expected)
        page = root / ('test-%d.html' % i)
        page.write_text((root/'calculator.html').read_text(encoding='utf-8').replace('</body>',script+'</body>'), encoding='utf-8')
        result = subprocess.run([browser, '--headless', '--disable-gpu', '--disable-background-networking',
                                 '--window-size=%d,900' % width, '--virtual-time-budget=5000', '--dump-dom', page.as_uri()],
                                capture_output=True, timeout=45)
        if result.returncode or b'data-smoke="passed"' not in result.stdout:
            print(result.stderr.decode(errors='replace')[-700:])
            raise SystemExit(f'Проверка Chrome не прошла для {expected}, ширина {width}')
        print(f'Chrome, {width}px — {expected} OK')
