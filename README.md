# Ирис — официальный сайт проекта

Статический лендинг проекта **Iris** для публикации на GitHub Pages (включая хостинг в подкаталоге вида `/iris-site/`).

**Опубликованный сайт:** <https://iris-ai-project.github.io/iris-site/>

## Локальная сборка и превью

Требуется Node.js 20+ (внешние npm-пакеты не нужны).

```powershell
npm run build
npm run check
npm run preview:subpath
```

После запуска откройте превью по адресу `http://127.0.0.1:4197/iris-site/` (или `npm run preview` для корня `http://127.0.0.1:4197/`).

## Публикация на GitHub Pages (вручную)

1. Создайте публичный репозиторий `iris-site` в организации `IRIS-AI-Project` и загрузите содержимое этой папки (`dist/` и `node_modules/` не коммитятся).
2. В настройках репозитория откройте **Settings → Pages → Build and deployment → Source** и выберите **GitHub Actions**.
3. Перейдите в **Actions → Deploy Iris Site to GitHub Pages → Run workflow**, чтобы запустить выкладку вручную.

## Включение кнопки скачивания после релиза

Пока релиз не опубликован, кнопка в шапке отключена и показывает «Скоро».  
После публикации релиза откройте [`src/site.config.js`](./src/site.config.js) и укажите ссылку в `downloadUrl`:

```js
window.IRIS_SITE_CONFIG = {
  downloadUrl: 'https://github.com/IRIS-AI-Project/IRIS/releases/latest',
  releaseLabel: 'v0.9.1',
};
```

Затем пересоберите сайт (`npm run build && npm run check`) и запустите workflow **Deploy Iris Site to GitHub Pages** заново.

## Лицензии и атрибуция

- Код сайта: [Apache-2.0](./LICENSE).
- Сторонние шрифты и библиотеки: [`src/licenses/THIRD-PARTY-NOTICES.md`](./src/licenses/THIRD-PARTY-NOTICES.md).
- Синтез речи в проекте Iris: **TeraTTSv2** от **TeraSpace**.
