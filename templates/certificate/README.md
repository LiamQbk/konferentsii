# Сертифікат про підвищення кваліфікації

Шаблон Nunjucks (A4) за п. 13 Порядку, затвердженого ПКМУ від 21.08.2019 № 800.

## Файли
- `certificate.njk` – шаблон: стор. 1 – сертифікат, стор. 2 – додаток зі змістом програми (якщо є `program.modules`).
- `cert-assets.njk` – вбудовані підпис і печатка (data URI).
- `signature.png`, `stamp.png` – ті самі зображення окремо (прозорий фон).
- `sample.json` – приклад даних (тестові значення).
- `render.js` – рендер HTML + генерація QR.
- `preview.pdf` – прев’ю на тестових даних.

## Запуск
```
npm install
node render.js sample.json out.html
google-chrome --headless=new --no-pdf-header-footer --print-to-pdf=out.pdf out.html
```

## Поля, які ще треба заповнити
- `signatory.full_name` – повні прізвище, ім’я, по батькові голови.
- `issuer.kved` – КВЕД ГО.
- `vector_url` – посилання з платформи «Вектор» для QR.
- `program.url` – реальна адреса оприлюдненої програми.

Підпис і печатка: `signatory.signature` / `signatory.stamp` – свій data URI або шлях; `false` – не виводити; `kep: true` – без графічного підпису й печатки, з позначкою про КЕП.
