/*! Ayah Looper — © 2026 Duresa Haji. All rights reserved. https://ayahloop.com — see LICENSE */
// ==========================================
// 1. FIREBASE SETUP & AUTHENTICATION
// ==========================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyB09KBdCHM0MQwK2Vz7T_28e--JWQGMVSc",
    authDomain: "ayah-looper-8563b.firebaseapp.com",
    projectId: "ayah-looper-8563b",
    storageBucket: "ayah-looper-8563b.firebasestorage.app",
    messagingSenderId: "178011354050",
    appId: "1:178011354050:web:bb39bb0860be52e0d0dc5b"
};

// Boot up the Cloud Tools
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
window.db = getFirestore(app); // Attached to window so our save/load functions can reach it later
const provider = new GoogleAuthProvider();

// Track who is logged in
window.currentUser = null;

const authBtn = document.getElementById('authBtn'); // Top bar sign IN
const signOutSettingsBtn = document.getElementById('signOutSettingsBtn'); // Settings sign OUT
const emptyPlayerState = document.getElementById('emptyPlayerState');

// Wire up the TOP BAR button (Only signs IN)
if (authBtn) {
    authBtn.addEventListener('click', () => {
        signInWithPopup(auth, provider).catch(err => {
            setStatus('errSignIn', { msg: err.message });
            console.error("Full Firebase Error:", err);
        });
    });
}

// Wire up the SETTINGS button (Only signs OUT)
if (signOutSettingsBtn) {
    signOutSettingsBtn.addEventListener('click', () => {
        signOut(auth).then(() => {
            document.getElementById('settingsModal').classList.remove('show');
        }).catch(() => setStatus('errSignOut'));
    });
}

// Dynamic UI Updates based on Auth State
onAuthStateChanged(auth, (user) => {
    if (user) {
        window.currentUser = user;

        // HIDE top button, SHOW settings button
        if (authBtn) authBtn.style.display = 'none';
        if (signOutSettingsBtn) {
            signOutSettingsBtn.style.display = 'flex';
            // Cute touch: Show their name/email inside the button!
            refreshSignOutLabel();
        }


        if (typeof loadCutsFromPhone === 'function') {
            loadCutsFromPhone();
        }
        syncSavedSurahs();
    } else {
        window.currentUser = null;

        // SHOW top button, HIDE settings button
        if (authBtn) authBtn.style.display = 'flex';
        if (signOutSettingsBtn) signOutSettingsBtn.style.display = 'none';

    }
});

// ==========================================
// 2. EXISTING AYAH LOOPER LOGIC
// ==========================================

// ==========================================
// SETTINGS MODAL LOGIC
// ==========================================
const settingsModal = document.getElementById('settingsModal');
const settingsBtn = document.getElementById('settingsBtn');
const closeSettingsModalBtn = document.getElementById('closeSettingsModalBtn');

if (settingsBtn && settingsModal) {
    settingsBtn.addEventListener('click', () => settingsModal.classList.add('show'));
    closeSettingsModalBtn.addEventListener('click', () => settingsModal.classList.remove('show'));
    settingsModal.addEventListener('click', (e) => {
        if (e.target === settingsModal) settingsModal.classList.remove('show');
    });
}

// ==========================================
// CUTE AUTH PROMPT LOGIC
// ==========================================
const authPromptModal = document.getElementById('authPromptModal');
const closeAuthPromptBtn = document.getElementById('closeAuthPromptBtn');
const promptSkipBtn = document.getElementById('promptSkipBtn');
const promptSignInBtn = document.getElementById('promptSignInBtn');

function dismissAuthPrompt() {
    authPromptModal.classList.remove('show');
}

if (authPromptModal) {
    closeAuthPromptBtn.addEventListener('click', dismissAuthPrompt);
    promptSkipBtn.addEventListener('click', dismissAuthPrompt);

    // Clicking outside the modal closes it
    authPromptModal.addEventListener('click', (e) => {
        if (e.target === authPromptModal) dismissAuthPrompt();
    });

    // Wire up the Google button inside the prompt
    promptSignInBtn.addEventListener('click', () => {
        dismissAuthPrompt();
        if (!window.currentUser) {
            signInWithPopup(auth, provider).catch(err => setStatus('errSignIn', { msg: err.message }));
        }
    });
}

// The function to trigger the popup, exposed for the inline library script too
window.checkAndShowAuthPrompt = function checkAndShowAuthPrompt() {
    // Only show if NOT logged in, and we haven't asked them before
    if (!window.currentUser && !localStorage.getItem('ayah_auth_prompted')) {
        setTimeout(() => {
            authPromptModal.classList.add('show');
            localStorage.setItem('ayah_auth_prompted', 'true');
        }, 1500); // Wait 1.5 seconds after video loads so it feels natural
    }
};

// ==========================================
// TRANSLATION ENGINE & LANGUAGE MODAL
// ==========================================
const langModal = document.getElementById('langModal');
const langBtn = document.getElementById('langBtn');
const closeLangModalBtn = document.getElementById('closeLangModalBtn');

// Open/Close Modal
if (langBtn && langModal) {
    langBtn.addEventListener('click', () => langModal.classList.add('show'));
    closeLangModalBtn.addEventListener('click', () => langModal.classList.remove('show'));
    langModal.addEventListener('click', (e) => {
        if (e.target === langModal) langModal.classList.remove('show');
    });
}

const t = (k, v) => window.AL_I18N.t(k, v);

// Status line remembers its message key, so it re-translates when the language changes
let lastStatus = null;
function setStatus(key, vars) {
    lastStatus = [key, vars];
    const el = document.getElementById('statusText');
    if (!el) return;
    if (vars && vars.range) {
        // Time ranges get their own left-to-right box so they never flip inside Arabic/Urdu text
        const parts = t(key, Object.assign({}, vars, { range: '\u0000' })).split('\u0000');
        const box = document.createElement('span');
        box.className = 'tc'; box.dir = 'ltr'; box.textContent = vars.range;
        el.replaceChildren(parts[0], box, parts[1] || '');
    } else {
        el.textContent = t(key, vars);
    }
}


// Language: one shared dictionary (i18n.js) for every page
document.querySelectorAll('.lang-select').forEach(btn => {
    btn.addEventListener('click', (e) => {
        window.AL_I18N.apply(e.currentTarget.getAttribute('data-lang'));
        if (langModal) langModal.classList.remove('show');
    });
});
window.addEventListener('ayah:lang', () => {
    if (lastStatus) setStatus(lastStatus[0], lastStatus[1]);
    if (typeof renderSlices === 'function' && typeof sliceList !== 'undefined') renderSlices();
    if (typeof setLoopButton === 'function' && typeof toggleLoopBtn !== 'undefined') setLoopButton(isLooping);
    if (typeof refreshSpeedLabel === 'function') refreshSpeedLabel();
    if (window.currentUser) refreshSignOutLabel();
});

