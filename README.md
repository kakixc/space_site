# Солнечная система · интерактивный атлас

Статический сайт без сборки и зависимостей: чистые HTML, CSS и JavaScript.
Экран входа с двумя кнопками, 3D-оррери с вращением камеры, пролёт через систему,
шкала скорости света, каталог планет с карточками, калькулятор возраста.

Картинок нет: планеты, Солнце и звёзды рисуются кодом на canvas,
поэтому страница весит около 450 КБ и не тянет ни одного внешнего запроса.

## Локальный просмотр

Просто открыть `index.html` двойным кликом. Всё работает по `file://`:
шрифты лежат в `assets/fonts`, внешних запросов нет.

Если нужен локальный сервер:

```powershell
npx serve .
```

## Структура

```
index.html            разметка всех секций
styles/fonts.css      сгенерированные @font-face (не править руками)
styles/main.css       токены, типографика, секции, адаптив
scripts/scene.js      звёздное небо, 3D-оррери и отрисовка планет
scripts/main.js       вход, пролёт, каталог, шкала света, калькулятор
assets/fonts/         Unbounded, Golos Text, JetBrains Mono (woff2)
tools/fetch-fonts.mjs перекачать шрифты
tools/shot.mjs        скриншоты через Chrome DevTools Protocol
tools/audit.mjs       замер переполнений вёрстки на разных ширинах
```

## Публикация на GitHub Pages

Все пути относительные, поэтому сайт работает и в корне домена,
и на подпути вида `username.github.io/repo-name/`.

1. Создать пустой репозиторий на GitHub (без README и без .gitignore).

2. Связать с ним локальный репозиторий и отправить код:

   ```powershell
   git remote add origin https://github.com/USERNAME/REPO.git
   git branch -M main
   git push -u origin main
   ```

3. В репозитории открыть **Settings → Pages**.
   В блоке **Build and deployment** у источника выбрать **GitHub Actions**.

4. Дальше ничего делать не нужно: файл `.github/workflows/deploy-pages.yml`
   уже лежит в репозитории. При каждом пуше в `main` он публикует сайт.
   Первая сборка занимает около минуты, прогресс виден во вкладке **Actions**.

5. Адрес появится в **Settings → Pages** и в выводе шага `Deploy`:
   `https://USERNAME.github.io/REPO/`

Файл `.nojekyll` отключает обработку через Jekyll, чтобы GitHub Pages
отдавал файлы как есть, без лишней сборки.

### Обновление сайта

```powershell
git add -A
git commit -m "правки"
git push
```

Pages пересоберётся автоматически, обычно меньше чем за минуту.

## Контакты

Telegram: <https://t.me/HEXLAB0>
Avito: <https://www.avito.ru/novosibirsk/predlozheniya_uslug/izgotovlenie_detaley_na_3d-printere_8090751038>
