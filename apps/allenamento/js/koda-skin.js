// Allen.AI dentro Koda: tema, colore principale, lingua e icone presi dalle Impostazioni di Koda.
// Il codice originale dell'app resta invariato: questo modulo
//  - applica tema (chiaro/scuro) e colore principale scelti in Koda;
//  - traduce l'interfaccia in inglese quando Koda è in inglese;
//  - sostituisce le emoji con icone a linee che seguono i colori del tema.

const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
export const LANG = read('koda-lang') === 'en' ? 'en' : 'it';
window.KODA_LOCALE = LANG === 'en' ? 'en-GB' : 'it-IT';
document.documentElement.lang = LANG;

// ---------------------------------------------------------------- Colore principale
export function applyAccent() {
  const color = read('koda-accent-color') || '#1DB954';
  const root = document.documentElement.style;
  root.setProperty('--accent', color);
  root.setProperty('--accent-2', `color-mix(in srgb, ${color} 70%, #ffffff)`);
  root.setProperty('--accent-dim', `color-mix(in srgb, ${color} 28%, var(--bg))`);
  // Testo sopra il colore principale: scuro su colori chiari, bianco su colori scuri.
  const hex = color.replace('#', '');
  const full = hex.length === 3 ? hex.split('').map(c => c + c).join('') : hex;
  const [r, g, b] = [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16) / 255);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  root.setProperty('--on-accent', lum > 0.55 ? '#0b0b0b' : '#ffffff');
}
applyAccent();
window.addEventListener('storage', e => {
  if (e.key === 'koda-accent-color') applyAccent();
  if (e.key === 'koda-lang') location.reload();
});