const video = document.getElementById('quranVideo');
const videoUpload = document.getElementById('videoUpload');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const statusText = document.getElementById('statusText');
const markCutBtn = document.getElementById('markCutBtn');
const toggleLoopBtn = document.getElementById('toggleLoopBtn');
const sliceList = document.getElementById('sliceList');
const loopDelayInput = document.getElementById('loopDelay');
// Pause between repeats: 0 to 30 seconds
function clampDelay() {
    let v = parseFloat(loopDelayInput.value);
    if (!isFinite(v) || v < 0) v = 0;
    if (v > 30) v = 30;
    if (String(v) !== loopDelayInput.value) loopDelayInput.value = v;
    return v;
}
loopDelayInput.addEventListener('change', clampDelay);
loopDelayInput.addEventListener('blur', clampDelay);

const exportBtn = document.getElementById('exportBtn');
const importBtn = document.getElementById('importBtn');
const importInput = document.getElementById('importInput');

// NEW: Tajweed Mode Button
const speedBtn = document.getElementById('speedBtn');

let slices = [];

function refreshSpeedLabel() {
    const el = document.getElementById('speedLabel');
    if (el) el.textContent = t('speedLabel', { n: (typeof video !== 'undefined' ? video.playbackRate : 1) });
}
function refreshSignOutLabel() {
    const btn = document.getElementById('signOutSettingsBtn');
    if (btn && window.currentUser) btn.querySelector('span').textContent = t('signOutAs', { name: window.currentUser.email.split('@')[0] });
}

// Loop button + timeline highlight in one place
function setLoopButton(on) {
    toggleLoopBtn.innerHTML = on
        ? `<i class="ph-fill ph-stop"></i> <span>${t('stopLooping')}</span>`
        : `<i class="ph-bold ph-repeat"></i> <span>${t('startLooping')}</span>`;
    toggleLoopBtn.classList.toggle('stop-state', on);
    paintRepeatBadge();
    if (!on) {
        loopRange = null;
        window.dispatchEvent(new CustomEvent('ayah:active', { detail: null }));
        document.querySelectorAll('#sliceList .cut-item').forEach(li => li.classList.remove('is-active'));
    }
}
let currentSliceIndex = 0;
let lastCutTime = 0.0;
// Repeat each part N times, then move on to the next part (0 = forever)
const REPEAT_CHOICES = [0, 1, 2, 3, 5, 7, 10, 15, 20, 30];
let repeatTarget = (() => { const v = Number(localStorage.getItem('ayah_repeats')); return REPEAT_CHOICES.includes(v) ? v : 0; })();
let repeatsDone = 0;
function announceRepeats() { window.dispatchEvent(new CustomEvent('ayah:repeat', { detail: { done: repeatsDone, target: repeatTarget } })); paintRepeatBadge(); }
function resetRepeats() { repeatsDone = 0; announceRepeats(); }
function paintRepeatBadge() {
    const b = document.getElementById('repeatBadge');
    if (!b) return;
    b.hidden = !(isLooping && repeatTarget);
    b.textContent = t('repeatOf', { n: Math.min(repeatsDone + 1, repeatTarget), m: repeatTarget });
}
let isLooping = false; 
let loopTimeout = null; 

// NEW: Dynamic Memory Key (Surah-Specific Saving)
let currentFileKey = 'savedQuranCuts_default'; 

// Auto-detect if we loaded a Surah from the library on page load
const urlParams = new URLSearchParams(window.location.search);
const passedTitle = urlParams.get('title');
const passedRecording = window.AL_SAVED && window.AL_SAVED.findRecording(urlParams.get('audio'));
const passedReciter = passedRecording ? passedRecording.rk : null;   // always the reciter actually playing
// Cuts made before cuts were kept per reciter lived under the title alone
let legacyFileKey = null;
if (passedTitle) {
    const base = `ayahLooper_${passedTitle.replace(/\s+/g, '_')}`;
    // Each reciter gets its own cuts: "ayahLooper_Al-Mulk__alafasy"
    const isMushafRecording = window.AL_SPLIT && window.AL_SPLIT.isQdc(urlParams.get('audio'));
    // Quran.com's recording (used for Mushaf splitting) has different timing: its cuts live separately
    currentFileKey = passedReciter ? `${base}__${passedReciter}${isMushafRecording ? '__qdc' : ''}` : base;
    if (passedReciter && !isMushafRecording) legacyFileKey = base;
    setTimeout(() => loadCutsFromPhone(), 200); // Auto-load previously saved cuts!
}
const migratedFlag = () => legacyFileKey ? legacyFileKey.replace('ayahLooper_', 'ayahLooper_migrated_') : null;

// Lets the page ask how many cuts this recitation has (used before switching reciter)
window.AL_CUTS = { count: () => slices.length, key: () => currentFileKey, hasPages: () => slices.some(s => s.page) };

async function saveCutsToPhone() {
    // Still save locally for offline use
    localStorage.setItem(currentFileKey, JSON.stringify(slices));

    // Push to the Cloud!
    if (window.currentUser && window.db) {
        try {
            const docRef = doc(window.db, "users", window.currentUser.uid, "cuts", currentFileKey);
            const clean = sanitizeSlices(slices) || [];
            await setDoc(docRef, {
                savedSlices: clean,
                savedLastTime: clean.length ? clean[clean.length - 1].end : 0
            });
        } catch (err) {
            console.error("Error saving to cloud:", err);
        }
    }
}

// Cuts can come from an imported file, the cloud or older saved data, so never trust their shape:
// keep only real time ranges (numbers, start before end, under 10 hours), at most 2,000, in order.
const MAX_CUTS = 2000;
function sanitizeSlices(list) {
    if (!Array.isArray(list)) return null;
    const clean = [];
    for (const s of list.slice(0, MAX_CUTS)) {
        if (!s || typeof s !== 'object') continue;
        const start = Number(s.start), end = Number(s.end);
        if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start || end > 36000) continue;
        const c = { start: Math.round(start * 1000) / 1000, end: Math.round(end * 1000) / 1000 };
        // optional Mushaf labels from splitting: page, part, lines l1–l2, ayahs a1–a2
        for (const k of ['page', 'part', 'l1', 'l2', 'a1', 'a2']) if (Number.isInteger(s[k]) && s[k] >= 1 && s[k] <= 999) c[k] = s[k];
        clean.push(c);
    }
    clean.sort((a, b) => a.start - b.start);
    clean.forEach((s, i) => { s.id = i + 1; });
    return clean;
}

