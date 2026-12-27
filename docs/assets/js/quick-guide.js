(function (root) {
  "use strict";

  const preference = "netcalc.quick-guide.dismissed";
  const guides = new WeakMap();
  const icons = {
    home: '<path d="m3 10 9-7 9 7v10H3zM9 20v-6h6v6"/>',
    wifi: '<path d="M3 9a14 14 0 0 1 18 0M6 13a9 9 0 0 1 12 0m-9 4a4 4 0 0 1 6 0"/><circle cx="12" cy="21" r="1" fill="currentColor" stroke="none"/>',
    plan: '<path d="M3 3h18v18H3zM3 11h7V3m4 8h7m-7 0v5m0 4v1"/>',
    router: '<rect x="3" y="12" width="18" height="8" rx="2"/><path d="M6 12V5m12 7V5m-11 11h1m3 0h1m3 0h1"/>',
    results: '<path d="M4 4v16h16M8 16v-3m4 3V9m4 7V6"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  };

  function icon(name) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${icons[name]}</svg>`;
  }

  function step(symbol, heading, content) {
    return `<li><span class="qg-icon">${icon(symbol)}</span><div><h3>${heading}</h3><p>${content}</p></div></li>`;
  }

  function skipOnOpen() {
    try {
      return root.localStorage.getItem(preference) === "1";
    } catch {
      return false;
    }
  }

  function mount(button, form) {
    if (!button || !form) return;
    if (guides.has(form)) return guides.get(form);

    const document = form.ownerDocument;
    const dialog = document.createElement("dialog");
    if (typeof dialog.showModal !== "function") return;
    dialog.className = "qg-dialog";
    dialog.id = "nc-quick-guide";
    dialog.setAttribute("aria-labelledby", "nc-quick-guide-title");
    dialog.innerHTML = `
      <header class="qg-header">
        <h2 id="nc-quick-guide-title" tabindex="-1" autofocus>Быстрый старт</h2>
        <p>Подберите оборудование для домашнего Wi‑Fi за несколько шагов.</p>
        <button class="qg-close" type="button" aria-label="Закрыть методичку">${icon("close")}</button>
      </header>
      <div class="qg-steps qg-choice">
        <div class="qg-routes">
          <button type="button" class="qg-demo">${icon("results")} Посмотреть пример</button>
          <button type="button" class="qg-tour">${icon("plan")} Обучение в редакторе</button>
        </div>
        <ol>
          ${step("home","Квартира","Для быстрой оценки укажите площадь и число комнат. Если есть чертёж, откройте планировщик.")}
          ${step("wifi","Нагрузка","Введите тариф и число устройств, которые работают одновременно. ПК и ТВ из применённого плана уже учтены.")}
          ${step("router","Подбор","Задайте бюджет и нажмите «Рассчитать». Проверьте слабые зоны на карте. Для своей проводной сети откройте монтажный комплект.")}
        </ol>
      </div>
      <footer class="qg-footer">
        <label class="qg-preference"><input type="checkbox"> Больше не показывать при открытии</label>
        <button class="qg-start" type="button">Начать расчёт ${icon("arrow")}</button>
      </footer>`;

    dialog.querySelector(".qg-demo").addEventListener("click",()=>{
      dialog.close();
      document.getElementById("flow-demo")?.click();
    });
    dialog.querySelector(".qg-tour").addEventListener("click",()=>{
      dialog.close();
      document.querySelector("[data-studio-open]")?.click();
      document.querySelector(".rs[open] [data-a=lesson]")?.click();
    });
    const close = dialog.querySelector(".qg-close");
    const start = dialog.querySelector(".qg-start");
    const skip = dialog.querySelector("input");
    const steps = dialog.querySelector(".qg-steps");
    let dismissed = skipOnOpen();

    function open() {
      if (dialog.open) return;
      skip.checked = dismissed;
      dialog.showModal();
      steps.scrollTop = 0;
    }

    skip.addEventListener("change", () => {
      dismissed = skip.checked;
      try {
        if (dismissed) root.localStorage.setItem(preference, "1");
        else root.localStorage.removeItem(preference);
      } catch {
        // Методичка работает и при отключённом хранилище браузера.
      }
    });
    close.addEventListener("click", () => dialog.close());
    start.addEventListener("click", () => {
      dialog.close();
      const firstField = form.querySelector('select:not(:disabled), input:not([type="hidden"]):not(:disabled), textarea:not(:disabled)');
      firstField?.focus();
    });
    button.classList.add("qg-trigger");
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-controls", dialog.id);
    button.addEventListener("click", open);

    document.body.append(dialog);
    guides.set(form, dialog);
    const welcome=()=>{ if(!dismissed && !form.closest("[hidden]") && ["","#calculator"].includes(root.location.hash)) open(); };
    document.addEventListener("nw-enter", welcome);
    welcome();
    return dialog;
  }

  root.QuickGuide = { mount };
})(globalThis);
