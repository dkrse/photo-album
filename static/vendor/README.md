# Vendor Libraries

Lokálne kópie externých knižníc pre offline funkčnosť.

## Flatpickr v4.6.13

**Účel:** Date/time picker s lokalizáciou do slovenčiny

**Súbory:**
- `flatpickr.min.js` (50 KB) - Hlavná knižnica
- `flatpickr-sk.min.js` (1.8 KB) - Slovenská lokalizácia
- `flatpickr.min.css` (16 KB) - Základné štýly
- `flatpickr-material_blue.min.css` (19 KB) - Material Blue téma

**Zdroj:** https://cdn.jsdelivr.net/npm/flatpickr/

**Licencia:** MIT

**Aktualizácia:**
```bash
cd static/vendor
curl -sL https://cdn.jsdelivr.net/npm/flatpickr/dist/flatpickr.min.js -o flatpickr.min.js
curl -sL https://cdn.jsdelivr.net/npm/flatpickr/dist/l10n/sk.js -o flatpickr-sk.min.js
curl -sL https://cdn.jsdelivr.net/npm/flatpickr/dist/flatpickr.min.css -o flatpickr.min.css
curl -sL https://cdn.jsdelivr.net/npm/flatpickr/dist/themes/material_blue.css -o flatpickr-material_blue.min.css
```

---

**Celková veľkosť:** 87 KB (minifikované, nekomprimované)
**S gzip:** ~25 KB

**Výhody lokálneho hostovania:**
- ✅ Žiadna závislosť na CDN
- ✅ Funguje offline
- ✅ Rýchlejšie načítanie (cachované)
- ✅ Žiadne CORS problémy
- ✅ Privacy (žiadne third-party requesty)