async function loadCutsFromPhone() {
    const apply = (list, lastTime, statusKey) => {
        slices = sanitizeSlices(list) || [];
        lastCutTime = slices.length ? slices[slices.length - 1].end : 0.0;
        renderSlices();
        if (urlParams.get('split') === 'done' && slices.length) {
            const pages = new Set(slices.map(x => x.page).filter(Boolean)).size;
            setStatus(pages ? 'splitDone' : 'splitDoneAyahs', { n: slices.length, p: pages });
            const q = new URLSearchParams(location.search); q.delete('split');
            history.replaceState(null, '', 'index.html?' + q.toString());
        } else {
            setStatus(statusKey, { n: slices.length });
        }
    };

    // 1. Cloud copy for this reciter (when signed in)
    if (window.currentUser && window.db) {
        try {
            const snap = await getDoc(doc(window.db, "users", window.currentUser.uid, "cuts", currentFileKey));
            if (snap.exists() && (snap.data().savedSlices || []).length) {
                const data = snap.data();
                apply(data.savedSlices, data.savedLastTime, 'statusLoadedCloud');
                return;
            }
            // Older cuts saved before reciters were separated: they move to the first reciter opened
            if (legacyFileKey && !localStorage.getItem(migratedFlag())) {
                const legacyRef = doc(window.db, "users", window.currentUser.uid, "cuts", legacyFileKey);
                const old = await getDoc(legacyRef);
                const od = old.exists() ? old.data() : null;
                if (od && (od.savedSlices || []).length && !od.migratedTo) {
                    apply(od.savedSlices, od.savedLastTime, 'statusLoadedCloud');
                    await saveCutsToPhone();
                    await setDoc(legacyRef, { migratedTo: passedReciter, savedSlices: [] });
                    localStorage.setItem(migratedFlag(), passedReciter);
                    localStorage.removeItem(legacyFileKey);
                    return;
                }
            }
        } catch (err) {
            console.error("Error loading from cloud:", err);
        }
    }

    // 2. This device
    const savedData = localStorage.getItem(currentFileKey);
    if (savedData) {
        let parsed = null; try { parsed = JSON.parse(savedData); } catch (e) {}
        apply(parsed, null, 'statusLoadedLocal');
        return;
    }
    if (legacyFileKey && !localStorage.getItem(migratedFlag())) {
        const legacy = localStorage.getItem(legacyFileKey);
        let list = []; try { list = sanitizeSlices(JSON.parse(legacy)) || []; } catch (e) {}
        if (list.length) {
            apply(list, null, 'statusLoadedLocal');
            localStorage.setItem(currentFileKey, legacy);
            localStorage.setItem(migratedFlag(), passedReciter);
            localStorage.removeItem(legacyFileKey);
            saveCutsToPhone();
            return;
        }
    }
    setStatus('instructionText');
}

// --- NEW: Tajweed Mode (Speed Control) ---
const speeds = [1, 0.75, 0.5];
let currentSpeedIndex = 0;

if (speedBtn) {
    speedBtn.addEventListener('click', () => {
        currentSpeedIndex = (currentSpeedIndex + 1) % speeds.length;
        const newSpeed = speeds[currentSpeedIndex];
        video.playbackRate = newSpeed;
        refreshSpeedLabel();
    });
}

exportBtn.addEventListener('click', () => {
    if (slices.length === 0) {
        setStatus('statusNoExport');
        return;
    }
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(slices, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    // Name the export file based on the Surah!
    downloadAnchorNode.setAttribute("download", `${currentFileKey}.json`);
    document.body.appendChild(downloadAnchorNode); 
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
});

importBtn.addEventListener('click', () => { importInput.click(); });

importInput.addEventListener('change', (event) => {
    const file = event.target.files[0];
    if (!file) return;
    if (file.size > 1024 * 1024) { setStatus('errBadFile'); importInput.value = ''; return; } // real cut files are a few KB

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const importedSlices = sanitizeSlices(JSON.parse(e.target.result));
            if (importedSlices && importedSlices.length) {
                slices = importedSlices;
                lastCutTime = slices.length > 0 ? slices[slices.length - 1].end : 0.0;
                saveCutsToPhone();
                renderSlices();
                setStatus('statusImported', { n: slices.length });
            } else {
                setStatus('errBadFile');
            }
        } catch (error) {
            setStatus('errReadFile');
        }
        importInput.value = ""; 
    };
    reader.readAsText(file);
});

// ==========================================
// EDIT MODAL LOGIC & STATE
// ==========================================
let currentEditIndex = null;
const editModal = document.getElementById('editModal');
const closeEditModalBtn = document.getElementById('closeEditModalBtn');
const editModalTitle = document.getElementById('editModalTitle');
const editStartVal = document.getElementById('editStartVal');
const editEndVal = document.getElementById('editEndVal');
const mergeUpBtn = document.getElementById('mergeUpBtn');
const mergeDownBtn = document.getElementById('mergeDownBtn');

// Close Modal Event
closeEditModalBtn.addEventListener('click', () => editModal.classList.remove('show'));
editModal.addEventListener('click', (e) => {
    if (e.target === editModal) editModal.classList.remove('show');
});

// Helper to refresh the modal's text numbers dynamically
function updateModalUI() {
    if (currentEditIndex === null) return;
    const slice = slices[currentEditIndex];
    editStartVal.innerText = slice.start.toFixed(1);
    editEndVal.innerText = slice.end.toFixed(1);
    
    // Hide/Show merge buttons if they are at the very top or bottom of the list
    mergeUpBtn.style.opacity = currentEditIndex > 0 ? '1' : '0.3';
    mergeUpBtn.style.pointerEvents = currentEditIndex > 0 ? 'auto' : 'none';
    
    mergeDownBtn.style.opacity = currentEditIndex < slices.length - 1 ? '1' : '0.3';
    mergeDownBtn.style.pointerEvents = currentEditIndex < slices.length - 1 ? 'auto' : 'none';
}

// Modal Fine-Tune Logic
function nudgeCutModal(property, amount) {
    if (currentEditIndex === null) return;
    let newValue = slices[currentEditIndex][property] + amount;
    
    // Safety checks to prevent overlapping cuts
    if (property === 'start') {
        if (newValue < 0) newValue = 0;
        if (newValue >= slices[currentEditIndex].end - 0.5) newValue = slices[currentEditIndex].end - 0.5;
    } else if (property === 'end') {
        if (newValue <= slices[currentEditIndex].start + 0.5) newValue = slices[currentEditIndex].start + 0.5;
        if (video.duration && newValue > video.duration) newValue = video.duration;
    }
    
    slices[currentEditIndex][property] = newValue;
    
    if (currentEditIndex === slices.length - 1 && property === 'end') {
        lastCutTime = newValue;
    }
    
    saveCutsToPhone();
    updateModalUI(); // Updates the text in the popup instantly
    renderSlices();  // Updates the list behind the popup
}

// Attach Tune Button Listeners
document.getElementById('editStartMinus').addEventListener('click', () => nudgeCutModal('start', -0.5));
document.getElementById('editStartPlus').addEventListener('click', () => nudgeCutModal('start', 0.5));
document.getElementById('editEndMinus').addEventListener('click', () => nudgeCutModal('end', -0.5));
document.getElementById('editEndPlus').addEventListener('click', () => nudgeCutModal('end', 0.5));

