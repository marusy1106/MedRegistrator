# Публикация megregist.ru

Проект: статический frontend из `dist/`, Python 3.11+ без внешних пакетов, SQLite в WAL, существующий Google Apps Script. Дизайн не меняется. Каталог `dist` — текущий наиболее полный исходник страниц и ресурсов; архив `medregist-site-final.tgz` содержит более старую неполную версию. `scripts/production-build.py` копирует `dist` в `build`, подставляет домен во все текстовые файлы, исправляет `og:url` по canonical и включает `/api/leads`. Старые генераторы `build-static.mjs`, `pricing-build.mjs`, `faq-build.mjs` не запускаются при production-сборке: они перезаписывают части сайта и документацию, имеют старые адреса и не являются безопасным полным циклом сборки. После ручного редактирования страниц в `dist` запускайте сборку снова.

## Сервер

Нужен Linux VPS с systemd, Python 3.11+, Nginx и Certbot, публичным IPv4 и открытыми TCP 80/443; backend слушает только 127.0.0.1:3001. Местоположение сервера, дисков, журналов и резервных копий необходимо проверить до включения приёма данных. Ниже команды для Debian/Ubuntu от администратора. Убедитесь, что существующих сайтов или конфликтующей конфигурации нет.

```sh
sudo apt update
sudo apt install nginx certbot python3
sudo useradd --system --home /nonexistent --shell /usr/sbin/nologin medregist
sudo useradd --create-home --shell /bin/bash meddeploy
sudo install -d -o meddeploy -g meddeploy -m 755 /opt/medregist/releases
sudo install -d -o medregist -g medregist -m 700 /var/lib/medregist
sudo install -d -o root -g root -m 700 /etc/medregist /var/backups/medregist
sudo install -d -m 755 /var/www/letsencrypt
```

Скопируйте репозиторий администратору на сервер для первоначальной настройки; из его корня:

```sh
sudo install -m 600 .env.example /etc/medregist/medregist.env
sudoedit /etc/medregist/medregist.env
sudo install -m 644 deploy/medregist.service deploy/medregist-backup.service deploy/medregist-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable medregist.service medregist-backup.timer
sudo systemctl start medregist-backup.timer
```

В серверном env установить `SITE_ORIGIN=https://megregist.ru`, `LEADS_DB=/var/lib/medregist/leads.sqlite3`, секрет `LOCAL_HASH_SECRET` случайной длиной не менее 32 символов (например результат `openssl rand -hex 32`); подтвердить размещение хранилища и установить `PRIMARY_STORAGE_RU_CONFIRMED=true`. Для Google — URL и отдельный секрет токена; включить `EXPORT_ANONYMOUS_AGGREGATES=true` после проверки разрешённого состава и настройки скрипта по `server/GOOGLE_SHEETS_SETUP.md`. Не помещайте env, базу, ключи или токены в GitHub; не передавайте секреты в чат. Изменение env требует перезапуска службы. Серверный env читается systemd под root, права 0600.

Установите проверенный публичный SSH-ключ выделенного пользователя `meddeploy` в `/home/meddeploy/.ssh/authorized_keys`, каталог 700, файл 600. Для перезапуска только указанной службы добавьте через `sudo visudo -f /etc/sudoers.d/medregist-deploy` строку (путь systemctl проверьте командой `command -v systemctl`):

```text
meddeploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart medregist.service
```

Ключ деплоя и возможность изменения релиза дают контроль над кодом, обслуживающим заявки; выдавайте их только доверенным лицам. Для отслеживания места на диске настройте мониторинг: старые релизы автоматически не удаляются.

## Nginx и Let's Encrypt

После DNS из DNS_SETUP.md и открытия портов установите HTTP-конфигурацию, затем получите сертификат для обоих имён; `EMAIL` замените на контакт владельца сертификата:

