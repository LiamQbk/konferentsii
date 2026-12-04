# Конференції – ipaesc.org

Сайт матеріалів конференцій ГО «Міжнародна професійна асоціація освітнього і наукового консалтингу».

- `data/conferences/*.yml` – одна конференція = один файл (назви, дати, секції, тези, матеріали; uk/en).
- `src/files/<id>/` – PDF тез і матеріали конференції.
- `src/_data/i18n.yml` – написи інтерфейсу uk/en.
- `tools/bib.js` – бібліографічний опис за ДСТУ 8302:2015.

Кожен push у `main` збирає сайт (Eleventy) і заливає його на хостинг (`.github/workflows/deploy.yml`).
Деплой відмовиться працювати, якщо `REMOTE_PATH` не вказує на `/home/<user>/ipaesc.org/www`.

Локально: `npm ci && npm run serve`.

## Сертифікати

`node tools/certs.mjs --check` – що бракує; `node tools/certs.mjs` – згенерувати PDF у `src/files/<conf>/certs/` і `data/certs.json`.
Сертифікат видається лише коли заповнено блок `certificate` конференції, `site.certificates.signatory.full_name`
і для автора – `full_name` (ПІБ повністю) та `gender` (`m`/`f`). Перевірка за QR: `/uk/cert/<slug>/`, програма: `/uk/pk/<conf>/`.
Шаблон: `templates/certificate/` (PT Serif вбудовано локально).
