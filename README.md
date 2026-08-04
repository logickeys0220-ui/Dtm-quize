# DTM Smart Quiz — oddiy ishchi sayt

**Fayllar**:
- `index.html` — asosiy sahifa (Tailwind + html2pdf CDN ishlatilgan)
- `js/app.js` — quiz mantiqi (bloklar, savollar, anti-cheat, localStorage, PDF)

## Qanday ishlatish
1. Agar fayllar allaqachon `add-quiz-site` tarmog‘ida joylangan bo‘lsa, ularni `main` ga merge qiling yoki bu branchni GitHub orqali tekshiring.
2. Brauzerda `index.html` ni oching yoki GitHub Pages orqali joylang.

## GitHub Pages da joylash
- `main` branchni GitHub Pages manbai sifatida tanlang (Settings → Pages → Source → `main` (root)).
- Bir necha daqiqadan so‘ng sayt sizning `https://<username>.github.io/<repo>` manzilingizda paydo bo‘ladi.

## Eslatma
- Hozir savollar namunaviy (placeholder). Siz `js/app.js` ichidagi savollarni haqiqiy savollar bilan almashtirishingiz mumkin.
- Ball tizimi: Tanlov: 3.1 ball/to'g'ri, Majburiylar: 1.1 ball/to'g'ri.
- Anti-cheat: 1 ogohlantirish; ikkinchi chiqishda test avtomatik bekor qilinadi.

## Keyingi qadamlar (men yordam bera olaman)
- Savollarni real JSON fayldan yuklashni sozlash.
- Admin interfeys yordamida savollarni tahrirlash.
- PR tavsifini yozish va PRni ochish.
