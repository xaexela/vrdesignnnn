# VR Design

## Запуск

Нужен Bun версии 1.4.5 или новее.

```bash
bun install --frozen-lockfile
bun run dev
```

[Открыть лендинг](http://localhost:3000)

## Редактирование лендинга

1. Создайте приложение в Discord. В настройках **OAuth2 → Redirects** укажите `http://localhost:3000/api/admin-auth/discord/callback`. Для опубликованного сайта добавьте такой же путь с его HTTPS-доменом. [Discord Developer Portal](https://discord.com/developers/applications)
2. Скопируйте `.env.example` в `.env.local` и заполните `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` и `DISCORD_ADMIN_IDS`. В последней переменной перечислите числовые ID администраторов Discord через запятую. В `ADMIN_URL` укажите адрес лендинга без пути.
3. Наберите `VRT` и сделайте короткую паузу. После входа так же наберите `edit`. Нижняя полоса показывает, что включён режим редактирования. На телефоне коснитесь названия сайта, чтобы открыть клавиатуру.
4. Перетащите файл в первый блок, чтобы добавить изображение в галерею. В прайсе перетащите файл на карточку услуги или нажмите иконку изображения. Карточки можно переставлять между рядами. Сохраните изменения отдельно в галерее и в прайсе.

## База данных

Сайт использует SQLite. В `DATABASE_URL` укажите путь к существующему файлу, чтобы сохранить данные при обновлении. По умолчанию используется `file:./.payload.sqlite`. Для опубликованного сайта храните этот файл на постоянном диске с правом записи. Сайт создаёт необходимые таблицы при первом подключении.

```bash
bun run build
bun run start
```

## Деплой в Coolify

1. Создайте приложение из ветки `main`, выберите **Docker Compose** и укажите `/docker-compose.yml`. В **Domains** привяжите домен к сервису `app` на внутреннем порту `3000`. Например, `https://example.com:3000` в Coolify открывается для посетителей по `https://example.com`. [Настройки Docker Compose в Coolify](https://coolify.io/docs/applications/builds/docker-compose)
2. Compose подключает постоянный том `portfolio-data` к `/data`. Путь к базе внутри контейнера — `/data/portfolio.sqlite`. При переходе с другой конфигурации перенесите согласованную резервную копию текущей SQLite-базы на этот том. У пользователя `bun` (UID и GID `1000`) должны быть права записи в каталог и файл. [Настройка постоянного хранилища](https://coolify.io/docs/applications/configuration/persistent-storage)
3. Добавьте `ADMIN_URL`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` и `DISCORD_ADMIN_IDS` как переменные окружения приложения. В `ADMIN_URL` укажите адрес из браузера, например `https://example.com`. Суффикс `:3000` в Coolify задаёт внутренний порт прокси. В Discord зарегистрируйте `https://example.com/api/admin-auth/discord/callback` с вашим доменом. Если `VRT` возвращает на `/?discord=unavailable`, проверьте все четыре переменные и перезапустите приложение через Deploy.
4. После запуска откройте `/api/health` и лендинг. Проверьте, что появились существующие цены и изображения, затем проверьте вход через Discord командой `VRT`.

Если приложение уже настроено с Build Pack **Dockerfile**, можно использовать `/Dockerfile`, внутренний порт `3000` и настроенный в **Persistent Storage** том `/data`. [Настройки Dockerfile в Coolify](https://coolify.io/docs/applications/builds/dockerfile)
