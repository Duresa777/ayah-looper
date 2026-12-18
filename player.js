(() => {
        const t = window.AL_I18N.t;
        if (matchMedia('(hover: none)').matches) document.getElementById('cutsEmpty').setAttribute('data-i18n-html', 'cutsEmptyTouch');
        const player = document.getElementById('quranVideo');
        const $ = (id) => document.getElementById(id);
        const setMode = (m) => { document.body.dataset.mode = m; };

        // ---------- Custom audio bar ----------
        const fmt = (s) => { if (!isFinite(s)) return '0:00'; const m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + (r < 10 ? '0' : '') + r; };
        const seek = $('customSeekBar'), fill = $('seekFill');
        $('customPlayBtn').addEventListener('click', () => player.paused ? player.play() : player.pause());
        player.addEventListener('play',  () => { $('customPlayIcon').className = 'ph-fill ph-pause'; $('customPlayBtn').setAttribute('aria-label', 'Pause'); });
        player.addEventListener('pause', () => { $('customPlayIcon').className = 'ph-fill ph-play';  $('customPlayBtn').setAttribute('aria-label', 'Play'); });
        player.addEventListener('loadedmetadata', () => { seek.max = player.duration; $('durationDisplay').textContent = fmt(player.duration); drawMarks(); });
        player.addEventListener('timeupdate', () => {
            seek.value = player.currentTime;
            $('currentTimeDisplay').textContent = fmt(player.currentTime);
            fill.style.width = player.duration ? (player.currentTime / player.duration * 100) + '%' : 0;
        });
        seek.addEventListener('input', () => { player.currentTime = seek.value; });

        // ---------- Ayah marks + active band on the timeline ----------
        let lastSlices = [];
        function drawMarks() {
            const box = $('seekMarks'); box.textContent = '';
            if (!player.duration) return;
            lastSlices.forEach(s => {
                const i = document.createElement('i');
                i.style.left = (s.end / player.duration * 100) + '%';
                box.appendChild(i);
            });
        }
        window.addEventListener('ayah:slices', (e) => { lastSlices = e.detail || []; drawMarks(); });
        window.addEventListener('ayah:active', (e) => {
            const band = $('seekBand'), d = e.detail;
            document.body.classList.toggle('looping', !!d);
            if (!d || !player.duration) { band.style.display = 'none'; return; }
            band.style.display = 'block';
            band.style.left = (d.start / player.duration * 100) + '%';
            band.style.width = ((d.end - d.start) / player.duration * 100) + '%';
        });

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
