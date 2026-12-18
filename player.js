(() => {
        const t = window.AL_I18N.t;
        if (matchMedia('(hover: none)').matches) document.getElementById('cutsEmpty').setAttribute('data-i18n-html', 'cutsEmptyTouch');
        const player = document.getElementById('quranVideo');
        const $ = (id) => document.getElementById(id);
        const setMode = (m) => { document.body.dataset.mode = m; };

        // ---------- Custom audio bar ----------
        // Once a surah is split, the timeline shows one Mushaf page at a time (or 10 cuts at a time for
        // long lists of single ayahs), so 141 marks never crowd one bar. "Whole surah" zooms back out.
        const fmt = (s) => { if (!isFinite(s)) return '0:00'; const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = Math.floor(s % 60);
            return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (r < 10 ? '0' : '') + r; };
        const seek = $('customSeekBar'), fill = $('seekFill'), seekBox = seek.closest('.seek');
        let lastSlices = [], windows = null, zoomed = true, idx = 0, playIdx = -1, activeRange = null;

        function buildWindows(list) {
            if (!list.length) return null;
            if (list.some(s => s.page)) {
                const w = [];
                list.forEach(s => { const g = w[w.length - 1];
                    if (g && g.page === s.page) g.end = Math.max(g.end, s.end);
                    else w.push({ page: s.page, start: s.start, end: s.end }); });
                return w.length > 1 ? w : null;
            }
            if (list.length <= 24) return null;
            const w = [];
            for (let i = 0; i < list.length; i += 10) {
                const part = list.slice(i, i + 10), f = part[0], l = part[part.length - 1];
                w.push({ start: f.start, end: l.end, a: f.a1 || f.id, b: l.a2 || l.id });
            }
            return w;
        }
        const view = () => (zoomed && windows && windows[idx]) ? windows[idx] : { start: 0, end: player.duration || 0 };
        const windowAt = (time) => windows ? windows.findIndex((w, i) => time >= w.start && (time < w.end || i === windows.length - 1)) : -1;

        function paintNav() {
            const box = $('tlView');
            box.hidden = !windows || !player.duration;
            if (box.hidden) return;
            const w = windows[idx];
            const label = w.page ? t('pageN', { n: w.page }) : t('ayahsRange', { a: w.a, b: w.b });
            $('tlLabel').textContent = zoomed ? label : t('tlWhole');
            $('tlPos').textContent = zoomed ? (idx + 1) + ' / ' + windows.length : '';
            $('tlPrev').disabled = !zoomed || idx === 0;
            $('tlNext').disabled = !zoomed || idx === windows.length - 1;
            const zt = zoomed ? t('tlWhole') : (windows[0].page ? t('tlPageView') : t('tlZoomIn'));
            $('tlZoomText').textContent = zt;
            $('tlZoom').setAttribute('aria-label', zt);
            $('tlZoom').setAttribute('aria-pressed', String(!zoomed));
            $('tlZoom').querySelector('i').className = 'ph ' + (zoomed ? 'ph-arrows-out-line-horizontal' : 'ph-arrows-in-line-horizontal');
        }
        function paintTime() {
            const v = view(), len = v.end - v.start, now = player.currentTime;
            seek.value = Math.min(Math.max(now, v.start), v.end);
            $('currentTimeDisplay').textContent = fmt(now);
            fill.style.width = len > 0 ? Math.min(100, Math.max(0, (now - v.start) / len * 100)) + '%' : 0;
            seekBox.classList.toggle('is-outside', now < v.start - 0.05 || now > v.end + 0.05);
        }
        function paintBand() {
            const band = $('seekBand'), v = view(), len = v.end - v.start, d = activeRange;
            const a = d && Math.max(d.start, v.start), b = d && Math.min(d.end, v.end);
            if (!d || !(len > 0) || !(b > a)) { band.style.display = 'none'; return; }
            band.style.display = 'block';
            band.style.left = ((a - v.start) / len * 100) + '%';
            band.style.width = ((b - a) / len * 100) + '%';
        }
        function drawMarks() {
            const box = $('seekMarks'); box.textContent = '';
            const v = view(), len = v.end - v.start;
            seekBox.classList.toggle('is-zoomed', !!(zoomed && windows));
            if (!player.duration || !(len > 0)) return;
            seek.min = v.start; seek.max = v.end;
            $('durationDisplay').textContent = (zoomed && windows) ? fmt(v.start) + ' – ' + fmt(v.end) : fmt(player.duration);
            lastSlices.forEach(s => {
                if (s.end <= v.start + 0.05 || s.end >= v.end - 0.05) return;   // the edges of the view need no mark
                const i = document.createElement('i');
                i.style.left = ((s.end - v.start) / len * 100) + '%';
                box.appendChild(i);
            });
        }
        function repaint() { paintNav(); drawMarks(); paintBand(); paintTime(); }
        function showWindow(i) { if (!windows) return; idx = Math.max(0, Math.min(windows.length - 1, i)); repaint(); }

        $('customPlayBtn').addEventListener('click', () => player.paused ? player.play() : player.pause());
        player.addEventListener('play',  () => { $('customPlayIcon').className = 'ph-fill ph-pause'; $('customPlayBtn').setAttribute('aria-label', 'Pause'); });
        player.addEventListener('pause', () => { $('customPlayIcon').className = 'ph-fill ph-play';  $('customPlayBtn').setAttribute('aria-label', 'Play'); });
        player.addEventListener('loadedmetadata', () => { playIdx = -1; follow(); repaint(); });
        // The view follows the recitation into the next page; browsing with the arrows stays put
        // until playback itself crosses into another page.
        function follow() {
            const w = windowAt(player.currentTime);
            if (w >= 0 && w !== playIdx) { playIdx = w; if (zoomed && w !== idx) { idx = w; repaint(); return true; } }
            return false;
        }
        player.addEventListener('timeupdate', () => { if (!follow()) paintTime(); });
        player.addEventListener('seeked', () => { if (!follow()) paintTime(); });
        seek.addEventListener('input', () => { player.currentTime = +seek.value; paintTime(); });
        $('tlPrev').addEventListener('click', () => showWindow(idx - 1));
        $('tlNext').addEventListener('click', () => showWindow(idx + 1));
        $('tlZoom').addEventListener('click', () => {
            zoomed = !zoomed;
            if (zoomed) { const w = windowAt(player.currentTime); idx = w >= 0 ? w : idx; }
            repaint();
        });

        // ---------- Ayah marks + active band on the timeline ----------
        window.addEventListener('ayah:slices', (e) => {
            lastSlices = e.detail || [];
            const had = !!windows;
            windows = buildWindows(lastSlices);
            if (windows && !had) zoomed = true;
            playIdx = -1;
            const w = windowAt(player.currentTime);
            idx = windows ? (w >= 0 ? w : Math.min(idx, windows.length - 1)) : 0;
            repaint();
        });
        window.addEventListener('ayah:active', (e) => {
            activeRange = e.detail || null;
            document.body.classList.toggle('looping', !!activeRange);
            if (activeRange && windows && zoomed) {
                const w = windowAt(activeRange.start + 0.01);
                if (w >= 0 && w !== idx) { idx = w; playIdx = w; repaint(); return; }
            }
            paintBand();
        });
        window.addEventListener('ayah:lang', paintNav);

        // ---------- Show a recitation (library or local audio) ----------
        // sub is a function so it re-translates when the language changes
        let subFn = () => '';
        function showAudio(title, sub, arabic) {
            setMode('audio');
            $('customAudioPlayer').style.display = 'block';
            $('audioDisplay').style.display = 'block';
            $('displayTitle').textContent = title;
            subFn = sub || (() => '');
            $('displayReciter').textContent = subFn();
            $('displayArabic').textContent = arabic || '';
            $('emptyPlayerState').classList.add('hidden');
        }

        // From the library: index.html?audio=…&title=…&reciter=…&ar=…
        // Only real recitations from the library may be opened by a link:
        // https://download.quranicaudio.com/quran/<one of our reciters>/<001–114>.mp3
        function isLibraryAudio(url) {
            const m = /^https:\/\/download\.quranicaudio\.com\/quran\/([a-z0-9_-]+)\/(\d{3})\.mp3$/.exec(url || '');
            if (window.AL_SPLIT && window.AL_SPLIT.isQdc(url)) return true;   // Quran.com recording used for Mushaf splitting
            return !!m && window.AL_SAVED.RECITERS.some(r => r.folder === m[1]) && +m[2] >= 1 && +m[2] <= 114;
        }
        const params = new URLSearchParams(location.search);
        const audio = params.get('audio');
        if (audio && isLibraryAudio(audio)) {
            const title = (params.get('title') || 'Surah').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, 40);
            const rk = params.get('rk'), rName = params.get('reciter');
            const reciterName = () => (rk && t('rec_' + rk) !== 'rec_' + rk) ? t('rec_' + rk) : rName;
            showAudio(title, rName || rk ? () => t('recitedBy', { name: reciterName() }) : null, params.get('ar'));
            document.querySelector('.file-upload-wrapper').style.display = 'none';
            $('backToLibraryBtn').style.display = 'inline-flex';
            $('pageTitle').style.display = 'none';
            document.title = title + ' — Ayah Looper';
            player.removeAttribute('controls');
            player.addEventListener('error', () => {
                $('statusText').textContent = t('statusLoadFail', { title });
            });
            player.src = audio;
            $('statusText').textContent = t('statusReady', { title });
        }

        // From the device
        function openFile(file) {
            if (!file) return;
            $('emptyPlayerState').classList.add('hidden');
            if (file.type.startsWith('audio/')) {
                player.removeAttribute('controls');
                showAudio(file.name.replace(/\.[^.]+$/, ''), () => t('fromDevice'), '');
            } else {
                setMode('video');
                player.setAttribute('controls', '');
                $('customAudioPlayer').style.display = 'none';
                $('audioDisplay').style.display = 'none';
            }
        }
        window.addEventListener('ayah:lang', () => { $('displayReciter').textContent = subFn(); });

        // ---------- Save this surah ----------
        const S = window.AL_SAVED;
        let current = null;
        if (audio && isLibraryAudio(audio)) {
            current = { audio, title: params.get('title') || 'Surah', reciter: params.get('reciter') || '', rk: params.get('rk') || '',
                        ar: params.get('ar') || '', number: Number(params.get('n')) || Number((audio.match(/\/(\d{3})\.mp3/) || [])[1]) || null };
            current.id = S.idFor(current);
            $('saveSurahBtn').hidden = false;
            S.touch(current.id);
        }
        function paintSave() {
            if (!current) return;
            const on = S.has(current.id), btn = $('saveSurahBtn');
            btn.setAttribute('aria-pressed', on);
            btn.querySelector('i').className = on ? 'ph-fill ph-bookmark-simple' : 'ph ph-bookmark-simple';
            btn.querySelector('span').textContent = t(on ? 'savedLabel' : 'save');
            btn.title = t(on ? 'unsaveSurah' : 'saveSurah');
        }
        $('saveSurahBtn').addEventListener('click', () => {
            const btn = $('saveSurahBtn');
            if (S.has(current.id)) { S.toggle(Object.assign({}, current)); return; }   // already saved → remove (with Undo)
            S.saveWithName(current, () => { btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); });
        });

        // ---------- Change reciter without leaving the player ----------
        const sw = $('reciterSwitch');
        function paintSwitch() {
            if (!current || !current.rk || !current.number) return;
            sw.textContent = '';
            S.RECITERS.forEach(r => {
                const o = document.createElement('option'); o.value = r.rk; o.textContent = t('rec_' + r.rk);
                if (r.rk === current.rk) o.selected = true;
                sw.append(o);
            });
            sw.setAttribute('aria-label', t('switchReciter'));
            $('reciterSwitchWrap').hidden = false;
            $('reciterNote').hidden = false;
            $('displayReciter').hidden = true;
        }
        function goTo(rk) {
            // stay on the same kind of recording (Quran.com's, if this surah was split by Mushaf page)
            const mushaf = window.AL_SPLIT && window.AL_SPLIT.isQdc(current.audio);
            const q = new URLSearchParams({ audio: mushaf ? window.AL_SPLIT.qdcUrl(rk, current.number) : S.audioFor(rk, current.number), title: current.title, reciter: t('rec_' + rk), rk, ar: current.ar, n: current.number });
            location.href = 'index.html?' + q.toString();
        }
        let pendingRk = null;
        sw.addEventListener('change', () => {
            const rk = sw.value;
            sw.value = current.rk;                      // stay put until the switch is confirmed
            if (rk === current.rk) return;
            const n = window.AL_CUTS ? window.AL_CUTS.count() : 0;
            if (n > 0 && !S.has(current.id)) {
                pendingRk = rk;
                $('keepTitle').textContent = t('keepTitle', { title: current.title, reciter: t('rec_' + current.rk) });
                $('keepText').textContent = t('keepText', { n });
                $('keepModal').classList.add('show');
                setTimeout(() => $('keepSaveBtn').focus(), 60);
            } else {
                goTo(rk);
            }
        });
        const closeKeep = () => { $('keepModal').classList.remove('show'); };
        $('closeKeepBtn').addEventListener('click', closeKeep);
        $('keepModal').addEventListener('click', (e) => { if (e.target === $('keepModal')) closeKeep(); });
        $('keepSkipBtn').addEventListener('click', () => { closeKeep(); goTo(pendingRk); });
        $('keepSaveBtn').addEventListener('click', () => {
            closeKeep();
            S.saveWithName(current, () => setTimeout(() => goTo(pendingRk), 700)); // brief pause so "Saved." is seen
        });
        paintSwitch();
        window.addEventListener('ayah:lang', paintSwitch);

        // ---------- "Continue memorizing" shelf ----------
        function paintShelf() {
            const items = S.list(), grid = $('shelfGrid');
            $('continueShelf').hidden = !items.length;
            grid.textContent = '';
            items.slice(0, 4).forEach(it => grid.append(S.card(it, { compact: true })));
        }
        window.addEventListener('ayah:saved', () => { paintSave(); paintShelf(); });
        window.addEventListener('ayah:lang', () => { paintSave(); paintShelf(); });
        paintSave(); paintShelf();
        $('videoUpload').addEventListener('change', function () { openFile(this.files[0]); });

        // Drag & drop a file anywhere on the page
        let depth = 0;
        addEventListener('dragenter', (e) => { if (e.dataTransfer.types.includes('Files')) { depth++; document.body.classList.add('dragging'); } });
        addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; document.body.classList.remove('dragging'); } });
        addEventListener('dragover', (e) => e.preventDefault());
        addEventListener('drop', (e) => {
            e.preventDefault(); depth = 0; document.body.classList.remove('dragging');
            const f = e.dataTransfer.files[0];
            if (!f || !/^(audio|video)\//.test(f.type)) return;
            const dt = new DataTransfer(); dt.items.add(f);
            $('videoUpload').files = dt.files;
            $('videoUpload').dispatchEvent(new Event('change'));
        });
    })();
