# Koda AI – app Android

Questa cartella è l'app Android di Koda. Prende il posto di quella generata da Median.
L'app apre il sito pubblicato su GitHub Pages dentro una WebView, cioè un browser integrato nell'app.
Ogni modifica al sito arriva quindi nell'app senza ripubblicarla su Google Play.

## Dove si cambia cosa

| Cosa | File |
|---|---|
| Indirizzo del sito, siti che restano dentro l'app, durata dell'animazione | `app/src/main/java/ai/koda/app/AppConfig.kt` |
| Animazione di apertura (HTML/CSS) | `app/src/main/assets/splash.html` |
| Pagina "Nessuna connessione" | `app/src/main/assets/offline.html` |
| Condividi / copia (ponte con il sito) | `app/src/main/java/ai/koda/app/NativeBridge.kt` |
| Numero di versione | `app/build.gradle.kts` → `versionCode` e `versionName` |
| Icona | `app/src/main/res/mipmap-*` |

Il sito cerca `window.median.share` e `window.median.clipboard`. Il file `NativeBridge.kt` ricrea
questi due comandi, quindi il sito funziona senza modifiche. Questi comandi sono disponibili
solo alle pagine di `riccardoponte.github.io`.

## Compilare

Dalla cartella `android`, in PowerShell:

```powershell
.\gradlew.bat assembleDebug
```
Questo comando crea l'APK di prova `app/build/outputs/apk/debug/app-debug.apk`.
L'app di prova si chiama "Koda (prova)" e si installa accanto a quella di Play senza toccarla.

```powershell
.\gradlew.bat bundleRelease
```
Questo comando crea il file per Google Play: `app/build/outputs/bundle/release/app-release.aab`.
Per caricarlo su Play deve essere firmato con la chiave di caricamento (vedi sotto).

## Chiave di caricamento (una volta sola)

L'app usa la "Firma dell'app di Play": la chiave di firma vera la custodisce Google.
A te serve solo una **chiave di caricamento** (upload key).

1. Crea la chiave. Il comando chiede una password: scegline una e conservala bene.
   ```powershell
   keytool -genkeypair -v -keystore ..\koda-upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
   ```
2. Copia `keystore.properties.example` come `keystore.properties` e inserisci le password.
3. Esporta il certificato da inviare a Google:
   ```powershell
   keytool -export -rfc -keystore ..\koda-upload.jks -alias upload -file ..\upload_certificate.pem
   ```
4. In Play Console apri Koda → *Test e rilascio* → *Configurazione app* → *Integrità app* →
   *Firma dell'app* → **Richiedi la reimpostazione della chiave di caricamento**. Carica il file
   `upload_certificate.pem`. Google risponde di solito entro pochi giorni.

Fai una copia di `koda-upload.jks` e della password in un posto sicuro, fuori dal PC.
**Non vanno mai su GitHub**: il file `.gitignore` li esclude già.

## Pubblicare un aggiornamento

1. In `app/build.gradle.kts` aumenta `versionCode` di 1. L'ultimo pubblicato con Median era il 5.
2. Esegui `.\gradlew.bat bundleRelease`.
3. Carica `app-release.aab` in Play Console. Conviene passare prima dal canale *Test interno*.

Versioni fatte finora: 6 (1.2, primo rilascio nativo), 7 (1.3, posizione), 8 (1.4, microfono),
9 (1.5, motore LiteRT-LM per Gemma.AI e dialogo "Apri impostazioni" per i permessi negati),
10 (1.6, il motore conferma alla pagina gli allegati ricevuti).

### Note di compilazione

- **OneDrive:** se il progetto sta in una cartella sincronizzata da OneDrive, la compilazione può
  fallire con *Unable to delete directory … app\build*. Compila da una copia fuori da OneDrive
  (con `koda-upload.jks` accanto alla cartella `android`) oppure escludi `app\build` dalla sincronizzazione.
- **Kotlin:** LiteRT-LM (Gemma.AI) è compilato con Kotlin 2.4: il plugin Kotlin deve essere almeno 2.4
  (in `build.gradle.kts`). La stessa libreria porta una vecchia `androidx.fragment`: per questo
  `app/build.gradle.kts` include `androidx.fragment:fragment-ktx` recente.
- **Telefoni a 32 bit:** il motore LiteRT-LM esiste solo per arm64 e x86_64; sui telefoni a 32 bit
  Gemma.AI mostra un avviso invece di avviarsi.

## Da verificare prima del primo rilascio

Installa l'aggiornamento dal canale *Test interno* su un telefono che ha già l'app Median
e il modello AI scaricato. Poi controlla che il modello risulti ancora scaricato
(Impostazioni di Koda) e che le preferenze siano rimaste.
L'APK di prova non serve per questo controllo: ha un nome di pacchetto diverso e un'altra firma.