// ---------------------------------------------------------------- Icone a tema
const ICONS = {
  '▶': { d: '<polygon points="7 4 19 12 7 20 7 4"/>', fill: true },
  '🗑': { d: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/>' },
  '✏': { d: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>' },
  '✎': { d: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>' },
  '🛌': { d: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>' },
  '📖': { d: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5V21h16"/>' },
  '🔁': { d: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>' },
  '📅': { d: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>' },
  '💪': { d: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>' },
  '↺': { d: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>' },
  '↻': { d: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>' },
  '🕐': { d: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' },
  '⏱': { d: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M10 2h4M12 2v3"/>' },
  '🌅': { d: '<path d="M12 2v6M8 6l4-4 4 4M4.9 10.9l1.4 1.4M2 18h2M20 18h2M17.7 12.3l1.4-1.4M22 22H2M16 18a4 4 0 0 0-8 0"/>' },
  '⬇': { d: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>' },
  '⬆': { d: '<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>' },
  '📊': { d: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>' },
  '📈': { d: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>' },
  '☰': { d: '<path d="M4 6h16M4 12h16M4 18h16"/>' },
  '⏭': { d: '<polygon points="5 4 15 12 5 20 5 4"/><path d="M19 5v14"/>' },
  '🔓': { d: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>' },
  '📷': { d: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>' },
  '⌨': { d: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>' },
  '🎯': { d: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>' }
};
const ICON_RE = new RegExp(`(${Object.keys(ICONS).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\uFE0F?\\s?`, 'u');
const SVG_NS = 'http://www.w3.org/2000/svg';
function makeIcon(ch) {
  const def = ICONS[ch];
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'koda-ico' + (def.fill ? ' is-fill' : ''));
  svg.innerHTML = def.d;
  return svg;
}

// ---------------------------------------------------------------- Traduzioni (IT -> EN)
const EN = {
  'Allen.AI': 'Allen.AI', 'Schede': 'Plans', 'Settimane': 'Weeks', 'Giorni': 'Days', 'Giorno': 'Day', 'Storico': 'History',
  'Dettaglio': 'Details', 'Cibo': 'Food', 'Food': 'Food', 'Impostazioni': 'Settings', 'Opzioni': 'Options', 'Home': 'Home',
  'Allenamento': 'Workout', 'Legenda tecniche': 'Technique legend', 'Offline': 'Offline', 'Indietro': 'Back',
  'Proteine': 'Protein', 'Carboidrati': 'Carbs', 'Zuccheri': 'Sugars', 'Grassi': 'Fat', 'Scansiona': 'Scan', 'Manuale': 'Manual',
  'Inserisci barcode': 'Enter barcode', 'Pasti': 'Meals', 'Modifica obiettivi': 'Edit goals', 'Permesso fotocamera negato': 'Camera permission denied',
  'Annulla': 'Cancel', 'Codice a barre': 'Barcode', 'Cerca per barcode': 'Search by barcode', 'Cerca': 'Search', 'Cerco prodotto...': 'Looking up product...',
  'Prodotto non trovato': 'Product not found', 'Prodotto': 'Product', 'Errore rete': 'Network error', 'Grammi consumati': 'Grams eaten', 'Pasto': 'Meal',
  'Aggiungi al diario': 'Add to diary', 'Salva': 'Save', 'Aggiunto': 'Added', 'Nome alimento': 'Food name', 'Grammi': 'Grams', 'Per 100g': 'Per 100g',
  'Nuovo alimento': 'New food', 'Alimenti': 'Foods', 'Alimento': 'Food', 'Aggiungi alimento': 'Add food', 'Per porzione': 'Per serving', 'Valori nutrizionali': 'Nutrition facts', 'Calorie (kcal)': 'Calories (kcal)', 'Es. Petto di pollo': 'e.g. Chicken breast', 'Elimina alimento': 'Delete food', 'Modifica': 'Edit', 'Elimina': 'Delete', 'Eliminare?': 'Delete?', 'Calorie giornaliere': 'Daily calories', 'Usa settimana': 'Use week', 'Personalizzato': 'Custom', 'Mostra altri': 'Show more', 'Video': 'Video', 'Guida': 'Guide', 'Rifai': 'Redo', 'Sub-esercizio': 'Sub-exercise', 'Rinomina': 'Rename', 'Timer': 'Timer', 'Round': 'Round', 'Esercizio': 'Exercise', 'Settimana': 'Week', 'Catalogo': 'Catalog', 'Prossimo': 'Next', 'Riepilogo': 'Summary', 'Avvia': 'Start', 'Sostituito': 'Replaced',
  'Proteine (g)': 'Protein (g)', 'Carboidrati (g)': 'Carbs (g)', 'Zuccheri (g)': 'Sugars (g)', 'Grassi (g)': 'Fat (g)', 'Obiettivi nutrizionali': 'Nutrition goals',
  'colazione': 'breakfast', 'pranzo': 'lunch', 'cena': 'dinner', 'spuntino': 'snack', 'Colazione': 'Breakfast', 'Pranzo': 'Lunch', 'Cena': 'Dinner', 'Spuntino': 'Snack',
  'Riprendi': 'Resume', 'Prossimo workout': 'Next workout', 'Inizia': 'Start', 'Vedi': 'View', 'Giorno di riposo': 'Rest day', 'Ultimi allenamenti': 'Recent workouts',
  'Inizia il tuo primo workout dalla card sopra.': 'Start your first workout from the card above.', 'Le tue schede': 'Your plans', 'Le tue schede di allenamento, settimana dopo settimana. I dati restano sul tuo dispositivo.': 'Your training plans, week after week. Your data stays on your device.', 'Custom': 'Custom',
  '+ Crea scheda custom': '+ Create custom plan', 'Scheda non trovata': 'Plan not found', 'Attuale': 'Current', 'Modifica scheda': 'Edit plan',
  'Eliminare scheda?': 'Delete plan?', 'Scheda eliminata': 'Plan deleted', 'Elimina scheda': 'Delete plan', 'Riposo': 'Rest',
  'Imposta questa settimana come attuale': 'Set this week as current', 'Recupera e idratati bene.': 'Recover and stay hydrated.', 'mattino': 'morning',
  'Nome scheda': 'Plan name', 'Es. Push Pull Legs': 'e.g. Push Pull Legs', 'Descrizione': 'Description', 'Breve descrizione': 'Short description', 'Colore': 'Color',
  'Nuova scheda': 'New plan', 'Nome obbligatorio': 'Name required', 'Scheda salvata': 'Plan saved', 'Nome esercizio': 'Exercise name', 'reps (es. 8-10)': 'reps (e.g. 8-10)',
  'rec. sec': 'rest sec', '+ Giorno': '+ Day', '+ Settimana': '+ Week', 'Preferenze': 'Preferences', 'Tema': 'Theme', 'Scuro': 'Dark', 'Chiaro': 'Light',
  'Suoni timer': 'Timer sounds', 'Nuova scheda': 'New plan', '+ Nuova scheda': '+ New plan', 'Legenda': 'Legend', 'Azzera': 'Reset', 'Crea scheda': 'Create plan', 'Ripetizioni': 'Reps', 'A tempo': 'Timed', 'Personalizzate': 'Custom', 'Secondi': 'Seconds', '+ Serie': '+ Set', 'Elimina serie': 'Delete set', 'Recupero (s)': 'Rest (s)', 'Titolo settimana': 'Week title', 'Titolo giorno': 'Day title', 'Routine': 'Routines', 'Nuova routine': 'New routine', 'Nuova settimana': 'New week', 'Aggiungi settimana': 'Add week', 'Rinomina settimana': 'Rename week', 'Duplica settimana': 'Duplicate week', 'Elimina settimana': 'Delete week', 'Aggiungi giorno': 'Add day', 'Vuoto': 'Empty', 'Duplica giorno': 'Duplicate day', 'Elimina giorno': 'Delete day', 'Giorno duplicato': 'Day duplicated', 'Giorno di riposo': 'Rest day', 'Nessun esercizio in questo giorno': 'No exercises on this day', 'Riordina esercizi': 'Reorder exercises', 'Recupero Off': 'Rest Off', 'Riordina': 'Reorder', 'Duplica': 'Duplicate', 'Superset': 'Superset', 'Sciogli': 'Ungroup', 'Come eseguirlo': 'How to', 'Video e istruzioni': 'Video & guide', 'Video e guida': 'Video & guide', 'Video dimostrativo': 'Exercise video', 'Uomo': 'Male', 'Donna': 'Female', 'Scegli': 'Select', 'Anteprima video non disponibile': 'Video preview unavailable', 'Catalogo esercizi': 'Exercises catalog', 'Nome esercizio o muscolo': 'Exercise name or muscle', 'Muscolo': 'Muscle', 'Attrezzo': 'Equipment', 'Categoria': 'Category', 'Muscoli': 'Muscles', 'Tutti': 'All', 'Chiudi': 'Close', 'Applica': 'Apply', 'Crea esercizio personalizzato': 'Add custom exercise', 'Aggiungi esercizio': 'Add exercise', 'Dettagli esercizio': 'Exercise details', 'Colore esercizio': 'Exercise color', 'Pesi / Corpo libero': 'Weights / Bodyweight', 'Tempo / Distanza': 'Time / Distance', 'Aggiungi serie': 'Add set', 'Rimuovi serie': 'Remove set', 'Aggiungi round': 'Add round', 'Recupero tra le serie': 'Rest between sets', 'Recupero: Off': 'Rest: Off', 'Note': 'Notes', 'Aggiungi note...': 'Add notes...', 'Inserisci un nome...': 'Enter a name...', 'Elimina esercizio': 'Delete exercise', 'Nessun esercizio trovato': 'No exercises found', 'Caricamento catalogo...': 'Loading catalog...', 'Aggiungiamo qualche esercizio': 'Lets add some exercises', 'Aggiungi muscoli': 'Add muscles', 'Carico muscolare (1-10)': 'Muscle load (1-10)', 'Seleziona i muscoli qui sotto': 'Select muscles below', 'Scrivi muscolo personalizzato...': 'Type custom muscle...', 'Filtra per muscolo': 'Filter by muscle', 'Filtra per attrezzo': 'Filter by equipment', 'Filtra per categoria': 'Filter by category', 'Gruppi muscolari': 'Muscle groups', 'Muscoli specifici': 'Specific muscles', 'Attrezzatura': 'Equipment', 'Routine duplicata': 'Routine duplicated', 'Esercizio aggiunto': 'Exercise added', 'Superset rimosso': 'Superset removed', 'Tocca gli esercizi per creare o rimuovere un superset': 'Tap exercises to add or remove a superset', 'Tocca W / WU / F per cambiare tipo serie': 'Tap W / WU / F to change set type', 'Tocca N / WU / DROP per cambiare tipo serie': 'Tap N / WU / DROP to change set type', 'Breve descrizione (opzionale)': 'Short description (optional)', 'Sostituisci dal catalogo': 'Replace from catalog', 'Timer manuale': 'Manual timer', 'Dati': 'Data', 'Esporta backup': 'Export backup', 'Importa backup': 'Import backup', 'Salva workout, cibo e impostazioni in un file': 'Save workouts, food and settings to a file', 'Ripristina i dati da un file salvato': 'Restore data from a saved file', 'Cancella tutti i dati': 'Delete all data', 'Allen.AI · v1.0 · dati salvati solo sul tuo dispositivo': 'Allen.AI · v1.0 · data saved only on your device', 'Vibrazione': 'Vibration', 'Avvia recupero automatico': 'Auto-start rest timer', 'Mostra "ultima volta"': 'Show "last time"',
  'Progresso schede': 'Plan progress', 'Reset progresso': 'Reset progress', 'Reset': 'Reset', 'Reset eseguito': 'Progress reset', 'Backup': 'Backup',
  'Esporta dati (JSON)': 'Export data (JSON)', 'Importa dati': 'Import data', 'Riferimenti': 'References', 'Legenda tecniche (WU/F/W/B/SST/Drop/Rest pause)': 'Technique legend (WU/F/W/B/SST/Drop/Rest pause)',
  'Zona pericolosa': 'Danger zone', 'Cancellare tutto?': 'Delete everything?', 'Cancella tutto': 'Delete all', 'Tutto azzerato': 'Everything cleared',
  'Cancella tutti i dati': 'Delete all data', 'TUTTI i workout, dati food e impostazioni verranno persi. Azione irreversibile.': 'ALL workouts, food data and settings will be lost. This cannot be undone.',
  'Allen.AI — schede e alimentazione': 'Allen.AI — workouts and nutrition', 'v1.0 · dati salvati solo sul tuo dispositivo': 'v1.0 · data saved only on your device',
  'Backup esportato': 'Backup exported', 'Importare?': 'Import?', 'I dati attuali verranno sovrascritti con quelli del file.': 'Current data will be replaced with the data in the file.',
  'Importa': 'Import', 'Importato': 'Imported', 'File non valido': 'Invalid file', 'Glossario notazione esercizi e tecniche di intensità': 'Exercise notation and intensity techniques',
  'Nessun workout salvato.': 'No saved workouts.', 'Cronologia': 'History', 'Statistiche': 'Statistics', 'Workout': 'Workouts', 'Streak (gg)': 'Streak (days)',
  'Volume tot.': 'Total volume', 'Tempo tot.': 'Total time', 'Progressione esercizio': 'Exercise progress', 'Registra peso & reps per vedere la progressione.': 'Log weight & reps to see your progress.',
  'Workout non trovato': 'Workout not found', 'Questo workout verrà rimosso dallo storico.': 'This workout will be removed from history.', 'Eliminato': 'Deleted',
  'Elimina workout': 'Delete workout', 'Errore caricamento workout': 'Error loading workout', 'Indice': 'Index', 'Tempo allenamento': 'Workout time',
  'Note allenamento': 'Workout notes', 'Termina e salva': 'Finish and save', 'Termina': 'Finish', 'Termina allenamento': 'Finish workout', 'Ottimo allenamento!': 'Nice workout!', 'Riepilogo allenamento': 'Workout summary', 'Salva allenamento': 'Save workout', 'Continua': 'Continue', 'Durata': 'Duration', 'Serie fatte': 'Sets done', 'Esercizi': 'Exercises', 'Elenco esercizi': 'Exercises list', '+ Esercizio': '+ Exercise', '− Serie': '− Set', '+ Note': '+ Notes', 'Sostituisci': 'Replace', 'Sostituisci dal catalogo...': 'Replace from catalog...', 'Sostituisci esercizio': 'Replace exercise', 'Aggiungi esercizio': 'Add exercise', 'Recupero terminato!': 'Rest finished!', 'Drop Set — subito senza recupero!': 'Drop Set — go straight in, no rest!', 'Annulla workout': 'Cancel workout', 'Rinomina esercizio': 'Rename exercise',
  'Workout precedenti': 'Previous workouts', 'Cerca esercizio...': 'Search exercise...', 'Nessun esercizio da workout precedenti.': 'No exercises from previous workouts.', 'Nessun risultato.': 'No results.',
  'Saltato': 'Skipped', 'Rifai round': 'Redo round', 'Avvia round': 'Start round', 'Reps fatte': 'Reps done', 'Salta': 'Skip', 'Fatto': 'Done', 'Nota serie': 'Set note',
  'Es. forma scarsa, ho ceduto a 6...': 'e.g. poor form, failed at 6...', 'RPE & Nota': 'RPE & Note', 'Rimuovi RPE': 'Remove RPE', 'Recupero': 'Rest',
  'Reinserisci': 'Restore', 'Salta esercizio': 'Skip exercise', 'Sostituisci con...': 'Replace with...', 'Timer manuale (sec)': 'Manual timer (sec)',
  'Sciogli superset': 'Ungroup superset', 'Modifica sub-esercizi': 'Edit sub-exercises', 'Sposta su': 'Move up', 'Sposta giù': 'Move down', 'Rimuovi': 'Remove',
  'Rimuovere?': 'Remove?', 'Nome': 'Name', 'Almeno 1 sub-esercizio': 'At least 1 sub-exercise', 'Nuovo nome esercizio': 'New exercise name',
  'Sub-esercizi del superset': 'Superset sub-exercises', 'Normale': 'Normal', 'A tempo': 'Timed', 'Serie': 'Sets', 'Rec.': 'Rest', 'Nuovo esercizio': 'New exercise',
  'Aggiungi': 'Add', 'Servono ≥2 sub-esercizi': 'At least 2 sub-exercises needed', 'Indice esercizi': 'Exercise index', 'Nessuna serie completata': 'No sets completed',
  'Workout salvato': 'Workout saved', 'Conferma': 'Confirm', '+ Serie': '+ Set', 'Nuova versione disponibile': 'New version available',
  'Addominali 12 settimane': 'Abs 12 weeks', '12 settimane periodizzate — focus ipertrofia addominale': '12 periodized weeks — abdominal hypertrophy focus',
  'Programma Forza': 'Strength Program', '5 settimane + settimana intensiva — 4 allenamenti/sett': '5 weeks + intensive week — 4 workouts/week',
  'SETTIMANA INTENSIVA': 'INTENSIVE WEEK', 'Opzioni Allen.AI': 'Allen.AI options', 'Workout in corso': 'Workout in progress',
  'Nessun allenamento ancora.': 'No workouts yet.', 'Settimana corrente': 'This week',
  'Settimana finale ad alta intensità — drop-set e rest pause su quasi tutti gli esercizi.': 'Final high-intensity week — drop sets and rest-pause on almost every exercise.',
  // Legenda delle tecniche
  'Riscaldamento: 15-20 reps con carico molto basso (~40%). Non stancarsi.': 'Warm-up: 15-20 reps with a very light load (~40%). Do not get tired.',
  'Preparazione muscolare: ~70% del carico, 8-15 reps, niente cedimento. Più F consecutive = aumento progressivo del carico.': 'Muscle preparation: ~70% of the load, 8-15 reps, no failure. Several F sets in a row = progressively heavier load.',
  'Serie principale: carico alto, cedimento tra 5 e 10 reps. Se ne fai più di 10, fermati a 8 e usala come Feder aggiuntiva.': 'Main set: heavy load, failure between 5 and 10 reps. If you can do more than 10, stop at 8 and count it as an extra Feder set.',
  'Backload: 12-15 reps con ~50% del carico del Work Set.': 'Backload: 12-15 reps with ~50% of the Work Set load.',
  '1) 8 reps pesanti, 2) 10s riposo, 3) MAX reps stesso carico, 4) 10s riposo, 5) -20% carico + positiva lenta (4s), 6) -20% + negativa lenta, 7) -20% + esplosivo.': '1) 8 heavy reps, 2) 10s rest, 3) MAX reps same load, 4) 10s rest, 5) -20% load + slow concentric (4s), 6) -20% + slow eccentric, 7) -20% + explosive.',
  "Solo nell'ultima serie: -20% peso e riparti senza riposo. Resta nel range di reps indicato (±2).": 'Last set only: -20% weight and continue without rest. Stay within the given rep range (±2).',
  "Nell'ultima serie: peso invariato + 5-8s di riposo + MAX reps. Ripeti per il numero di rest pause indicate.": 'On the last set: same weight + 5-8s rest + MAX reps. Repeat for the number of rest pauses given.',
  'Reps doppie (es. 4×10+10)': 'Double reps (e.g. 4×10+10)',
  'In OGNI serie: 10 reps pesanti + 10 reps con carico minore (senza riposo).': 'In EVERY set: 10 heavy reps + 10 reps with a lighter load (no rest).',
  'Super-serie': 'Superset', 'Esercizio 1 + Esercizio 2 nello stesso riquadro = fai entrambi senza riposo intermedio.': 'Exercise 1 + Exercise 2 in the same box = do both with no rest in between.',
  'Recuperi': 'Rest times', 'Tempi consigliati': 'Recommended times'
};
const RULES = [
  [/^Oggi\b/, 'Today'], [/^Ieri\b/, 'Yesterday'], [/^(\d+) alimenti aggiunti$/, '$1 foods added'], [/^Dalle tue schede \((\d+)\)$/, 'From existing routines ($1)'], [/^Catalogo esercizi \((\d+)\)$/, 'Full exercises catalog ($1)'], [/^Recupero · /, 'Rest · '], [/^Recupero (\d+)s$/, 'Rest $1s'], [/^Mostra altri \((\d+) rimanenti\)$/, 'Show more ($1 left)'], [/^Collega \((\d+)\)$/, 'Link ($1)'], [/^In corso · (\d+)\/(\d+)$/, 'Now playing · $1/$2'], [/^Completa serie (\d+)/, 'Done set $1'], [/^Prossimo: /, 'Next: '], [/^Passa a /, 'Switch to '], [/^Sostituito con /, 'Replaced with '], [/^(\d+)\/(\d+) serie$/, '$1/$2 sets'], [/^Avvia (\d+)s · Serie (\d+)$/, 'Start $1s · Set $2'], [/^Avvia round (\d+)$/, 'Start round $1'],
  [/^Totale settimana:/, 'Week total:'], [/^Sei alla /, 'You are at '], [/^Riportare (.+) alla Settimana 1\?$/, 'Reset $1 to Week 1?'],
  [/^Esegui: /, 'Do: '], [/^Avvia (\d+)s$/, 'Start $1s'], [/^Esercizio (\d+)$/, 'Exercise $1'], [/^Titolo \(Settimana (\d+)\)$/, 'Title (Week $1)'],
  [/^Titolo \(Giorno (\d+)\)$/, 'Title (Day $1)'], [/ \(saltato\)/, ' (skipped)'], [/verrà rimossa\. Lo storico dei workout già fatti resta\./, 'will be removed. The history of completed workouts stays.'],
  [/^Rimuovere "(.+)" da questo workout\?$/, 'Remove "$1" from this workout?'], [/Raggruppa con «(.+)» \(superset\)/, 'Group with «$1» (superset)'],
  [/^Esecuzione — /, 'Running — '], [/^Per 100g:/, 'Per 100g:'],
  [/Programma Forza/g, 'Strength Program'], [/Addominali 12 settimane/g, 'Abs 12 weeks'], [/SETTIMANA INTENSIVA/g, 'INTENSIVE WEEK'],
  [/^Settimana finale ad alta intensità — drop-set e rest pause su quasi tutti gli es\S*/, 'Final high-intensity week — drop sets and rest-pause on almost every exercise'],
  [/\bSettimana\b/g, 'Week'], [/\bSett\./g, 'Wk'], [/\bGiorno\b/g, 'Day'],
  // "serie" ed "esercizi" solo dopo un numero (non dentro le note degli esercizi)
  [/(\d+) esercizi\b/g, '$1 exercises'], [/(\d+) serie\b/g, '$1 sets'],
  // Parole con lettere accentate: confini di parola Unicode
  [/(?<!\p{L})Lunedì(?!\p{L})/gu, 'Monday'], [/(?<!\p{L})Martedì(?!\p{L})/gu, 'Tuesday'], [/(?<!\p{L})Mercoledì(?!\p{L})/gu, 'Wednesday'],
  [/(?<!\p{L})Giovedì(?!\p{L})/gu, 'Thursday'], [/(?<!\p{L})Venerdì(?!\p{L})/gu, 'Friday'], [/(?<!\p{L})LUNEDÌ(?!\p{L})/gu, 'MONDAY'],
  [/\bSabato\b/g, 'Saturday'], [/\bDomenica\b/g, 'Sunday'], [/\bRiposo\b/g, 'Rest'], [/\bPetto\b/g, 'Chest'], [/\bSpalle\b/g, 'Shoulders'], [/\bDorso\b/g, 'Back'],
  [/\bBicipiti\b/g, 'Biceps'], [/\bTricipiti\b/g, 'Triceps'], [/\bGambe\b/g, 'Legs']
];
function translate(text) {
  if (LANG !== 'en' || !text) return text;
  const lead = text.match(/^\s*/)[0];
  const tail = text.match(/\s*$/)[0];
  const core = text.trim();
  if (!core) return text;
  if (Object.prototype.hasOwnProperty.call(EN, core)) return lead + EN[core] + tail;
  let out = core;
  for (const [re, rep] of RULES) out = out.replace(re, rep);
  return lead + out + tail;
}

// ---------------------------------------------------------------- Applicazione sul DOM
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'svg', 'CANVAS']);
function processText(node) {
  const parent = node.parentNode;
  if (!parent || SKIP.has(parent.nodeName) || parent.closest?.('svg')) return;
  let value = node.nodeValue;
  const m = value.match(ICON_RE);
  if (!m) {
    // Prima le icone, poi la traduzione del testo rimasto
    const translated = translate(value);
    if (translated !== value) node.nodeValue = translated;
    return;
  }
  if (parent.nodeName === 'OPTION' || parent.nodeName === 'TITLE') { node.nodeValue = value.replace(new RegExp(ICON_RE.source, 'gu'), ''); return; }
  const before = translate(value.slice(0, m.index));
  const after = value.slice(m.index + m[0].length);
  const icon = makeIcon(m[1]);
  const afterNode = document.createTextNode(after);
  node.nodeValue = before;
  parent.insertBefore(icon, node.nextSibling);
  parent.insertBefore(afterNode, icon.nextSibling);
  processText(afterNode); // eventuali altre emoji nella stessa riga
}
function processAttributes(el) {
  for (const attr of ['placeholder', 'title', 'aria-label']) {
    const v = el.getAttribute?.(attr);
    if (!v) continue;
    const next = translate(v).replace(new RegExp(ICON_RE.source, 'gu'), '').trim();
    if (next !== v) el.setAttribute(attr, next);
  }
}
function processTree(root) {
  if (root.nodeType === 3) { processText(root); return; }
  if (root.nodeType !== 1 || SKIP.has(root.nodeName)) return;
  processAttributes(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  const texts = []; const els = [];
  while (walker.nextNode()) (walker.currentNode.nodeType === 3 ? texts : els).push(walker.currentNode);
  els.forEach(processAttributes);
  texts.forEach(processText);
}
let scheduled = false;
const pending = new Set();
const observer = new MutationObserver(records => {
  for (const r of records) {
    if (r.type === 'characterData') pending.add(r.target);
    else if (r.type === 'attributes') pending.add(r.target);
    else r.addedNodes.forEach(n => pending.add(n));
  }
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => {
    scheduled = false;
    observer.disconnect();
    pending.forEach(n => { if (n.isConnected) processTree(n); });
    pending.clear();
    start();
  });
});
function start() {
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });
}
export function initSkin() {
  processTree(document.body);
  start();
}
// Testo di window.confirm/prompt nativi (se usati)
const nativePrompt = window.prompt.bind(window);
window.prompt = (msg, def) => nativePrompt(translate(String(msg ?? '')), def);