```sh
sed 's/DOMAIN/megregist.ru/g' deploy/nginx-http.conf | sudo tee /etc/nginx/sites-available/medregist-http >/dev/null
sudo ln -s /etc/nginx/sites-available/medregist-http /etc/nginx/sites-enabled/medregist-http
sudo nginx -t && sudo systemctl reload nginx
sudo certbot certonly --webroot -w /var/www/letsencrypt -d megregist.ru -d www.megregist.ru --email EMAIL --agree-tos --no-eff-email
sed 's/DOMAIN/megregist.ru/g' deploy/nginx-https.conf | sudo tee /etc/nginx/sites-available/medregist-https >/dev/null
sudo ln -s /etc/nginx/sites-available/medregist-https /etc/nginx/sites-enabled/medregist-https
sudo nginx -t && sudo systemctl reload nginx
```

Убедитесь, что в команде certbot домен записан как `megregist.ru`. Certbot использует порт 80 даже при перенаправлении на HTTPS. Автопродление: включите имеющийся `certbot.timer` и deploy-hook для перечитывания сертификата:

```sh
printf '#!/bin/sh\nsystemctl reload nginx\n' | sudo tee /etc/letsencrypt/renewal-hooks/deploy/reload-nginx >/dev/null
sudo chmod 755 /etc/letsencrypt/renewal-hooks/deploy/reload-nginx
sudo systemctl enable --now certbot.timer
sudo certbot renew --dry-run
```

Проверьте вывод `systemctl list-timers`; отдельные способы установки Certbot могут предоставлять cron вместо timer. Оставьте постоянный доступ извне на 80 и 443.

## GitHub Actions

Репозиторий `https://github.com/marusy1106/MedRegistrator`. В Settings → Environments создайте `production` (или используйте repository secrets/variables, если план не поддерживает environment). В Variables установите `SITE_ORIGIN=https://megregist.ru`, при наличии `YANDEX_METRIKA_ID` — числовой ID; без ID счётчик выключен. В Secrets задайте `DEPLOY_HOST` (IPv4 или hostname), `DEPLOY_USER=meddeploy`, `DEPLOY_SSH_KEY` (выделенный приватный ключ) и `DEPLOY_KNOWN_HOSTS` (полная строка host key, отпечаток которой независимо проверен у провайдера). Приватный ключ — только в GitHub Secrets, публичный — на сервере. Токен Google и соль хранятся только в серверном env.

Push в `main` или Actions → Production deployment → Run workflow тестирует backend, собирает frontend и отправляет релиз по SSH. Смена символической ссылки атомарна; при сбое запуска службы есть попытка отката. На первом запуске нужен установленный unit и права выше. Успех systemd сам по себе не подтверждает работоспособность Google, DNS и форм. Перед изменениями единиц systemd и nginx установите обновления на сервере вручную. Защитите main и доступ к secrets. Репозиторий публичный: проверьте состав коммита до отправки.

## Копии и восстановление

`medregist-backup.timer` ежедневно создаёт согласованный SQLite backup через API SQLite, проверяет integrity_check и хранит локальные копии 30 дней с правами root 0600. Проверьте `systemctl status medregist-backup.timer`, `sudo systemctl start medregist-backup.service`, `sudo journalctl -u medregist-backup.service`. Это копии на том же сервере: для защиты от потери сервера настройте отдельно шифрованную внешнюю копию в подходящем проверенном хранилище и регулярные проверки восстановления. Для восстановления остановите backend, сохраните текущую базу, удалите только после сохранения старые WAL/SHM, восстановите выбранную проверенную копию в `/var/lib/medregist/leads.sqlite3`, назначьте medregist:medregist и 0600, затем запустите службу. Не выкладывайте копии в GitHub.

## Проверка после запуска

Выполните PRODUCTION_CHECKLIST.md. Google получает только агрегаты за завершённые московские сутки, а не построчные заявки; проверить строку можно после смены суток, не ожидая немедленной записи. Проверьте логи и очередь `exports` без вывода секретов и заявок. Существующая интеграция не обещает уведомлений; заявки доступны в защищённой SQLite.
