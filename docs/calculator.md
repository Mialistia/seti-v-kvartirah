---
hide:
  - navigation
  - toc
---

# Калькулятор сети

<div class="nw-intro" markdown="1">

Заполните параметры квартиры или выберите готовую планировку. Расчёт выполняется в вашем браузере.

[Чек-лист](chek-list.md) · [Как устроен расчёт](#method) · [Формат роутеров](router-format.md) · [Словарь](#terms)

</div>

<div id="models"></div><div id="planner"></div>
<div id="netcalc" class="netcalc" markdown="0"><p>Для работы калькулятора нужен JavaScript.</p></div>

## Методика расчёта {#method}

Калькулятор считает прямо в браузере, данные никуда не отправляются. Расчёт ведётся по методике И4 «Методика и алгоритм подбора оборудования»: класс квартиры и индекс сложности (Ш2), требования к скорости и KPI уровня (Ш3), покрытие и дерево архитектур (Ш4–Ш5), размещение узлов, частоты и кабель (Ш6–Ш8), подбор моделей по фильтрам, KPI, AHP и стоимости владения TCO (Ш9), паспорт сети для проверки замером (Ш12). Поля формы совпадают с пунктами [чек-листа обследования](chek-list.md) — коды A1–G3.

Квартира моделируется по типовому плану своего класса (И2), масштабированному по площади. Это прогноз: итог проверяется замерами «до» и «после» (блок H чек-листа, Ш11). Калькулятор использует локальный каталог оборудования К Телеком и моделей рынка (И3). Цены и характеристики обновляются вместе с сайтом. Своё оборудование можно добавить в блоке G3: оно рассчитывается наравне с каталогом.

## Быстрый старт

**Быстрый режим** проведёт через четыре шага. Если нет замера эфира, расчёт ограничивает ширину канала 80 МГц. Для знакомства нажмите «Попробовать на примере». Пример использует двухкомнатную квартиру 55,1 м², тариф 500 Мбит/с и 16 устройств.

**Профессиональный режим** добавляет проверку эфира, потери в стенах, Powerline, VPN и диапазон 6 ГГц. При переключении режимов заполненные значения сохраняются. Меняйте шаги кнопками над формой. После правок пересчитайте результат перед скачиванием.

1. Укажите число комнат **A3** и площадь **A2**; при необходимости выберите класс **К1–К5** вручную.
2. Заполните тариф **C2**, устройства **F1** и уровень обслуживания **G1**. Если данных обследования нет, начните с [чек-листа](chek-list.md).
3. Нажмите **«Рассчитать»**. Для сложного случая откройте [пошаговый алгоритм](algoritm.md) или [классификацию квартир](klassifikaciya.md).

## Планировка и сеть

В **«Планировках»** выберите студию, одно-, двух-, трёх- или четырёхкомнатную квартиру. Кнопка **«Отразить»** меняет ориентацию. Нажмите **«Открыть»** с номером шаблона. Стрелка отмены возвращает предыдущую планировку вместе с сетью.

Нажмите **«Открыть редактор»**, чтобы продолжить черновик, или **«С нуля»**, чтобы начать с пустого поля. На первом запуске доступен пример. Файлы нового редактора сохраняются в собственном формате JSON.

1. Выберите комнату в палитре. Она пристроится к выделенной, если рядом хватает места. На телефоне палитра открывается кнопкой «Добавить». Через «Контур» можно нарисовать прямоугольник мышью или пальцем.
2. Потяните за середину комнаты, чтобы передвинуть её. Чтобы поменять назначение и название двух помещений местами, отпустите одно в центре другого. Потяните стену, чтобы изменить размеры. Общая стена меняет обе комнаты. Точный размер вводится в сантиметрах. Alt отключает привязку, Shift позволяет двигать одну сторону стены.
3. Для двери выберите общую стену, для окна или входа — наружную. Если убрать стену, проёмы на ней могут исчезнуть. Восстановите предыдущий шаг кнопкой отмены.
4. Перейдите в **«Сеть»**. Выберите роутер и укажите место на плане. Так же добавьте коммутатор и точку доступа. Перемещайте значки мышью или пальцем. Для изменения названия, подключения, числа портов или бюджета PoE выберите устройство. При удалении комнаты исчезнут и её устройства.
5. Выберите роутер и нажмите **«Проложить кабель»**. Отмечайте повороты вдоль стен от ввода к роутеру. Последний участок соединится с устройством. Нажмите **«Готово»**. Чтобы скорректировать длину, потяните за угол трассы. Добавьте к длине по полу подъёмы, спуски и запас на подключение.
6. Выберите 2,4, 5 или 6 ГГц и нажмите **«Карта»**, если она выключена, для прогноза по размещённым роутерам и точкам доступа. По умолчанию видны все передатчики. В режиме «Проверка» учитываются только устройства с подтверждённым питанием, достаточным числом портов и проложенной цепочкой кабелей через роутер до ввода. Питание отмечается вручную. 
7. Нажмите **«К расчёту»**. Площадь определяется по сумме комнат. Для расчёта они должны соединяться стенами. При отсутствии входа место ввода выбирается автоматически. Размещение сети и кабельные трассы оценочные, проверяйте их на объекте.

В результате раздел **«Моя сеть»** содержит вашу схему подключений. Автоподбор по методике И4 использует собственные расчётные позиции узлов. Для переноса черновика вместе с устройствами сохраняйте JSON из верхней панели редактора.

### Как обвести план по изображению

1. Откройте редактор и нажмите **«С нуля» → «По изображению»**. Для существующего плана выберите «Комнаты» → «Подложка». На телефоне откройте «Добавить».
2. Выберите JPG, PNG или WebP до 8 МБ. Лучше использовать скан или снимок строго сверху. Обрежьте поля и удалите адрес, фамилии и личные данные до загрузки.
3. Нажмите на оба конца длинной стены. Для стены 3,6 м введите **360** в поле «Длина, см». Проверьте получившийся размер всего изображения. Если ошиблись, нажмите «Сбросить точки».
4. Отрегулируйте видимость и нажмите «Применить». Для совмещения с готовыми комнатами выберите «Сдвинуть» и перетащите изображение. При повторной калибровке первая точка остаётся на месте. Размеры комнат не меняются.
5. На пустом плане сразу включится «Контур». Потяните от одного угла комнаты до противоположного. Для следующей комнаты снова выберите «Контур». Точные размеры можно ввести в свойствах комнаты. Для внутренних перегородок используйте карандаш.
6. Проверьте второй известный размер. Если он не совпадает, проверьте перспективу исходного снимка и повторите калибровку. В «Подложке» можно скрыть изображение или убрать его. Отмена действия возвращает предыдущую версию.

Копия изображения входит в черновик и JSON. Перед передачей файла другому человеку уберите подложку и повторно нажмите «К расчёту», чтобы обновить применённый план. Скрытие меняет только видимость. В режиме «Сеть» и на карте результата изображение не показывается. Расчёт использует нарисованные комнаты и стены.

### Как разделить комнату и настроить стены

**Разрез посередине.** Выберите прямоугольную комнату, затем «Разделить комнату» → «Вдоль» или «Поперёк». Если линии мешает дверь или окно, редактор сдвинет разрез к свободному месту.

**Карандаш «Стена».** Нажмите на начальную точку, отметьте каждый поворот и последнюю точку. Нажмите «Готово». Чтобы отделить угол, начните на левой стене, поставьте точку внутри комнаты и закончите на нижней стене. Получатся два помещения с отдельными названиями, назначением и площадью. Выберите каждое, чтобы изменить его свойства.

- В режиме **90°** линия выравнивается по горизонтали или вертикали. Участки между границами комнаты отделяют помещения. Для прохода через смежные комнаты поставьте точку на общей стене.
- В режиме **«Свободно»** можно проводить диагонали. Наклонные и незамкнутые перегородки учитываются при расчёте сигнала. Новое помещение образуют только замкнутые прямоугольные контуры и разрезы под прямым углом.
- Потяните перегородку, чтобы сместить её. Для двери выберите «Дверь» и нажмите на прямой горизонтальный или вертикальный участок длиной от 90 см. Ширина двери на нарисованной стене — 80 см.
- **«Стены квартиры»** задаёт общие материал, толщину и назначение. На узком экране откройте «Добавить». «Применить ко всем» заменяет в том числе индивидуальные настройки и сохраняет открытые проходы.
- Выберите стену, чтобы переопределить её параметры. Для части прямой стены укажите расстояние от начала в сантиметрах, нажмите «Разделить участок», выберите нужную часть и задайте материал или отметку «Несущая». На границе комнаты расстояние идёт слева направо либо сверху вниз, у карандаша — по ходу рисования.
- Для Wi-Fi используются табличные потери материала. Толщина влияет на отображение, площадь считается по линиям стен. Статус несущей стены указывайте по документации здания.

<details class="legacy-help" markdown="1">
<summary>Прежний редактор и старые файлы</summary>


Раскройте «Прежний редактор» для шаблонов, старых JSON, подложки или ручной настройки сети. Планы двух редакторов сохраняются отдельно.

Нажмите **«Изменить планировку»** под миниатюрой квартиры. Сразу откроется показанный план. Чтобы выбрать другой шаблон К1–К5, начать с нуля или загрузить чертёж, нажмите **«Другой план»**.

1. **Выбор**. Нажмите на комнату, чтобы переименовать её или изменить размеры. Потяните оранжевый маркер на внутренней границе. Соседняя комната подстроится. Числа можно ввести в свойствах прямоугольной комнаты.
2. **Стена**. Нажмите внутри комнаты. Выберите направление и поставьте пунктирную линию касанием или введите отступ. Проверьте два размера и нажмите «Поставить». Нажатие на существующую стену открывает выбор материала. Для сложной комнаты делится самая большая прямоугольная часть.
3. **Комната**. Выберите форму и потяните от одного угла до другого. Выделенная площадь перейдёт в новое помещение. Общая площадь сохраняется. Чтобы изменить площадь всей квартиры, задайте новое значение в A2.
4. **Дверь** и **Окно**. Укажите место на стене. Окно передвигается вдоль наружной стены. Для входной двери выберите наружную стену, для межкомнатной — внутреннюю.
5. **Сеть**. Разместите роутер, коммутаторы и точки доступа, проверьте соединения и покрытие 5 ГГц. Нажмите «Готово», затем «Рассчитать» или «Пересчитать».

На телефоне сверните свойства, чтобы увеличить рабочую область. Отменить последнюю правку можно стрелкой вверху или Ctrl+Z. Параметры хранятся в этом браузере. В меню «•••» доступны JSON, чистый план в SVG и PNG, печать и PDF.

!!! note "Сохранение и загрузка"
    Файл планировки JSON принимается размером до 2 МБ. Картинка-подложка — JPG, PNG или WebP до 8 МБ; обработка выполняется в браузере без отправки на сервер. Повреждённый файл не заменяет текущую планировку.

**Устройства на эскизе** показывают проектируемые соединения. Автоматический подбор опирается на геометрию, стены и расчётные места узлов. Перетаскивание значков коммутаторов и точек доступа само по себе не меняет рекомендацию.

</details>

## Модели и смета для своей квартиры

В редакторе откройте «Сеть», поставьте устройство и выберите его модель в свойствах. Можно отфильтровать список по названию. Для своего оборудования укажите цену вручную, для уже купленного поставьте 0. Кнопка «Смета» раскрывает цены материалов, монтаж, запас и подъёмы. Настройки действуют на весь план.

Для прогноза скорости включите карту и нажмите в свободном месте комнаты. Затем нажмите «К расчёту», заполните параметры и рассчитайте вариант «Моя сеть». Под картой будут смета, кнопка Excel и рекомендации. Для сравнения сохраните А, измените схему и запишите Б после повторного расчёта.

[Как считаются затраты, питание и покрытие](practice.md#hardware)

## Проекты, сравнение и PDF

В разделе «Мои проекты» сохраните копию в браузере или скачайте project.json (до 3 МБ). В него входят поля, свои модели, применённая схема и черновик. При открытии сохранённый расчёт повторяется с текущим каталогом. Перед очисткой браузера скачайте нужные копии.

Под заголовком плана нажмите «Записать А», измените условия и пересчитайте или откройте другой проект, затем нажмите «Записать Б». Сравнение сбрасывается при обновлении страницы. В ручной схеме стоимость зависит от выбранных моделей и расценок в редакторе. В трассах указана длина по плану без вертикальных участков.

Нажмите «Отчёт · печать / PDF» и выберите «Сохранить как PDF» в диалоге печати. В отчёт попадут текущий план, показатели, таблица замеров и заполненное сравнение.

[Пройти практикум на двухкомнатной квартире](practice.md)

## Как читать результат

Если нельзя провести кабель между комнатами, укажите в D4 результат замера Powerline. В D5 введите цену адаптеров и коротких кабелей за весь комплект. Укажите ноль, если комплект уже есть. Без цены расчёт покажет неполную смету и не подтвердит соблюдение заданного бюджета.

В таблице «Подобранное оборудование» — только модели К Телеком, по порядку: «Эконом» — наименьшая стоимость владения за 5 лет, «Оптимальный» — наибольший балл S, рекомендуем, «Премиум» — наибольшая скорость в худшей зоне; если это одна и та же модель, она показывается одной строкой с несколькими метками. Кнопка «Аналоги» под моделью раскрывает параметры подбора и 2–3 примера моделей с рынка из списка «Все подходящие варианты». Если в парке нет модели, выполняющей требования уровня (например, Wi-Fi 7 для премиального), показывается ближайший вариант К Телеком — условно.

Над планом квартиры — переключатель вариантов «Эконом», «Оптимальный», «Премиум» и «Свой выбор». «Свой выбор» — любая модель из списка «Все подходящие варианты» (кнопка «на план» или выпадающий список, в том числе своё оборудование) или новая модель, введённая в блоке G3: после «Добавить в расчёт» она пересчитывается и сразу показывается на плане. Для выбранного варианта заново строятся карта сигнала, узлы и кабель на плане, размещение, частоты, журнал кабеля, паспорт сети и строка стоимости; рекомендация при этом не меняется. Под планом — легенда: шкала сигнала, обозначения узлов и кабеля, а для стен — образец линии, тип стены и потери на 5 ГГц. Карта пересчитывается для выбранной модели; она зависит от ЭИИМ, схемы и размещения узлов, поэтому при одинаковых радиопараметрах карты разных роутеров совпадают.

Зелёный значок **?** рядом с термином показывает краткое пояснение: что это, на что влияет и как считается; щелчок по нему открывает термин в разделе [«Термины и обозначения»](#terms) внизу страницы. Таблицы результата прокручиваются отдельно от страницы, шапка таблицы остаётся на месте, у широкой таблицы закреплён первый столбец (у списка вариантов — «№» и «Модель»). «Все подходящие варианты» и дерево архитектур сортируются кнопками ↕ в заголовках столбцов. Кнопка «На весь экран» открывает таблицу во весь экран.

## Термины и обозначения {#terms}

Кратко о терминах, сокращениях и обозначениях калькулятора. Источники — отчёты итераций И1, И2, И4 и движок расчёта.

<div id="nc-gloss" class="gl-sec" markdown="0"><p>Для показа терминов нужен JavaScript.</p></div>

<style>
.netcalc fieldset{border:1px solid var(--md-default-fg-color--lightest);border-radius:6px;margin:0 0 1rem;padding:.3rem .9rem .6rem;min-width:0}
.netcalc legend{font-weight:700;padding:0 .3rem}
.netcalc .nc-row{display:flex;justify-content:space-between;align-items:center;gap:.3rem 1rem;margin:.3rem 0;flex-wrap:wrap}
.netcalc .nc-row>span{flex:1 1 14rem}
.netcalc .nc-row-group{align-items:flex-start}
.netcalc .nc-group{display:flex;flex:1 1 100%;flex-wrap:wrap;gap:.35rem .6rem}
.netcalc .nc-eirp{display:inline-flex;align-items:center;gap:.3rem;white-space:nowrap}
.netcalc .nc-code{display:inline-block;min-width:2.2em;font-size:.8em;color:var(--md-accent-fg-color)}
.netcalc .nc-code:empty{display:none}
.netcalc input[type=number],.netcalc input[type=text],.netcalc select{width:13rem;max-width:100%;padding:.25rem;border:1px solid var(--md-default-fg-color--lighter);border-radius:4px;background:var(--md-default-bg-color);color:var(--md-default-fg-color)}
.netcalc input.nc-s{width:4.8rem}
.netcalc .nc-chk{white-space:nowrap;margin-left:.6rem}
.netcalc .nc-sub{margin:.5rem 0 .1rem}
.netcalc .nc-own{padding:.2rem 0 0 .6rem}
.netcalc .nc-err{color:#b71c1c}
[data-md-color-scheme=slate] .netcalc .nc-err{color:#ff8a80}
.netcalc .nc-del{display:inline-flex;align-items:center;justify-content:center;min-width:1.5rem;min-height:1.5rem;padding:.1rem;border:0;background:none;color:inherit;cursor:pointer}
.netcalc .nc-var table{font-size:.85em}
.netcalc .nc-var td{vertical-align:top}
.netcalc .nc-note{color:var(--md-default-fg-color--light)}
.netcalc table[data-st] tr.nc-rec>td{background-color:var(--md-accent-fg-color--transparent)}
.netcalc table[data-st] tr.nc-rec>td[data-st-pin]{background:linear-gradient(var(--md-accent-fg-color--transparent),var(--md-accent-fg-color--transparent)) var(--md-default-bg-color)}
.netcalc .nc-badge{display:inline-block;margin-top:.2rem;padding:0 .4em;border-radius:.2rem;background:var(--md-accent-fg-color);color:var(--md-accent-bg-color);font-size:.8em;font-weight:700;white-space:nowrap}
.netcalc .nc-badge.nc-cond{background:#a84300;color:#fff}
.netcalc .nc-an-b{margin-top:.25rem;padding:.05rem .45rem;border:.05rem solid var(--md-default-fg-color--lighter);border-radius:.2rem;background:none;color:var(--md-typeset-a-color);font:inherit;font-size:.9em;cursor:pointer;white-space:nowrap}
.netcalc .nc-an-b:hover,.netcalc .nc-an-b:focus-visible{border-color:var(--md-accent-fg-color);color:var(--md-accent-fg-color)}
.netcalc .nc-nw{white-space:nowrap}
.netcalc .nc-an-b svg{vertical-align:-.15em;transition:transform .15s}
.netcalc .nc-an-b[aria-expanded=true] svg{transform:rotate(180deg)}
.netcalc tr.nc-an-row>td{background-color:var(--md-code-bg-color)}
.netcalc .nc-an{position:sticky;left:0;max-width:calc(var(--st-w,100%) - 2.5em);box-sizing:border-box}
.netcalc .nc-an p{margin:.3rem 0}
.netcalc .nc-an ul{margin:.2rem 0 .4rem}
.netcalc .nc-best{padding:.4rem .6rem;border-left:.2rem solid var(--md-accent-fg-color);background:var(--md-accent-fg-color--transparent)}
@media print{.netcalc .nc-an-b{display:none}}
.netcalc #nc-res{scroll-margin-top:3.5rem}
.netcalc .nc-planbox{overflow-x:auto}
.netcalc .nc-plan{width:100%;max-width:680px;height:auto;border:1px solid var(--md-default-fg-color--lightest);border-radius:4px}
.netcalc .nc-plan text{text-anchor:middle;dominant-baseline:central;font-family:sans-serif}
.netcalc .nc-plan .nc-room{font-size:30px;fill:#212121;paint-order:stroke;stroke:#fff;stroke-width:6px}
.netcalc .nc-plan .nc-lab{font-size:24px;fill:#e65100;paint-order:stroke;stroke:#fff;stroke-width:5px}
.netcalc .nc-plan .nc-ap{font-size:28px;font-weight:700;fill:#fff}
.netcalc .nc-legend span{display:inline-flex;align-items:center;gap:.25rem;margin-right:.8rem;font-size:.8em;max-width:100%}
.netcalc .nc-legend i{display:inline-block;width:.9rem;height:.9rem;border-radius:2px}
.netcalc .nc-legend i.nc-sq{border:2px solid #e65100;background:#fff}
.netcalc .nc-legend i.nc-dot{border-radius:50%}
.netcalc .nc-legend i.nc-ln{height:0;border-top:3px dashed #e65100;border-radius:0}
.netcalc .nc-pvh{scroll-margin-top:3.5rem}
.netcalc .nc-pvs{display:flex;flex-wrap:wrap;gap:.4rem;margin:.2rem 0 .5rem}
.netcalc .nc-pv-b{display:flex;flex-direction:column;align-items:flex-start;flex:1 1 7rem;min-width:0;max-width:15rem;padding:.3rem .55rem;border:.05rem solid var(--md-default-fg-color--lighter);border-radius:.3rem;background:var(--md-default-bg-color);color:var(--md-default-fg-color);font:inherit;font-size:.75rem;line-height:1.3;text-align:left;cursor:pointer}
.netcalc .nc-pv-b small{color:var(--md-default-fg-color--light);font-size:.9em;overflow-wrap:anywhere}
.netcalc .nc-pv-b:hover,.netcalc .nc-pv-b:focus-visible{border-color:var(--md-accent-fg-color)}
.netcalc .nc-pv-b[aria-pressed=true]{border-color:var(--md-accent-fg-color);background:var(--md-accent-fg-color--transparent);box-shadow:inset 0 0 0 .05rem var(--md-accent-fg-color)}
.netcalc .nc-pv-b[aria-pressed=true] b::before{content:"✓ "}
.netcalc .nc-pvsel{display:flex;flex-wrap:wrap;align-items:center;gap:.3rem .6rem;margin:0 0 .5rem;font-size:.75rem}
.netcalc .nc-pvsel select{width:auto;max-width:100%;min-width:0}
.netcalc .nc-own-r select{width:auto;max-width:17rem;min-width:0;font-size:inherit}
.netcalc .nc-own-x{margin-top:.25rem}
.netcalc .nc-pv-pick{margin-left:.3rem;padding:0 .35rem;border:.05rem solid var(--md-default-fg-color--lighter);border-radius:.2rem;background:none;color:var(--md-typeset-a-color);font:inherit;font-size:.85em;cursor:pointer;white-space:nowrap}
.netcalc .nc-pv-pick:hover,.netcalc .nc-pv-pick:focus-visible{border-color:var(--md-accent-fg-color);color:var(--md-accent-fg-color)}
.netcalc .nc-ok{color:#2e7d32}
[data-md-color-scheme=slate] .netcalc .nc-ok{color:#81c784}
.netcalc .nc-walls p{margin:.2rem 0}
.netcalc .nc-walls ul.nc-wlist{display:grid;grid-template-columns:repeat(auto-fill,minmax(14rem,1fr));gap:.2rem 1rem;margin:.2rem 0 .3rem;padding:0;list-style:none;font-size:.8em}
.netcalc .nc-walls ul.nc-wlist>li{display:flex;align-items:center;gap:.4rem;margin:0;line-height:1.3}
.netcalc .nc-wl{flex:none;background:#fff;border:1px solid var(--md-default-fg-color--lightest);border-radius:2px}
.netcalc .nc-legend i.nc-ln.nc-pl{border-top:3px dotted #6a1b9a}
@media (pointer:coarse){.netcalc .nc-del{min-width:2.75rem;min-height:2.75rem}}
@media print{.netcalc .nc-pvs,.netcalc .nc-pvsel,.netcalc .nc-pv-pick,.netcalc .nc-own-r select,.netcalc .nc-pv-go{display:none}}
</style>
<link rel="stylesheet" href="../assets/css/constructor.css">
<script src="../assets/js/engine.js"></script>
<script src="../assets/js/glossary.js"></script>
<script src="../assets/js/plan.js"></script>
<script src="../assets/js/layout.js"></script>
<script src="../assets/js/layout-ui.js"></script>
<script src="../assets/js/layout-img.js"></script>
<script src="../assets/js/layout-tools.js"></script>
<script src="../assets/js/layout-network.js"></script>
<link rel="stylesheet" href="../assets/css/studio.css">
<script src="../assets/js/trace.js"></script>
<script src="../assets/js/rooms.js"></script>
<link rel="stylesheet" href="../assets/css/room-netview.css">
<script src="../assets/js/room-templates.js"></script>
<script src="../assets/js/engineering.js"></script>
<script src="../assets/js/estimate.js"></script>
<script src="../assets/js/room-network.js"></script>
<script src="../assets/js/room-netview.js"></script>
<script src="../assets/js/room-result.js"></script>
<script src="../assets/js/studio.js"></script>
<link rel="stylesheet" href="../assets/css/quick-guide.css">
<script src="../assets/js/quick-guide.js"></script>
<script src="../assets/js/router-io.js"></script>
<script src="../assets/js/projects.js"></script>
<script src="../assets/js/calc.js"></script>
