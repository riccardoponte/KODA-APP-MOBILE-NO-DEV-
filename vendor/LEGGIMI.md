# Librerie locali di Koda

Koda non scarica nulla da servizi esterni per funzionare: librerie, font e modelli OCR
sono copiati qui e pubblicati insieme al sito. Restano esterni solo i contenuti
(catalogo Firebase, video YouTube, prodotti Open Food Facts).

| Cartella | Libreria | Versione | Licenza | Usata da |
|---|---|---|---|---|
| `firebase/` | Firebase JS SDK (app, firestore, auth) | 10.12.2 | Apache-2.0 | Koda, console admin |
| `fonts/montserrat*` | Montserrat (alfabeti latini) | Google Fonts v31 | SIL OFL 1.1 | Koda |
| `fonts/dancing-script*` | Dancing Script 600 | @fontsource 5.1.1 | SIL OFL 1.1 | CraftPDF (firma scritta) |
| `sortablejs/` | SortableJS | 1.15.7 | MIT | Personalizza barra, admin, CraftPDF |
| `pdf-lib/` | pdf-lib | 1.17.1 | MIT | CraftPDF |
| `pdfjs/` | PDF.js (pdfjs-dist) | 4.10.38 | Apache-2.0 | CraftPDF, Doc2MD |
| `onnxruntime-web/` | ONNX Runtime Web (solo WASM) | 1.20.1 | MIT | Doc2MD (OCR) |
| `ppocr-v6/` | Modelli PaddleOCR PP-OCRv6 small (det + rec, dizionario da 18.708 caratteri) | — | Apache-2.0 | Doc2MD (OCR) |
| `qrcode-generator/` | qrcode-generator | 1.4.4 | MIT | QRadar |
| `zxing/` | ZXing (@zxing/library) | 0.21.3 | Apache-2.0 | QRadar |
| `imagetracerjs/` | ImageTracer | 1.2.6 | Unlicense (pubblico dominio) | FrameLab (vettoriale SVG) |
| `realesrgan/` | Real-ESRGAN realesr-general-x4v3 (convertito in ONNX) | 0.2.5.0 | BSD-3-Clause | FrameLab (Migliora con l'AI) |
| `transformers/` | Transformers.js (con ONNX Runtime Web JSEP) | 3.8.1 | Apache-2.0 | Scriba.AI (il modello, Whisper large-v3-turbo di OpenAI, Apache-2.0, si scarica da Hugging Face al primo uso) |

## Aggiornare una libreria

1. Sostituisci il file nella sua cartella e aggiorna la versione qui sopra.
2. In `sw.js` aumenta di 1 il numero di `LIB_CACHE` (es. `koda-lib-1` → `koda-lib-2`):
   così i telefoni scaricano la nuova copia invece di tenere quella vecchia.
3. Nei file di Firebase gli import interni devono puntare a `./firebase-app.js`.

I file di questa cartella non vengono minificati in pubblicazione (sono già minificati).