// Attach Merge Button Listeners
// When two labelled parts are merged, the result covers both (or loses page labels if pages differ)
function joinLabels(a, b) {
    if (a.page && b.page && a.page === b.page) { a.l2 = Math.max(a.l2 || 0, b.l2 || 0) || a.l2; }
    else { delete a.page; delete a.part; delete a.l1; delete a.l2; }
    if (a.a1 && b.a2) a.a2 = Math.max(a.a2 || 0, b.a2);
    else { delete a.a1; delete a.a2; }
}

mergeUpBtn.addEventListener('click', () => {
    if (currentEditIndex > 0) {
        joinLabels(slices[currentEditIndex - 1], slices[currentEditIndex]);
        slices[currentEditIndex - 1].end = slices[currentEditIndex].end;
        slices.splice(currentEditIndex, 1);
        finishMerge();
    }
});

mergeDownBtn.addEventListener('click', () => {
    if (currentEditIndex < slices.length - 1) {
        joinLabels(slices[currentEditIndex], slices[currentEditIndex + 1]);
        slices[currentEditIndex].end = slices[currentEditIndex + 1].end;
        slices.splice(currentEditIndex + 1, 1);
        finishMerge();
    }
});

function finishMerge() {
    lastCutTime = slices.length > 0 ? slices[slices.length - 1].end : 0.0;
    saveCutsToPhone();
    renderSlices();
    editModal.classList.remove('show'); // Close modal when done merging
}

// ==========================================
// THE NEW CLEAN RENDER FUNCTION
// ==========================================
const STAR = '<svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="50,3 63.6,17.1 83.2,16.8 82.9,36.4 97,50 82.9,63.6 83.2,83.2 63.6,82.9 50,97 36.4,82.9 16.8,83.2 17.1,63.6 3,50 17.1,36.4 16.8,16.8 36.4,17.1"/></svg>';

function fmtTime(sec) {
    const m = Math.floor(sec / 60);
    const s = (sec % 60).toFixed(1).padStart(4, '0');
    return `${m}:${s}`;
}

// Label for a cut: a Mushaf part ("Part 2", lines 6–10 · ayahs 3–5), a real ayah, or a numbered cut
function cutLabel(slice) {
    const ayahs = slice.a1 ? (slice.a1 === slice.a2 || !slice.a2 ? t('ayahN', { n: slice.a1 }) : t('ayahsRange', { a: slice.a1, b: slice.a2 })) : '';
    if (slice.page) return { mark: slice.part, title: t('partN', { n: slice.part }), meta: [t('linesRange', { a: slice.l1, b: slice.l2 }), ayahs].filter(Boolean).join(' · ') };
    if (slice.a1) return { mark: slice.a1, title: ayahs, meta: null };
    return { mark: slice.id, title: t('ayahN', { n: slice.id }), meta: null };
}

// Page heading with the "link" loops of the 3-part method: parts 1–2, then the whole page
function pageHeading(page, from, to) {
    const li = document.createElement('li');
    li.className = 'page-group';
    const h = document.createElement('span');
    h.className = 'page-name'; h.textContent = t('pageN', { n: page });
    li.append(h);
    const chips = document.createElement('span'); chips.className = 'link-chips';
    const chip = (label, a, b, kind) => {
        const c = document.createElement('button');
        c.type = 'button'; c.className = 'link-chip'; c.dataset.from = a; c.dataset.to = b;
        c.innerHTML = '<i class="ph-bold ph-link"></i> '; c.append(label);
        c.addEventListener('click', () => startLoopRange(a, b, kind));
        return c;
    };
    if (to - from >= 2) chips.append(chip(t('loopParts12'), from, from + 1, 'link'));
    if (to > from) chips.append(chip(t('loopWholePage'), from, to, 'page'));
    li.append(chips);
    return li;
}

function renderSlices() {
    sliceList.textContent = '';
    if (loopRange && (!slices[loopRange.from] || !slices[loopRange.to])) loopRange = null;

    slices.forEach((slice, index) => {
        slice.id = index + 1;

        // New page → heading (only when cuts came from Mushaf splitting)
        if (slice.page && (index === 0 || slices[index - 1].page !== slice.page)) {
            let last = index;
            while (slices[last + 1] && slices[last + 1].page === slice.page) last++;
            sliceList.appendChild(pageHeading(slice.page, index, last));
        }

        const li = document.createElement('li');
        li.className = 'cut-item' + (slice.page ? ' is-part' : '');
        li.dataset.index = index;

        const lab = cutLabel(slice);
        const play = document.createElement('button');
        play.className = 'cut-play';
        play.title = slice.page ? t('pageN', { n: slice.page }) + ' · ' + lab.title : t('loopAyahN', { n: lab.mark });
        play.innerHTML = `<span class="medallion">${STAR}<span>${lab.mark}</span></span>
            <span class="cut-meta"><strong></strong><span class="tc" dir="ltr">${fmtTime(slice.start)} – ${fmtTime(slice.end)}</span></span>`;
        play.querySelector('strong').textContent = lab.title;
        if (lab.meta) {
            const m = document.createElement('span'); m.className = 'cut-lines'; m.textContent = lab.meta;
            play.querySelector('.cut-meta').insertBefore(m, play.querySelector('.tc'));
        }
        play.addEventListener('click', () => startLoopAt(index));

        const actions = document.createElement('div');
        actions.className = 'cut-actions';

        const editBtn = document.createElement('button');
        editBtn.innerHTML = '<i class="ph ph-pencil-simple"></i>';
        editBtn.title = editBtn.ariaLabel = t('editAyahN', { n: slice.id });
        editBtn.addEventListener('click', () => {
            currentEditIndex = index;
            editModalTitle.textContent = t('editAyahN', { n: slice.id });
            updateModalUI();
            editModal.classList.add('show');
        });

        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'del';
        deleteBtn.innerHTML = '<i class="ph ph-trash"></i>';
        deleteBtn.title = deleteBtn.ariaLabel = t('deleteAyahN', { n: slice.id });
        deleteBtn.addEventListener('click', () => {
            slices.splice(index, 1);
            lastCutTime = slices.length > 0 ? slices[slices.length - 1].end : 0.0;
            saveCutsToPhone();
            if (isLooping) {
                isLooping = false;
                clearTimeout(loopTimeout);
                loopTimeout = null;
                video.pause();
                setLoopButton(false);
                prevBtn.disabled = true;
                nextBtn.disabled = true;
            }
            renderSlices();
        });

        actions.append(editBtn, deleteBtn);
        li.append(play, actions);
        sliceList.appendChild(li);
    });

    const countEl = document.getElementById('cutCount');
    if (countEl) countEl.textContent = slices.length ? t('cutCount', { n: slices.length }) : '';
    const emptyEl = document.getElementById('cutsEmpty');
    if (emptyEl) emptyEl.style.display = slices.length ? 'none' : '';
    if (isLooping) markActive();
    window.dispatchEvent(new CustomEvent('ayah:slices', { detail: slices.map(s => ({ start: s.start, end: s.end, page: s.page || 0, a1: s.a1 || 0, a2: s.a2 || 0, id: s.id })) }));
    window.dispatchEvent(new CustomEvent('ayah:cuts'));
}

