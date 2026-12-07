// =====================================================================
// PixStudio — Archiviazione Progetti Locale (IndexedDB)
// Salva progetti completi multi-livello con anteprima sul dispositivo
// =====================================================================

const DB_NAME = 'koda-pixstudio-v1';
const STORE = 'projects';
const MAX_PROJECTS = 24;

let dbPromise = null;

function openDb() {
    if (!dbPromise) {
        dbPromise = new Promise((resolve, reject) => {
            const req = indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = () => {
                if (!req.result.objectStoreNames.contains(STORE)) {
                    req.result.createObjectStore(STORE, { keyPath: 'id' });
                }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }
    return dbPromise;
}

async function runTx(mode, fn) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const st = tx.objectStore(STORE);
        let result;
        const req = fn(st);
        if (req) req.onsuccess = () => { result = req.result; };
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    });
}

export async function listProjects() {
    try {
        const all = (await runTx('readonly', st => st.getAll())) || [];
        return all.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    } catch {
        return [];
    }
}

export async function getProject(id) {
    try {
        return await runTx('readonly', st => st.get(id));
    } catch {
        return null;
    }
}

export const loadProject = getProject;

export async function saveProject(project) {
    const record = {
        ...project,
        updatedAt: Date.now()
    };
    await runTx('readwrite', st => st.put(record));
    const all = await listProjects();
    for (const old of all.slice(MAX_PROJECTS)) {
        await runTx('readwrite', st => st.delete(old.id));
    }
    return record;
}

export async function deleteProject(id) {
    await runTx('readwrite', st => st.delete(id));
}
