# «Влипли» · предпросмотр кода 8 декабря 2026

[UI-кит в Figma](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=555-843) · [десктоп 1920 px](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=558-1322) · [телефон 390 px](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=558-1394) · [метаданные рядом с треком](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=559-1542)

## Источники параметров

| Источник | Что используется |
| --- | --- |
| [Схема 487:897](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=487-897) | Группы Utilities и Components, шесть уровней. |
| [«Дизайн + код» 487:1337](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=487-1337) и сообщение Анны от 7 декабря в Б25ДЗ10 | Стайлгайд из отдельных исходников, ссылка в футере, UI-кит, разложение по уровням. Классы UDF на главной идут дополнительным пунктом. |
| [518:1164](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=518-1164), [518:1182](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=518-1182), [518:1186](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=518-1186) | Десктопный ориентир. Ширина центрального баннера 1248 px при 1920 px. Заголовок 48/48 и формат в метаданных 14/16 с трекингом +1% согласуются с вебом. Центральный пример включает пластилиновый носок. |
| [514:1044](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=514-1044) | Дубль баннера и ранние варианты карточек. Сравнение подтверждает широкую композицию, а повторяющиеся черновые блоки и набор меню расходятся с текущей главной. |
| [Сетка 468:868](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=468-868), [решения проекта](../AGENTS.md), [текущая главная](../index.html) | Сетка из 12 колонок с нулевым межколонником. Текущий код задаёт меню, тексты, мобильный порядок и размеры, фон и тени, боковые материалы и состав секций. Утверждённый финальный экран главной среди проверенных узлов не найден. |
| [«Памятка по UDF» из учебного файла](https://www.figma.com/design/BEZN9VfHZ0FyWo2d8waOpO/?node-id=4319-1237) | Слайды о молекулах, обёртках и коллекциях доступны для чтения. Они подтверждают смысловую роль метаданных, композиционную роль трека и повторение однотипных экземпляров в рядах. В этих слайдах и в сообщении от 7 декабря нет правил написания CSS-классов. |

Roboto Condensed в UI-ките соответствует веб-резерву. Черновики в проекте используют Arial Narrow, а в среде редактирования UI-кита этот шрифт недоступен. Контактная тень уже входит в изображения пластилина. У фреймов и поверхностей есть отдельные эффекты бумаги.

## Сопоставление главной

«Влипли» использует префикс уровня, подчёркивание и имя в PascalCase. В открытом исходнике учебного проекта [HSEADC/HOTKEYS](https://github.com/HSEADC/HOTKEYS/blob/main/src/index.html) встречаются имена `A_ContentButton`, `M_KeyboardContainer`, `O_HeaderShortcutsMenu`, `S_Header`, `C_ButtonsMainWrapper` и `W_LinkLogo`. Роли уровней взяты из схемы 487:897 и учебной памятки. Имена в таблице принадлежат компонентам «Влипли». В коде `__` отмечает части компонента, `--` его варианты, а `aria-*` и `data-*` описывают рабочие состояния.

| Роль | Уровень | Компонент или фрейм Figma | Классы HTML и CSS | Где используется |
| --- | --- | --- | --- | --- |
| Каркас страницы и ширина полей | Wrapper | [Сетка страницы · 12 колонок](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=558-824) и [каркас примера](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=558-1325) | `.W_PageShell.review-shell.home-shell`, `.W_HomeLayout` | `index.html`, `style.css`, `plant-review.css`, `home.css`. Сетка показана на 1920 и 390 px. |
| Бумажная подложка | Wrapper | [Бумажная поверхность](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=558-851) | `.W_PaperSurface`, `--paper`, `--paper-shadow-banner` | `style.css`, `home.css`. Токены применяются к разным контейнерам. |
| Шапка | Superorganism | [Шапка сайта](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=558-1132) | `.S_SiteHeader`, `.C_PrimaryNavigation`, `.A_SiteName`, `.A_SearchLink` | `index.html`, `site-header.css`, `scripts/render-catalog.mjs`, `site-motion.js`. Десктоп и телефон. |
| Ссылка меню, текстовая кнопка | Atoms | [Пункт навигации](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=556-940), [Текстовая кнопка](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=556-931) | `.A_NavigationLink`, `.A_TextButton.text-button`, `[aria-current]`, `:focus-visible` | `site-header.css`, `ui-controls.css`, `style.css`. Раздел с текущим состоянием, фокус на двух подложках. |
| Избранное | Superorganism | [Избранные материалы](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=558-1131) | `.S_Featured` | `index.html`, `home.css`, `home.js`. Трек, кнопки и порядок материалов. |
| Видимое окно карусели | Wrapper | [Трек карусели](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=558-1130) | `.W_FeatureTrack`, `#feature-track` | `index.html`, `home.css`, `home.js`. Та же обёртка принимает экземпляры трёх баннеров, на телефоне боковые скрыты. |
| Группа стрелок и отдельная стрелка | Collection, Atom | [Кнопки карусели](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=558-994), [Кнопка со стрелкой](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=556-951) | `.C_FeatureControls`, `.A_ArrowButton[data-step]` | `index.html`, `home.css`, `home.js`. Направления и клавиатурный фокус. |
| Баннер | Organism | [Баннер материала](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=558-890) | `.O_FeatureBanner`, `.O_FeatureBanner__link`, `.O_FeatureBanner__heading`, `.O_FeatureBanner__intro` | `index.html`, `home.css`, `home.js`. Горизонтальная и вертикальная компоновки. |
| Метаданные | Molecule | [Метаданные баннера](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=556-972) | `.M_MaterialMeta` внутри `.O_FeatureBanner__heading` | `index.html`, `home.css`. Тег и «5 минут» или «Находки» описывают один материал. |
| Тег и обложка | Atoms | [Тег-маркер](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=556-964), [Пластилиновая обложка](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=556-971) | `.A_MarkerTag`, `[data-marker-tone]`, `.A_MaterialCover` | `index.html`, `markers.css`, `home.css`, `catalog.css`. Цвет тега и смена обложки показаны экземплярами. |
| Цитата | Wrapper, Organism | [Разворот цитаты](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=559-1515), [цитата с источником](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=559-1511) | `.W_QuoteSpread`, `.O_Quote#frog-quote` | `index.html`, `home.css`. Разворот размещает смысловую пару «цитата + источник». |
| Лента | Superorganism, Organism | [Лента · ещё материалы](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=559-1488), [Карточка ленты](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=559-1487) | `.S_MaterialFeed--continued`, `.O_EditorialCard`, `.O_EditorialCard--wide` | `index.html`, `home.css`. Показаны обычная и широкая карточки. |
| Когда хочется общения | Superorganism, Collection | [Когда хочется общения](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=559-1418), [список ситуаций](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=559-1402) | `.S_ConversationSituations`, `.C_ConversationSituations`, `.O_MaterialCard`, `.A_SituationLink` | Генерируется из `scripts/render-catalog.mjs`; оформление в `catalog.css`. |
| Твои возможные друзья | Superorganism, Collection | [Твои возможные друзья](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=559-1439), [ряд карточек друзей](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=559-1378) | `.S_PossibleFriends`, `.C_MaterialCards`, `.O_MaterialCard` | Генерируется из `scripts/render-catalog.mjs`; оформление в `catalog.css`. Ряд собран из четырёх экземпляров. |
| Заголовок секции и текст карточки | Molecules | [Заголовок секции со ссылкой](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=558-854), [Текст карточки](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=559-1366) | `.M_SectionHeading`, `.M_CardText` | `scripts/render-catalog.mjs`, `catalog.css`. Общий заголовок и текстовые слои для двух секций. |
| Футер | Superorganism, Collection | [Футер сайта](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=559-1530), [список ссылок](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=559-1521) | `.S_SiteFooter`, `.C_FooterLinks`, `.S_SiteFooter__top` | `<!-- site-footer -->` в `index.html`, `scripts/site-footer.mjs`, `style.css`. Чёрная подложка, одна колонка ссылок, «Наверх» и белый фокус. |

Селекторы карусели и секций дополнительно используются в `site-motion.js`, `page-transition.js`, `paper-clay.js`, `paper-space.js` и `card-marker.js`. Состояния карусели связаны с `data-position`, `data-sliding`, `inert`, `aria-hidden` и `#feature-status`.

## Сверка примеров

| Параметр | 1920 px | 390 px |
| --- | --- | --- |
| Сетка | 12 колонок, поле 24 px | 12 колонок, поле 16 px |
| Шапка | 1920 × 50 px, один ряд | 390 × 88 px, два ряда |
| Баннер с носком | 1248 × 648 px в Figma и в браузере | 358 × 530,6 px в Figma, 358 × 502,9 px в браузере |
| Обложка | Слева, 600 × 600 px | Под текстом, 240 × 240 px |
| Заголовок, лид | 48/48 и 36/48 px | 26/27,3 и 20/26,7 px |
| Связи | Избранное → трек → баннер → метаданные → тег | Та же цепочка, мобильные варианты баннера и трека |
| Управление | [Состояния Figma](https://www.figma.com/design/RO7nSn2YN3NgNFGIHnQLNv/?node-id=559-1606) сопоставлены с `aria-current` и `:focus-visible` | Стрелки остаются под баннером, а композиция сохраняет порядок HTML |

Размеры сняты с инстансов в Figma и собранной страницы в браузере. Лид баннера с носком занимает пять строк в Figma и четыре в проверенном браузере при одинаковых кегле и интерлиньяже. UI-кит использует Roboto Condensed, веб предпочитает доступный Arial Narrow. На телефоне разница в высоте составляет 27,7 px. Высоту баннера оставили зависимой от текста по правилам текущей вёрстки.

## Статус критериев

| Критерий | Результат |
| --- | --- |
| Отдельные HTML, CSS и JS стайлгайда | Выполнено. [HTML](../styleguide.html), [CSS](../styleguide.css), [JS](../styleguide.js). |
| Ссылка в футере | Tab устанавливает видимый белый фокус. Enter открывает стайлгайд, в том числе с отключёнными скриптами. Ссылка приходит из [общего шаблона](../scripts/site-footer.mjs). |
| UI-кит в Figma | На отдельной странице есть живой текст, стили, переменные, редактируемые компоненты, реальные обложки и варианты. |
| Разложение по UDF | Шесть фреймов и два примера вложенности. Проверены связи инстансов с главными компонентами на каждом уровне цепочки. |
| Дополнительно · CSS-классы на главной | Выполнено по согласованному открытому примеру. Основные компоненты и фреймы в Figma используют те же имена. |

## Проверка рабочей копии

- `npm run check` — 21 тест прошёл.
- `npm run build` и `node scripts/check.mjs --dist` — 32 страницы, 98 локальных ресурсов, ссылки и якоря в `/Chinatown/`.
- По сборке сверены отдельные ресурсы CSS и JS стайлгайда, шесть существующих якорей, относительный `./styleguide.html` внутри футера и `aria-current="page"` на целевой странице. Проверка модуля JS подтвердила раскрытие кнопки при инициализации и четыре смены `hidden` и `aria-pressed`.
- `npm run preview` получил `EPERM` при открытии порта. Файлы из `dist` открыты в браузере через уже запущенный локальный Vite с адресом `/dist/`.
- Главная и стайлгайд проверены на 320, 390, 768, 1440 и 1920 px. Горизонтального переполнения нет. На всех ширинах обложки трёх баннеров не пересекаются с заголовками, лидами и кнопками. В проверенных переходах ошибок консоли и пропавших обложек не обнаружено.
- Пройдены маршруты «главная → материал», «меню → О проекте» и «футер → Стайлгайд». Проверены белый клавиатурный фокус в футере, переключение карусели стрелками с Enter и Space, объявления смены материала и переключатель направляющих. При отключённых скриптах видны контент и статические образцы, ссылка «Стайлгайд» открывается из футера.
- После перехода на UDF на пяти ширинах совпали размеры и вертикальные позиции шапки, баннера, обложки, секции ситуаций, подборки друзей, ленты и футера. Ссылки, якоря и параметры изображений совпадают для всех 32 страниц. Повторно проверены фокус футера, переключатель направляющих, карусель с клавиатуры и поиск «ЛЕША» с открытием статьи.
- В Chrome DevTools с профилем Pixel 9 (412 px) горизонтальный жест переключил баннер в обе стороны. После вертикального жеста выбранный материал не менялся. При эмуляции системного уменьшения движения измеренный CSS-переход трека занял 0 мс, в обычном режиме — 620 мс. Автолистание остановлено, ручное управление остаётся доступным. Свайп проверен в эмуляции телефона. Lighthouse в этом прогоне не повторяли, так как размеры первого экрана, ассеты и параметры анимации совпадают с исходной сборкой.