// --- Now playing: softly mark the part (and its page) the recitation is in, and keep it in view ---
let nowIndex = -1, listTouchedAt = 0;
const cutsBox = document.getElementById('cutsContainer');
if (cutsBox) ['wheel', 'touchstart', 'pointerdown'].forEach(ev => cutsBox.addEventListener(ev, () => { listTouchedAt = Date.now(); }, { passive: true }));
function markNow(force) {
    const t = video.currentTime;
    let i = -1;
    if (video.getAttribute('src') && !video.paused || force) i = slices.findIndex(s => t >= s.start && t < s.end);
    if (i === nowIndex && !force) return;
    nowIndex = i;
    sliceList.querySelectorAll('.is-now').forEach(el => el.classList.remove('is-now'));
    if (i < 0) return;
    const li = sliceList.querySelector(`.cut-item[data-index="${i}"]`);
    if (!li) return;
    li.classList.add('is-now');
    let h = li.previousElementSibling;
    while (h && !h.classList.contains('page-group')) h = h.previousElementSibling;
    if (h && slices[i].page) h.classList.add('is-now');
    // keep it visible inside the list, unless the person scrolled the list in the last few seconds
    if (cutsBox && Date.now() - listTouchedAt > 4000) {
        const box = cutsBox.getBoundingClientRect(), r = li.getBoundingClientRect();
        if (r.top < box.top + 8 || r.bottom > box.bottom - 8) {
            const target = cutsBox.scrollTop + (r.top - box.top) - box.height / 3;
            cutsBox.scrollTo({ top: Math.max(0, target), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        }
    }
}
video.addEventListener('timeupdate', () => markNow(false));
video.addEventListener('seeked', () => markNow(true));
video.addEventListener('pause', () => markNow(true));
window.addEventListener('ayah:cuts', () => { nowIndex = -1; markNow(true); });

function markActive() {
    document.querySelectorAll('#sliceList .cut-item').forEach(li => {
        const i = Number(li.dataset.index);
        li.classList.toggle('is-active', loopRange ? (i >= loopRange.from && i <= loopRange.to) : i === currentSliceIndex);
    });
    document.querySelectorAll('#sliceList .link-chip').forEach(b => {
        b.classList.toggle('is-active', !!loopRange && +b.dataset.from === loopRange.from && +b.dataset.to === loopRange.to);
    });
}

function startLoopRange(from, to, kind) {
    if (!video.getAttribute('src') || !slices[from] || !slices[to]) return;
    clearTimeout(loopTimeout);
    loopTimeout = null;
    isLooping = true;
    setLoopButton(true);
    loopRange = { from, to, kind };
    currentSliceIndex = from;
    repeatsDone = 0;
    video.currentTime = slices[from].start;
    video.play();
    updateUI();
}

// Tap an ayah in the list to loop it straight away
function startLoopAt(index) {
    if (!video.getAttribute('src')) return;
    clearTimeout(loopTimeout);
    loopTimeout = null;
    isLooping = true;
    setLoopButton(true);
    loopRange = null;
    currentSliceIndex = index;
    repeatsDone = 0;
    const active = getActiveSlice();
    if (active) video.currentTime = active.start;
    video.play();
    updateUI();
}

videoUpload.addEventListener('change', function() {
    const file = this.files[0];
    if (file) {
        // Update the unique key based on the local file name!
        currentFileKey = `ayahLooper_${file.name.replace(/\s+/g, '_')}`;
        video.src = URL.createObjectURL(file);
        if (emptyPlayerState) emptyPlayerState.classList.add('hidden');
        isLooping = false;
        clearTimeout(loopTimeout);
        loopTimeout = null;
        setLoopButton(false);
        
        // Wipe the array and load any past cuts for this specific file
        slices = [];
        loadCutsFromPhone();
    }
});

markCutBtn.addEventListener('click', () => {
    const cutTime = video.currentTime;
    if (cutTime <= lastCutTime) return;

    const newSlice = { id: slices.length + 1, start: lastCutTime, end: cutTime };
    slices.push(newSlice); 
    lastCutTime = cutTime; 
    
    saveCutsToPhone(); 
    renderSlices(); 

    // Trigger the tactile scissors animation
    markCutBtn.classList.add('cut-success-animate');
    
    // Provide physical haptic feedback on mobile phones
    if (navigator.vibrate) navigator.vibrate(50);

    // Remove the animation class after 400ms so it is ready for the next cut
    setTimeout(() => { 
        markCutBtn.classList.remove('cut-success-animate'); 
    }, 400); 
});

function getTotalSlicesCount() {
    if (video.duration && lastCutTime < video.duration - 0.5) {
        return slices.length + 1;
    }
    return slices.length;
}

// Linking: loop several neighbouring parts as one (e.g. parts 1–2, or a whole page)
let loopRange = null; // { from, to, page, kind: 'link' | 'page' }

function getActiveSlice() {
    if (loopRange && slices[loopRange.from] && slices[loopRange.to]) {
        return { id: 'range', start: slices[loopRange.from].start, end: slices[loopRange.to].end };
    }
    if (slices.length === 0 && currentSliceIndex === 0) {
        if (video.duration) return { id: "Remaining", start: 0, end: video.duration };
        return null;
    }
    
    if (currentSliceIndex < slices.length) {
        return slices[currentSliceIndex];
    } else {
        return {
            id: "Remaining",
            start: lastCutTime,
            end: video.duration || video.currentTime + 1 
        };
    }
}

toggleLoopBtn.addEventListener('click', () => {
    if (!video.getAttribute('src')) {
        setStatus('statusOpenFirst');
        return;
    }
    
    isLooping = !isLooping; 
    loopRange = null;
    
    if (isLooping) {
        setLoopButton(true);
        currentSliceIndex = 0; 
        repeatsDone = 0;
        
        const active = getActiveSlice();
        if (active) video.currentTime = active.start;
        video.play();
        updateUI();
    } else {
        setLoopButton(false);
        setStatus('statusLoopStopped');
        prevBtn.disabled = true;
        nextBtn.disabled = true;
        
        clearTimeout(loopTimeout);
        loopTimeout = null;
    }
});

// Checks whether playback reached the end of the ayah being looped.
// 'timeupdate' only fires about 4 times a second, which let up to ~0.25s of the
// next ayah leak through, so while looping we also check on every animation frame.
function checkLoopEnd() {
    if (!video.getAttribute('src') || !isLooping || loopTimeout) return;

    const currentSlice = getActiveSlice();
    if (!currentSlice) return;

    // Stop one frame early so the next ayah's first sound never plays
    if (video.currentTime >= currentSlice.end - 0.015 * video.playbackRate) {
        video.pause();

        const delayMs = clampDelay() * 1000;
        repeatsDone++;
        // Repeated enough? Move on to the next part, or finish after the last one.
        let moveTo = null;
        if (repeatTarget && repeatsDone >= repeatTarget) {
            const lastIdx = loopRange ? loopRange.to : currentSliceIndex;
            if (lastIdx < getTotalSlicesCount() - 1) moveTo = lastIdx + 1;
            else {
                isLooping = false;
                repeatsDone = 0;
                setLoopButton(false);
                setStatus('statusRepeatsDone', { n: repeatTarget });
                prevBtn.disabled = true; nextBtn.disabled = true;
                announceRepeats();
                return;
            }
        }
        if (delayMs > 0) {
            setStatus('statusPausing', { s: loopDelayInput.value });
        }
        announceRepeats();

        loopTimeout = setTimeout(() => {
            if (moveTo != null) { loopRange = null; currentSliceIndex = moveTo; repeatsDone = 0; }
            const next = moveTo != null ? getActiveSlice() : currentSlice;
            video.currentTime = next.start;
            video.play();
            loopTimeout = null;
            updateUI();
        }, delayMs);
    }
}
video.addEventListener('timeupdate', checkLoopEnd);

let loopFrame = null;
function watchLoop() {
    checkLoopEnd();
    loopFrame = (isLooping && !video.paused) ? requestAnimationFrame(watchLoop) : null;
}
function startLoopWatch() { if (isLooping && !loopFrame) loopFrame = requestAnimationFrame(watchLoop); }
video.addEventListener('play', startLoopWatch);
// requestAnimationFrame pauses in background tabs; a short timer keeps loops accurate there
setInterval(() => { if (document.hidden && isLooping && !video.paused) checkLoopEnd(); }, 50);

nextBtn.addEventListener('click', () => {
    const totalSlices = getTotalSlicesCount();
    
    if (loopRange) { currentSliceIndex = loopRange.to; loopRange = null; }
    if (currentSliceIndex < totalSlices - 1 && isLooping) {
        clearTimeout(loopTimeout); 
        loopTimeout = null;
        
        currentSliceIndex++;
        repeatsDone = 0;
        const active = getActiveSlice();
        if (active) {
            video.currentTime = active.start;
            video.play();
            updateUI();
        }
    }
});

prevBtn.addEventListener('click', () => {
    if (loopRange) { currentSliceIndex = loopRange.from; loopRange = null; }
    if (currentSliceIndex > 0 && isLooping) {
        clearTimeout(loopTimeout);
        loopTimeout = null;
        
        currentSliceIndex--;
        repeatsDone = 0;
        const active = getActiveSlice();
        if (active) {
            video.currentTime = active.start;
            video.play();
            updateUI();
        }
    }
});

function updateUI() {
    const currentSlice = getActiveSlice();
    if (!currentSlice) return;
    
    const totalSlices = getTotalSlicesCount();
    
        const range = `(${fmtTime(currentSlice.start)} – ${fmtTime(currentSlice.end)})`;
    if (currentSlice.id === 'range') {
        const first = slices[loopRange.from], last = slices[loopRange.to];
        setStatus(loopRange.kind === 'page' ? 'statusLoopingPage' : 'statusLoopingLink',
                  { page: first.page || '', a: first.part || loopRange.from + 1, b: last.part || loopRange.to + 1, range });
    }
    else if (currentSlice.id === 'Remaining') setStatus('statusLoopingRest', { range });
    else if (currentSlice.page) setStatus('statusLoopingPart', { page: currentSlice.page, part: currentSlice.part, range });
    else if (currentSlice.a1) setStatus('statusLoopingAyah', { n: currentSlice.a1, total: slices[slices.length - 1].a2 || slices.length, range });
    else setStatus('statusLoopingAyah', { n: currentSlice.id, total: slices.length, range });
    
    prevBtn.disabled = currentSliceIndex === 0;
    nextBtn.disabled = currentSliceIndex >= totalSlices - 1;
    markActive();
    startLoopWatch();
    announceRepeats();
    window.dispatchEvent(new CustomEvent('ayah:active', { detail: { start: currentSlice.start, end: currentSlice.end } }));
}

// --- Repeat count ---
const repeatSelect = document.getElementById('repeatCount');
function fillRepeatSelect() {
    if (!repeatSelect) return;
    repeatSelect.textContent = '';
    REPEAT_CHOICES.forEach(n => { const o = document.createElement('option'); o.value = n; o.textContent = n ? String(n) : t('repeatForever'); repeatSelect.append(o); });
    repeatSelect.value = repeatTarget;
}
function setRepeatTarget(n) {
    repeatTarget = REPEAT_CHOICES.includes(n) ? n : 0;
    try { localStorage.setItem('ayah_repeats', String(repeatTarget)); } catch (e) {}
    if (repeatSelect) repeatSelect.value = repeatTarget;
    if (repeatTarget && repeatsDone >= repeatTarget) repeatsDone = repeatTarget - 1;   // finish the current repeat, then move on
    announceRepeats();
}
if (repeatSelect) {
    fillRepeatSelect();
    repeatSelect.addEventListener('change', () => setRepeatTarget(Number(repeatSelect.value)));
    window.addEventListener('ayah:lang', fillRepeatSelect);
}

// --- What the Mushaf view in the player drives ---
window.AL_LOOP = {
    video,
    slices: () => slices,
    active: () => getActiveSlice(),
    index: () => currentSliceIndex,
    range: () => loopRange,
    looping: () => isLooping,
    repeats: () => ({ done: repeatsDone, target: repeatTarget }),
    setRepeats: setRepeatTarget,
    choices: REPEAT_CHOICES,
    delay: () => clampDelay(),
    setDelay(v) { loopDelayInput.value = Math.max(0, Math.min(30, Math.round(v * 2) / 2)); clampDelay(); },
    speed: () => video.playbackRate,
    cycleSpeed: () => speedBtn.click(),
    toggle: () => toggleLoopBtn.click(),
    next: () => nextBtn.click(),
    prev: () => prevBtn.click(),
    canPrev: () => isLooping && !prevBtn.disabled,
    canNext: () => isLooping && !nextBtn.disabled,
    loopIndex: (i) => startLoopAt(i),
    playPause: () => { if (!video.getAttribute('src')) return; video.paused ? video.play() : video.pause(); },
    status: () => statusText.textContent
};

// --- Keyboard Shortcuts ---
document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const tag = event.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (document.querySelector('.modal-overlay.show')) return;
    if (!video.getAttribute('src')) return;

    if (event.code === 'Space') {
        if (tag === 'BUTTON' || tag === 'A') return; // let the focused control handle Space
        event.preventDefault();
        video.paused ? video.play() : video.pause();
    } else if (event.key.toLowerCase() === 'c') {
        markCutBtn.click();
    } else if (event.key.toLowerCase() === 'l') {
        toggleLoopBtn.click();
    } else if (event.key === 'ArrowRight' && isLooping) {
        event.preventDefault(); nextBtn.click();
    } else if (event.key === 'ArrowLeft' && isLooping) {
        event.preventDefault(); prevBtn.click();
    }
});

