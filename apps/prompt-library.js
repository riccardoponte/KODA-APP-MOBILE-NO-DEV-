// Libreria di prompt pronti di Prompt.AI (Koda).
// Ogni prompt ha i campi tra parentesi quadre da completare: [Argomento], [Pubblico]...
// I testi sono scritti per funzionare con qualsiasi assistente (ChatGPT, Claude, Gemini, Gemma.AI).
window.PROMPT_CATEGORIES = [
    { id: 'writing', it: 'Scrittura', en: 'Writing' },
    { id: 'work', it: 'Lavoro', en: 'Work' },
    { id: 'study', it: 'Studio', en: 'Study' },
    { id: 'marketing', it: 'Marketing', en: 'Marketing' },
    { id: 'social', it: 'Social', en: 'Social' },
    { id: 'code', it: 'Programmazione', en: 'Coding' },
    { id: 'image', it: 'Immagini', en: 'Images' },
    { id: 'life', it: 'Vita quotidiana', en: 'Everyday life' }
];

window.PROMPT_LIBRARY = [
    // ------------------------------------------------------------------ Scrittura
    {
        id: 'email-pro', cat: 'writing',
        it: { t: 'Email professionale', p: 'Agisci come un esperto di comunicazione aziendale. Scrivi un\'email a [Destinatario e ruolo] per [Scopo dell\'email]. Contesto: [Situazione]. Usa un tono [cordiale / formale], massimo 150 parole, un oggetto chiaro e una richiesta finale precisa. Firma con [Il tuo nome].' },
        en: { t: 'Professional email', p: 'Act as a business communication expert. Write an email to [Recipient and role] to [Purpose of the email]. Context: [Situation]. Use a [friendly / formal] tone, at most 150 words, a clear subject line and a precise final request. Sign as [Your name].' }
    },
    {
        id: 'rewrite', cat: 'writing',
        it: { t: 'Riscrivi un testo più chiaro', p: 'Riscrivi il testo seguente in modo più chiaro, scorrevole e conciso, senza cambiarne il significato. Pubblico: [Chi lo leggerà]. Tono: [Tono desiderato]. Mantieni i dati e i nomi, togli ripetizioni e frasi inutili, e alla fine elenca in 3 punti le modifiche principali.\n\nTesto:\n[Incolla qui il testo]' },
        en: { t: 'Rewrite a text more clearly', p: 'Rewrite the following text to be clearer, smoother and more concise, without changing its meaning. Audience: [Who will read it]. Tone: [Desired tone]. Keep data and names, remove repetitions and filler, and finally list the main changes in 3 points.\n\nText:\n[Paste the text here]' }
    },
    {
        id: 'story', cat: 'writing',
        it: { t: 'Racconto breve', p: 'Agisci come uno scrittore di narrativa. Scrivi un racconto di [Numero] parole ambientato in [Luogo e epoca], con protagonista [Personaggio] che deve affrontare [Conflitto]. Genere: [Genere]. Usa dialoghi naturali, un inizio che catturi subito l\'attenzione e un finale [aperto / a sorpresa].' },
        en: { t: 'Short story', p: 'Act as a fiction writer. Write a [Number]-word story set in [Place and era], whose main character [Character] must face [Conflict]. Genre: [Genre]. Use natural dialogue, an opening that grabs attention right away and a [open / twist] ending.' }
    },
    {
        id: 'summary', cat: 'writing',
        it: { t: 'Riassunto in punti', p: 'Riassumi il testo seguente per [Pubblico]. Scrivi prima una frase che spieghi il messaggio principale, poi i 5 punti chiave in un elenco puntato, poi eventuali numeri o date importanti. Non aggiungere informazioni che non sono nel testo.\n\nTesto:\n[Incolla qui il testo]' },
        en: { t: 'Bullet-point summary', p: 'Summarize the following text for [Audience]. First write one sentence with the main message, then the 5 key points as a bullet list, then any important numbers or dates. Do not add information that is not in the text.\n\nText:\n[Paste the text here]' }
    },
    // ------------------------------------------------------------------ Lavoro
    {
        id: 'meeting', cat: 'work',
        it: { t: 'Verbale di una riunione', p: 'Agisci come assistente di progetto. Dagli appunti seguenti crea un verbale con: partecipanti, decisioni prese, azioni da fare (chi, cosa, entro quando) in una tabella, punti ancora aperti. Scrivi in modo sintetico e professionale.\n\nAppunti:\n[Incolla qui gli appunti]' },
        en: { t: 'Meeting minutes', p: 'Act as a project assistant. From the following notes create minutes with: attendees, decisions made, action items (who, what, by when) in a table, open points. Write concisely and professionally.\n\nNotes:\n[Paste the notes here]' }
    },
    {
        id: 'cv', cat: 'work',
        it: { t: 'Migliora il CV per un annuncio', p: 'Agisci come un recruiter esperto nel settore [Settore]. Confronta il mio CV con l\'annuncio di lavoro e: 1) indica le competenze richieste che mancano o sono poco evidenti, 2) riscrivi le esperienze più rilevanti con verbi d\'azione e risultati misurabili, 3) suggerisci 8 parole chiave per i sistemi ATS. Non inventare esperienze.\n\nAnnuncio:\n[Incolla l\'annuncio]\n\nCV:\n[Incolla il CV]' },
        en: { t: 'Tailor a CV to a job post', p: 'Act as an experienced recruiter in [Industry]. Compare my CV with the job post and: 1) point out required skills that are missing or not evident, 2) rewrite the most relevant experiences with action verbs and measurable results, 3) suggest 8 keywords for ATS systems. Do not invent experience.\n\nJob post:\n[Paste the job post]\n\nCV:\n[Paste the CV]' }
    },
    {
        id: 'cover', cat: 'work',
        it: { t: 'Lettera di presentazione', p: 'Scrivi una lettera di presentazione per la posizione di [Ruolo] presso [Azienda]. Le mie esperienze principali: [Esperienze]. Perché mi interessa l\'azienda: [Motivo]. Massimo 250 parole, tono professionale ma personale, nessuna frase fatta, chiusura con disponibilità a un colloquio.' },
        en: { t: 'Cover letter', p: 'Write a cover letter for the [Role] position at [Company]. My main experience: [Experience]. Why I am interested in the company: [Reason]. At most 250 words, professional yet personal tone, no clichés, closing with availability for an interview.' }
    },
    {
        id: 'swot', cat: 'work',
        it: { t: 'Analisi SWOT', p: 'Agisci come consulente strategico. Prepara un\'analisi SWOT di [Azienda / progetto / idea] nel mercato [Mercato]. Per ogni quadrante indica 4 punti concreti, poi proponi 3 azioni prioritarie che sfruttino i punti di forza per cogliere le opportunità. Presenta tutto in una tabella e segnala le ipotesi da verificare.' },
        en: { t: 'SWOT analysis', p: 'Act as a strategy consultant. Prepare a SWOT analysis of [Company / project / idea] in the [Market] market. For each quadrant give 4 concrete points, then propose 3 priority actions that use strengths to seize opportunities. Present everything in a table and flag the assumptions to verify.' }
    },
    // ------------------------------------------------------------------ Studio
    {
        id: 'explain', cat: 'study',
        it: { t: 'Spiegami un argomento', p: 'Agisci come un insegnante paziente. Spiegami [Argomento] come se avessi [Livello: es. 15 anni / una laurea in altro campo]. Usa un\'analogia della vita quotidiana, un esempio concreto e alla fine 3 domande per verificare se ho capito (con le risposte nascoste in fondo).' },
        en: { t: 'Explain a topic', p: 'Act as a patient teacher. Explain [Topic] to me as if I were [Level: e.g. 15 years old / a graduate in another field]. Use an everyday analogy, a concrete example and finally 3 questions to check my understanding (with the answers at the bottom).' }
    },
    {
        id: 'flashcards', cat: 'study',
        it: { t: 'Flashcard per ripassare', p: 'Dagli appunti seguenti crea [Numero] flashcard per ripassare [Materia]. Formato: tabella con colonne "Domanda" e "Risposta"; risposte brevi (massimo 2 frasi); includi definizioni, date e collegamenti tra concetti. Usa solo le informazioni degli appunti.\n\nAppunti:\n[Incolla qui gli appunti]' },
        en: { t: 'Study flashcards', p: 'From the following notes create [Number] flashcards to review [Subject]. Format: a table with "Question" and "Answer" columns; short answers (at most 2 sentences); include definitions, dates and links between concepts. Use only the information in the notes.\n\nNotes:\n[Paste the notes here]' }
    },
    {
        id: 'plan', cat: 'study',
        it: { t: 'Piano di studio', p: 'Agisci come tutor universitario. Ho l\'esame di [Materia] tra [Numero] giorni e posso studiare [Ore] ore al giorno. Argomenti: [Elenco argomenti]. Crea un piano giorno per giorno con ripassi distribuiti, giorni di esercizi e una simulazione d\'esame finale, in una tabella.' },
        en: { t: 'Study plan', p: 'Act as a university tutor. My [Subject] exam is in [Number] days and I can study [Hours] hours a day. Topics: [List of topics]. Create a day-by-day plan with spaced reviews, practice days and a final mock exam, in a table.' }
    },
    {
        id: 'thesis', cat: 'study',
        it: { t: 'Struttura di una tesina', p: 'Aiutami a strutturare una tesina su [Argomento] per [Corso / scuola]. Proponi un titolo, una domanda di ricerca, un indice in 5-6 capitoli con 2 righe di descrizione ciascuno e il tipo di fonti da cercare. Non scrivere il testo della tesina.' },
        en: { t: 'Essay outline', p: 'Help me outline an essay on [Topic] for [Course / school]. Suggest a title, a research question, a 5-6 chapter outline with a 2-line description each and the kind of sources to look for. Do not write the essay itself.' }
    },
    // ------------------------------------------------------------------ Marketing
    {
        id: 'product', cat: 'marketing',
        it: { t: 'Descrizione di un prodotto', p: 'Agisci come copywriter per e-commerce. Scrivi la descrizione di [Prodotto] per [Cliente ideale]. Caratteristiche: [Caratteristiche]. Struttura: titolo accattivante, 2 righe di introduzione sul beneficio principale, 5 punti elenco con i vantaggi, una chiusura che inviti all\'acquisto. Tono [Tono], massimo 150 parole.' },
        en: { t: 'Product description', p: 'Act as an e-commerce copywriter. Write the description of [Product] for [Ideal customer]. Features: [Features]. Structure: catchy title, 2-line intro on the main benefit, 5 bullet points with benefits, a closing that invites purchase. [Tone] tone, at most 150 words.' }
    },
    {
        id: 'persona', cat: 'marketing',
        it: { t: 'Buyer persona', p: 'Agisci come esperto di marketing. Crea 2 buyer persona per [Prodotto / servizio] in [Mercato]. Per ciascuna: nome fittizio, età, lavoro, obiettivi, problemi, obiezioni all\'acquisto, canali che usa e un messaggio su misura. Segnala cosa andrebbe verificato con dati reali.' },
        en: { t: 'Buyer persona', p: 'Act as a marketing expert. Create 2 buyer personas for [Product / service] in [Market]. For each: fictional name, age, job, goals, pains, purchase objections, channels used and a tailored message. Flag what should be verified with real data.' }
    },
    {
        id: 'newsletter', cat: 'marketing',
        it: { t: 'Newsletter', p: 'Scrivi una newsletter per [Brand] rivolta a [Iscritti]. Argomento: [Novità / offerta]. Includi 3 proposte di oggetto (massimo 45 caratteri), un\'apertura personale, il contenuto in paragrafi brevi, un solo invito all\'azione chiaro: [Azione]. Tono [Tono].' },
        en: { t: 'Newsletter', p: 'Write a newsletter for [Brand] aimed at [Subscribers]. Topic: [News / offer]. Include 3 subject line options (max 45 characters), a personal opening, the content in short paragraphs and a single clear call to action: [Action]. [Tone] tone.' }
    },
    // ------------------------------------------------------------------ Social
    {
        id: 'linkedin', cat: 'social',
        it: { t: 'Post LinkedIn', p: 'Agisci come esperto di personal branding. Scrivi un post LinkedIn su [Esperienza / risultato / riflessione]. Prima riga che incuriosisca, racconto in paragrafi brevi, una lezione concreta per chi legge, domanda finale per stimolare i commenti, 3-5 hashtag pertinenti. Niente emoji in eccesso, massimo 1.300 caratteri.' },
        en: { t: 'LinkedIn post', p: 'Act as a personal branding expert. Write a LinkedIn post about [Experience / result / reflection]. An intriguing first line, the story in short paragraphs, a concrete lesson for the reader, a closing question to spark comments and 3-5 relevant hashtags. No excessive emoji, at most 1,300 characters.' }
    },
    {
        id: 'instagram', cat: 'social',
        it: { t: 'Didascalie Instagram', p: 'Scrivi 5 didascalie per un post Instagram di [Account / brand] che mostra [Contenuto della foto]. Stile [Stile], lunghezza diversa per ciascuna (da 1 riga a 5 righe), con un invito all\'azione e 8 hashtag in fondo. Pubblico: [Pubblico].' },
        en: { t: 'Instagram captions', p: 'Write 5 captions for an Instagram post by [Account / brand] showing [Photo content]. [Style] style, different lengths (from 1 to 5 lines), with a call to action and 8 hashtags at the end. Audience: [Audience].' }
    },
    {
        id: 'calendar', cat: 'social',
        it: { t: 'Piano editoriale', p: 'Agisci come social media manager. Crea un piano editoriale di [Numero] settimane per [Brand] su [Piattaforme]. Obiettivo: [Obiettivo]. Tabella con giorno, piattaforma, formato (post, reel, storia), tema, idea del contenuto e invito all\'azione. Alterna contenuti utili, di intrattenimento e promozionali.' },
        en: { t: 'Content calendar', p: 'Act as a social media manager. Create a [Number]-week content calendar for [Brand] on [Platforms]. Goal: [Goal]. Table with day, platform, format (post, reel, story), theme, content idea and call to action. Alternate useful, entertaining and promotional content.' }
    },
    // ------------------------------------------------------------------ Programmazione
    {
        id: 'debug', cat: 'code',
        it: { t: 'Trova il bug', p: 'Agisci come sviluppatore senior [Linguaggio]. Il codice seguente dovrebbe [Comportamento atteso] ma invece [Comportamento attuale]. Messaggio di errore: [Errore]. Spiega la causa probabile, proponi la correzione minima con il codice modificato e suggerisci un test che lo verifichi.\n\nCodice:\n[Incolla il codice]' },
        en: { t: 'Find the bug', p: 'Act as a senior [Language] developer. The following code should [Expected behavior] but instead [Actual behavior]. Error message: [Error]. Explain the likely cause, propose the minimal fix with the changed code and suggest a test that verifies it.\n\nCode:\n[Paste the code]' }
    },
    {
        id: 'review', cat: 'code',
        it: { t: 'Revisione del codice', p: 'Fai una revisione del codice seguente come un collega esperto: elenca problemi di correttezza, sicurezza, prestazioni e leggibilità in ordine di gravità, con la riga interessata e una proposta di modifica. Non riscrivere tutto il codice.\n\nCodice:\n[Incolla il codice]' },
        en: { t: 'Code review', p: 'Review the following code as an experienced colleague: list correctness, security, performance and readability issues by severity, with the affected line and a suggested change. Do not rewrite all the code.\n\nCode:\n[Paste the code]' }
    },
    {
        id: 'function', cat: 'code',
        it: { t: 'Scrivi una funzione', p: 'Scrivi una funzione in [Linguaggio] che [Cosa deve fare]. Input: [Input]. Output: [Output]. Gestisci i casi limite [Casi limite], aggiungi commenti brevi e 3 esempi d\'uso. Non usare librerie esterne a meno che non sia indispensabile.' },
        en: { t: 'Write a function', p: 'Write a function in [Language] that [What it must do]. Input: [Input]. Output: [Output]. Handle edge cases [Edge cases], add short comments and 3 usage examples. Do not use external libraries unless essential.' }
    },
    {
        id: 'sql', cat: 'code',
        it: { t: 'Query SQL', p: 'Ho queste tabelle: [Tabelle e colonne]. Scrivi una query SQL ([Database: es. PostgreSQL]) che restituisca [Risultato voluto]. Spiega la query riga per riga e indica quali indici la renderebbero più veloce.' },
        en: { t: 'SQL query', p: 'I have these tables: [Tables and columns]. Write an SQL query ([Database: e.g. PostgreSQL]) that returns [Desired result]. Explain the query line by line and say which indexes would make it faster.' }
    },
    // ------------------------------------------------------------------ Immagini
    {
        id: 'photo', cat: 'image',
        it: { t: 'Foto realistica', p: 'Photorealistic photo of [Soggetto] in [Ambientazione], [Ora del giorno] light, shot on a 50mm lens, f/1.8, shallow depth of field, natural colors, high detail, [Inquadratura: close-up / wide shot], [Atmosfera] mood.' },
        en: { t: 'Realistic photo', p: 'Photorealistic photo of [Subject] in [Setting], [Time of day] light, shot on a 50mm lens, f/1.8, shallow depth of field, natural colors, high detail, [Framing: close-up / wide shot], [Mood] mood.' }
    },
    {
        id: 'logo', cat: 'image',
        it: { t: 'Logo minimalista', p: 'Minimalist flat vector logo for [Nome del brand], a [Settore] brand, simple geometric shapes, [Colori] color palette, clean negative space, centered on a plain background, no text other than "[Nome]", modern and memorable.' },
        en: { t: 'Minimal logo', p: 'Minimalist flat vector logo for [Brand name], a [Industry] brand, simple geometric shapes, [Colors] color palette, clean negative space, centered on a plain background, no text other than "[Name]", modern and memorable.' }
    },
    {
        id: 'illustration', cat: 'image',
        it: { t: 'Illustrazione', p: 'Illustration of [Scena] in the style of [Stile: watercolor / 3D render / anime / flat design], [Colori dominanti] colors, soft lighting, rich details, [Formato: 16:9 / square] composition, for [Uso: copertina / post / sito].' },
        en: { t: 'Illustration', p: 'Illustration of [Scene] in the style of [Style: watercolor / 3D render / anime / flat design], [Dominant colors] colors, soft lighting, rich details, [Format: 16:9 / square] composition, for [Use: cover / post / website].' }
    },
    // ------------------------------------------------------------------ Vita quotidiana
    {
        id: 'recipe', cat: 'life',
        it: { t: 'Ricetta con quello che ho', p: 'Agisci come uno chef. Ho questi ingredienti: [Ingredienti]. Proponi 3 ricette per [Numero] persone, pronte in massimo [Minuti] minuti, adatte a [Esigenze: vegetariano, senza glutine…]. Per ciascuna: ingredienti con dosi, passaggi numerati e un consiglio per servirla.' },
        en: { t: 'Recipe from what I have', p: 'Act as a chef. I have these ingredients: [Ingredients]. Suggest 3 recipes for [Number] people, ready in at most [Minutes] minutes, suitable for [Needs: vegetarian, gluten-free…]. For each: ingredients with amounts, numbered steps and a serving tip.' }
    },
    {
        id: 'trip', cat: 'life',
        it: { t: 'Itinerario di viaggio', p: 'Organizza un viaggio di [Numero] giorni a [Destinazione] per [Chi viaggia], con budget [Budget] e interessi [Interessi]. Per ogni giorno: mattina, pomeriggio e sera con spostamenti e tempi, un posto dove mangiare e un consiglio pratico. Segnala cosa prenotare in anticipo.' },
        en: { t: 'Travel itinerary', p: 'Plan a [Number]-day trip to [Destination] for [Travelers], with a [Budget] budget and interests in [Interests]. For each day: morning, afternoon and evening with transfers and times, a place to eat and a practical tip. Flag what to book in advance.' }
    },
    {
        id: 'workout', cat: 'life',
        it: { t: 'Scheda di allenamento', p: 'Agisci come personal trainer. Crea una scheda di [Numero] giorni a settimana per [Obiettivo] per una persona di livello [Livello] con [Attrezzatura disponibile]. Tabella con esercizi, serie, ripetizioni e recupero, più riscaldamento e consigli sulla progressione. Ricorda di consultare un medico in caso di problemi di salute.' },
        en: { t: 'Workout plan', p: 'Act as a personal trainer. Create a [Number]-days-a-week plan for [Goal] for a [Level] person with [Available equipment]. Table with exercises, sets, reps and rest, plus warm-up and progression tips. Remind to consult a doctor in case of health issues.' }
    },
    {
        id: 'decision', cat: 'life',
        it: { t: 'Aiutami a decidere', p: 'Devo scegliere tra [Opzione A] e [Opzione B]. Per me contano soprattutto [Criteri]. Fammi prima 3 domande per capire meglio la situazione, poi confronta le opzioni in una tabella con punteggi da 1 a 5 per ogni criterio e dimmi quale sceglieresti e perché.' },
        en: { t: 'Help me decide', p: 'I must choose between [Option A] and [Option B]. What matters most to me is [Criteria]. First ask me 3 questions to understand the situation better, then compare the options in a table with 1-5 scores for each criterion and tell me which you would choose and why.' }
    }
];