// --- Support & Shortcuts modals, Escape to close any modal ---
function wireModal(openId, modalId, closeId) {
    const modal = document.getElementById(modalId);
    const openBtn = document.getElementById(openId);
    const closeBtn = document.getElementById(closeId);
    if (!modal) return;
    if (openBtn) openBtn.addEventListener('click', () => {
        if (settingsModal) settingsModal.classList.remove('show');
        modal.classList.add('show');
    });
    if (closeBtn) closeBtn.addEventListener('click', () => modal.classList.remove('show'));
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('show'); });
}
wireModal('supportBtn', 'supportModal', 'closeModalBtn');
wireModal('shortcutsBtn', 'shortcutsModal', 'closeShortcutsBtn');
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.querySelectorAll('.modal-overlay.show').forEach(m => m.classList.remove('show'));
});

// --- Floating Desktop Mini-Player (Document PiP API) ---
const pipBtn = document.getElementById('pipBtn');

if ('documentPictureInPicture' in window) {
    pipBtn.style.display = 'flex'; 
}

pipBtn.addEventListener('click', async () => {
    if (window.documentPictureInPicture.window) return;

    try {
        const pipWindow = await window.documentPictureInPicture.requestWindow({
            width: 320,
            height: 240
        });

        // Same stylesheets as the page (icons included): files by their full address, inline <style> by copying
        [...document.styleSheets].forEach((styleSheet) => {
            if (styleSheet.href) {
                const link = document.createElement('link');
                link.rel = 'stylesheet';
                link.href = styleSheet.href;
                pipWindow.document.head.appendChild(link);
                return;
            }
            try {
                const style = document.createElement('style');
                style.textContent = [...styleSheet.cssRules].map((rule) => rule.cssText).join('');
                pipWindow.document.head.appendChild(style);
            } catch (e) { /* unreadable sheet: skip */ }
        });

        pipWindow.document.body.className = document.body.className;
        const titleText = document.getElementById('displayTitle') ? document.getElementById('displayTitle').innerText : 'Ayah Looper';

        pipWindow.document.body.innerHTML = `
            <div style="height: 100vh; width: 100vw; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; background: var(--bg-color); color: var(--text-main); font-family: var(--font-ui); padding: 20px; margin: 0;">
                <div style="background: var(--surface); width: 100%; padding: 20px; border-radius: 20px; box-shadow: 0 10px 25px rgba(0,0,0,0.05); border: 1px solid var(--border-color); display: flex; flex-direction: column; align-items: center; gap: 15px;">
                    <div style="text-align: center;">
                        <h3 id="pipTitle" style="margin: 0 0 5px 0; font-size: 1.1rem; color: var(--text-main);"></h3>
                        <p id="pipStatus" style="margin: 0; font-size: 0.75rem; color: var(--text-muted); line-height: 1.3;"></p>
                    </div>
                    <div style="display: flex; gap: 15px; align-items: center; margin-top: 5px;">
                        <button id="pipPrev" style="background: var(--secondary); border: none; width: 45px; height: 45px; border-radius: 50%; color: var(--text-main); cursor: pointer; display: flex; align-items: center; justify-content: center; transition: transform 0.2s;">
                            <i class="ph-fill ph-skip-back" style="font-size: 1.2rem;"></i>
                        </button>
                        <button id="pipPlay" style="background: var(--primary); border: none; width: 60px; height: 60px; border-radius: 50%; color: var(--on-primary); cursor: pointer; display: flex; align-items: center; justify-content: center; transition: transform 0.2s;">
                            <i class="ph-fill ${video.paused ? 'ph-play' : 'ph-pause'}" style="font-size: 1.8rem;"></i>
                        </button>
                        <button id="pipNext" style="background: var(--secondary); border: none; width: 45px; height: 45px; border-radius: 50%; color: var(--text-main); cursor: pointer; display: flex; align-items: center; justify-content: center; transition: transform 0.2s;">
                            <i class="ph-fill ph-skip-forward" style="font-size: 1.2rem;"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;

        const pipPlay = pipWindow.document.getElementById('pipPlay');
        const pipPrev = pipWindow.document.getElementById('pipPrev');
        const pipNext = pipWindow.document.getElementById('pipNext');
        const pipStatus = pipWindow.document.getElementById('pipStatus');
        pipWindow.document.getElementById('pipTitle').textContent = titleText;
        pipStatus.textContent = statusText.textContent;

        pipPlay.addEventListener('click', () => {
            if (video.paused) video.play();
            else video.pause();
        });

        pipPrev.addEventListener('click', () => { prevBtn.click(); });
        pipNext.addEventListener('click', () => { nextBtn.click(); });

        [pipPlay, pipPrev, pipNext].forEach(btn => {
            btn.addEventListener('mousedown', () => btn.style.transform = 'scale(0.9)');
            btn.addEventListener('mouseup', () => btn.style.transform = 'scale(1)');
            btn.addEventListener('mouseleave', () => btn.style.transform = 'scale(1)');
        });

        const updatePipPlayState = () => {
            pipPlay.innerHTML = `<i class="ph-fill ${video.paused ? 'ph-play' : 'ph-pause'}" style="font-size: 1.8rem;"></i>`;
        };
        video.addEventListener('play', updatePipPlayState);
        video.addEventListener('pause', updatePipPlayState);

        const observer = new MutationObserver(() => {
            pipStatus.textContent = statusText.textContent;
        });
        observer.observe(statusText, { childList: true, characterData: true, subtree: true });

        pipWindow.addEventListener('pagehide', () => {
            video.removeEventListener('play', updatePipPlayState);
            video.removeEventListener('pause', updatePipPlayState);
            observer.disconnect();
        });
    } catch (err) {
        console.error('Failed to open PiP window:', err);
    }
});

// --- Initialize PWA Service Worker ---
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js')
            // Offline support is a bonus: if a browser refuses it (private windows, some test
            // browsers), the site still works normally, so this is only a quiet warning.
            .catch(err => console.warn('Offline mode unavailable in this browser:', err.message));
    });
}


// ==========================================
// THEME ENGINE
// ==========================================
const themeSwatches = document.querySelectorAll('.theme-swatch');

function applyTheme(themeName) {
    // Set the data-theme attribute on the HTML tag
    document.documentElement.setAttribute('data-theme', themeName);
    localStorage.setItem('ayah_theme', themeName);

    // Update the active ring around the selected swatch
    themeSwatches.forEach(swatch => {
        if (swatch.getAttribute('data-set-theme') === themeName) {
            swatch.classList.add('active');
        } else {
            swatch.classList.remove('active');
        }
    });
}

// Listen for clicks on the colored circles
themeSwatches.forEach(swatch => {
    swatch.addEventListener('click', (e) => {
        const selectedTheme = e.currentTarget.getAttribute('data-set-theme');
        applyTheme(selectedTheme);
    });
});

// Load the saved theme on startup (defaults to coffee)
const savedTheme = localStorage.getItem('ayah_theme') || 'coffee';
applyTheme(savedTheme);

renderSlices();

window.AL_I18N.apply();
refreshSpeedLabel();

// ==========================================
// SAVED SURAHS — cloud sync when signed in
// ==========================================
const SAVED_DOC = '_savedSurahs';
let savedPushTimer = null, savedSyncing = false;

async function syncSavedSurahs() {
    if (!window.currentUser || !window.db || !window.AL_SAVED) return;
    try {
        savedSyncing = true;
        const ref = doc(window.db, "users", window.currentUser.uid, "cuts", SAVED_DOC);
        const snap = await getDoc(ref);
        const local = window.AL_SAVED.raw();
        const merged = snap.exists() ? window.AL_SAVED.merge(local, snap.data()) : local;
        window.AL_SAVED.replace(merged);
        await setDoc(ref, JSON.parse(JSON.stringify({ items: merged.items, removed: merged.removed || {}, updatedAt: Date.now() })));
    } catch (err) {
        console.error("Saved surahs sync failed:", err);
    } finally {
        savedSyncing = false;
    }
}

window.addEventListener('ayah:saved', () => {
    if (savedSyncing || !window.currentUser || !window.db) return;
    clearTimeout(savedPushTimer);
    savedPushTimer = setTimeout(async () => {
        try {
            const d = window.AL_SAVED.raw();
            await setDoc(doc(window.db, "users", window.currentUser.uid, "cuts", SAVED_DOC), JSON.parse(JSON.stringify({ items: d.items, removed: d.removed || {}, updatedAt: Date.now() })));
        } catch (err) { console.error("Saved surahs upload failed:", err); }
    }, 800);
});

// ==========================================
// SPLIT BY THE 15-LINE MUSHAF (library surahs only)
// ==========================================
(function setupSplit() {
    const modal = document.getElementById('splitModal');
    if (!modal || !window.AL_SPLIT) return;
    const $ = (id) => document.getElementById(id);
    // reciter and surah come from the recording itself, so they always agree with what is playing
    const rec = window.AL_SAVED && window.AL_SAVED.findRecording(urlParams.get('audio'));
    const rk = rec ? rec.rk : null, surah = rec ? rec.n : 0;
    const canSplit = !!(rk && window.AL_SPLIT.canSplit(rk) && passedTitle);
    const onMushafRecording = window.AL_SPLIT.isTimed(urlParams.get('audio'));
    if (!canSplit) return;

    const splitBtn = $('splitBtn'), starter = $('splitStarter');
    function paintEntry() {
        splitBtn.hidden = false;
        starter.hidden = slices.length > 0;
    }
    window.addEventListener('ayah:cuts', paintEntry);
    paintEntry();

    const form = modal.querySelector('form');
    const mode = () => (form.querySelector('input[name="splitMode"]:checked') || {}).value || 'pages';
    function paintForm() {
        $('keepWholeRow').hidden = mode() !== 'pages';
        $('splitLede').textContent = t('splitLede', { title: passedTitle });
        const note = $('splitNote');
        const msgs = [];
        if (!onMushafRecording) msgs.push(t('splitSwitchNote', { reciter: t('rec_' + rk) }));
        if (slices.length && onMushafRecording) msgs.push(t('splitReplace', { n: slices.length }));
        note.hidden = !msgs.length;
        note.querySelector('span').textContent = msgs.join(' ');
    }
    form.addEventListener('change', paintForm);

    function open() {
        $('splitError').hidden = true;
        paintForm();
        modal.classList.add('show');
        setTimeout(() => (form.querySelector('input[name="splitMode"]:checked')).focus(), 60);
    }
    const close = () => modal.classList.remove('show');
    splitBtn.addEventListener('click', open);
    starter.addEventListener('click', open);
    $('closeSplitBtn').addEventListener('click', close);
    $('cancelSplitBtn').addEventListener('click', close);
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    window.addEventListener('ayah:lang', () => { if (modal.classList.contains('show')) paintForm(); });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const go = $('doSplitBtn'), err = $('splitError');
        err.hidden = true;
        go.setAttribute('aria-busy', 'true');
        go.querySelector('span').textContent = t('splitLoading');
        go.querySelector('i').className = 'ph-bold ph-circle-notch';
        try {
            const result = await window.AL_SPLIT.split(rk, surah, mode(), $('keepWhole').checked);
            const parts = sanitizeSlices(result.parts) || [];
            if (!parts.length) throw new Error('empty');
            const pages = new Set(parts.map(p => p.page).filter(Boolean)).size;

            if (onMushafRecording) {
                // Already on the matching recording: replace the cuts here
                isLooping = false; clearTimeout(loopTimeout); loopTimeout = null; video.pause(); setLoopButton(false);
                slices = parts; lastCutTime = parts[parts.length - 1].end;
                renderSlices(); await saveCutsToPhone();
                close();
                setStatus(pages ? 'splitDone' : 'splitDoneAyahs', { n: parts.length, p: pages });
            } else {
                // Switch to Quran.com's recording (the timings belong to it). Old cuts stay with the old recording.
                const audio = window.AL_SPLIT.isTimed(result.audioUrl) ? result.audioUrl : window.AL_SPLIT.qdcUrl(rk, surah);
                const key = `ayahLooper_${passedTitle.replace(/\s+/g, '_')}__${rk}${window.AL_SPLIT.isQdc(audio) ? '__qdc' : ''}`;
                localStorage.setItem(key, JSON.stringify(parts));
                if (window.currentUser && window.db) {
                    try {
                        await setDoc(doc(window.db, "users", window.currentUser.uid, "cuts", key),
                            { savedSlices: parts, savedLastTime: parts[parts.length - 1].end });
                    } catch (cloudErr) { console.error("Cloud save failed:", cloudErr); }
                }
                const q = new URLSearchParams(location.search);
                q.set('audio', audio); q.set('split', 'done');
                location.href = 'index.html?' + q.toString();
                return;
            }
        } catch (ex) {
            console.error('Split failed:', ex);
            err.textContent = t(ex && ex.message === 'mismatch' ? 'splitMismatch' : 'splitFail');
            err.hidden = false;
        }
        go.removeAttribute('aria-busy');
        go.querySelector('span').textContent = t('splitGo');
        go.querySelector('i').className = 'ph-bold ph-rows';
    });
})();
