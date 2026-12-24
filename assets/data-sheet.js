/*
 * data-sheet.js — Mengambil data terbaru dari spreadsheet (Google Apps Script) untuk
 * versi HTML statis (GitHub Pages): Beranda, Skema, TUK, Asesor, dan Jadwal.
 *
 * Cara kerja:
 *  1. Halaman tampil dengan tulisan "Memuat data…".
 *  2. Script meminta ?action=public ke Web App lalu mengisi halaman dengan data spreadsheet.
 *  3. Data HANYA diambil dari spreadsheet (tidak ada salinan data di GitHub). Selama tab browser
 *     terbuka, data publik disimpan sementara (sessionStorage) supaya pindah halaman tidak memuat
 *     ulang; hilang saat tab ditutup. Tidak ada NIP atau data privat di dalamnya.
 *     Bila Web App tidak bisa dihubungi, halaman menampilkan "Data belum dapat dimuat"
 *     dengan tombol Coba lagi.
 *
 * Data publik ini tidak berisi NIP, NIK, alamat pribadi, nomor HP, atau tanggal lahir.
 */
(function () {
    'use strict';

    // ====== UBAH BAGIAN INI ======
    var API_URL = 'https://script.google.com/macros/s/AKfycbxbJpLMkeYwcQvZLwnghxKu52s6kgDRZgeiPLlhCzBD-6TMF4MF4-upSIEixCMnO-nIRA/exec';   // sama dengan API_URL di admin.html
    // =============================

    var TIMEOUT_MS = 15000;
    var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    var BLN3 = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
    var PULAU = ['Sumatera', 'Jawa', 'Bali', 'Nusa Tenggara', 'Kalimantan', 'Sulawesi', 'Maluku', 'Papua'];

    window.LSPBM_API_URL = API_URL;   // dipakai juga oleh cek-sertifikat.js

    var adaBeranda = document.querySelector('.stats-panel');
    var adaJadwal = document.getElementById('jadwalTableBody');
    var adaAsesor = document.getElementById('asesorGridWrapper');
    var adaSkema = document.getElementById('skemaGridWrapper');
    var adaTuk = document.getElementById('tukGridWrapper');
    if (!adaBeranda && !adaJadwal && !adaAsesor && !adaSkema && !adaTuk) { return; }

    // ---------- util ----------
    function el(tag, cls, teks) {
        var e = document.createElement(tag);
        if (cls) { e.className = cls; }
        if (teks !== undefined && teks !== null) { e.textContent = teks; }
        return e;
    }
    function ikon(cls) { var i = document.createElement('i'); i.className = cls; i.setAttribute('aria-hidden', 'true'); return i; }
    function angka(n) { return Number(n || 0).toLocaleString('id-ID'); }
    var KAPITAL = { IT: 1, ICT: 1, AI: 1, KKNI: 1, SKKNI: 1, BNSP: 1, TUK: 1, LSP: 1, II: 1, III: 1, IV: 1, V: 1, VI: 1, VII: 1, VIII: 1, IX: 1, X: 1 };
    function judul(s) {   // "JAKARTA MANDIRI UNIVERSITY" -> "Jakarta Mandiri University", "IT BUSINESS" -> "IT Business"
        return String(s || '').trim().split(/(\s+|[\-\/(])/).map(function (w) {
            var u = w.toUpperCase();
            if (KAPITAL[u]) { return u; }
            return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
        }).join('');
    }
    function tgl(iso) {
        var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
        return m ? { y: +m[1], m: +m[2], d: +m[3], n: +m[1] * 10000 + +m[2] * 100 + +m[3] } : null;
    }
    function hariIni() {   // tanggal hari ini di WIB, format yyyymmdd
        var p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
        return +p.replace(/-/g, '');
    }
    function rentang(a, b) {   // "16-19 November 2026", "15 Desember 2026", "28 Oktober - 2 November 2026"
        if (!a) { return '-'; }
        if (!b || b.n <= a.n) { return a.d + ' ' + BULAN[a.m - 1] + ' ' + a.y; }
        if (a.y !== b.y) { return a.d + ' ' + BULAN[a.m - 1] + ' ' + a.y + ' - ' + b.d + ' ' + BULAN[b.m - 1] + ' ' + b.y; }
        if (a.m !== b.m) { return a.d + ' ' + BULAN[a.m - 1] + ' - ' + b.d + ' ' + BULAN[b.m - 1] + ' ' + b.y; }
        return a.d + '-' + b.d + ' ' + BULAN[b.m - 1] + ' ' + b.y;
    }
    function lokasi(j) { return j.TUK ? 'TUK ' + judul(j.TUK) : '-'; }
    function metode(v) {
        var m = { OFFLINE: 'Offline', ONLINE: 'Online' };
        return m[String(v || '').toUpperCase()] || '';
    }
    function noUrut(x) { var n = Number(x && x.NO); return isNaN(n) || !n ? 1e9 : n; }
    function telepon(wa) {   // "6281398384500" -> "0813-9838-4500"
        var d = String(wa || '').replace(/\D/g, '');
        if (!d) { return ''; }
        if (d.indexOf('62') === 0) { d = '0' + d.slice(2); }
        return d.replace(/^(\d{4})(\d{4})(\d+)$/, '$1-$2-$3');
    }

    // ---------- gaya tambahan (disuntik sekali) ----------
    function pasangGaya() {
        if (document.getElementById('lspbm-gaya')) { return; }
        var css = [
            '.ls-sort{display:flex;align-items:center;gap:8px;min-height:42px;padding:0 6px 0 14px;border:1.5px solid #CBD6E3;border-radius:999px;background:#fff;color:#33445C;font-size:.85rem;font-weight:600;margin:0}',
            '.ls-sort select{border:0;background:transparent;font-weight:600;color:#33445C;font-size:.85rem;padding:6px 4px;outline:none;cursor:pointer}',
            '.ls-sort:focus-within{border-color:var(--mandiri-blue,#003D79)}',
            '@media (max-width:767px){.filter-panel{padding:14px!important;gap:10px!important}.filter-chips{width:100%;flex-wrap:nowrap!important;overflow-x:auto;padding-bottom:4px;-webkit-overflow-scrolling:touch}.filter-chip{flex:0 0 auto;min-height:38px!important;padding:0 13px!important}.ls-sort{width:100%;justify-content:space-between}.ls-sort select{flex:1;text-align:right}}',
            /* jadwal */
            '#jadwalTableBody .ls-metode{display:inline-block;margin-top:6px;font-size:.72rem;font-weight:700;letter-spacing:.3px;padding:3px 10px;border-radius:999px;background:#E8F0FA;color:#003D79}',
            '#jadwalTableBody .ls-metode.online{background:#E6F6EE;color:#146C43}',
            '.cap-sel{width:auto;font-size:.85rem;padding:.25rem 2rem .25rem .6rem;border-radius:8px}',
            '.cap-chart{margin-top:22px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}',
            '@media (max-width:991px){.cap-chart{grid-template-columns:1fr}}',
            '.cap-card{border:1px solid #E3E9F1;border-radius:14px;padding:14px 16px;background:#fff;display:flex;flex-direction:column;min-width:0}',
            '.cap-card .cap-sub{font-size:.78rem;color:#6B7A90;margin:-4px 0 10px}',
            '.cap-cols.bulan{gap:4px;padding:0}.cap-ys.bulan{gap:4px;padding:6px 0 0}',
            '.cap-cols.bulan .cap-n{font-size:.68rem}.cap-ys.bulan span{font-size:.66rem}',
            '.cap-cols.bulan .cap-col{cursor:default}',
            '.cap-hb{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;align-items:center;margin-bottom:9px}',
            '.cap-hb .nm{font-size:.8rem;font-weight:600;color:#33445C;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
            '.cap-hb .nl{font-size:.8rem;font-weight:700;color:#0F2340}',
            '.cap-hb .tr{grid-column:1 / -1;height:9px;background:#EEF2F7;border-radius:5px;overflow:hidden}',
            '.cap-hb .fl{height:100%;background:var(--mandiri-blue,#003D79);border-radius:5px}',
            '.cap-hb.lain .fl{background:#A9C1DE}.cap-hb.lain .nm{font-weight:500;color:#6B7A90}',
            '.cap-cols{display:flex;align-items:flex-end;gap:14px;height:160px;border-bottom:1px solid #DCE3EC;padding:0 4px}',
            '.cap-col{flex:1 1 0;max-width:96px;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;background:none;border:0;padding:0;cursor:pointer}',
            '.cap-col .cap-n{font-weight:700;font-size:.85rem;color:#0F2340;margin-bottom:4px}',
            '.cap-col .cap-bar{width:100%;max-width:58px;min-height:3px;border-radius:6px 6px 0 0;background:#A9C1DE;transition:background .2s}',
            '.cap-col.on .cap-bar,.cap-col:hover .cap-bar{background:var(--mandiri-blue,#003D79)}',
            '.cap-ys{display:flex;gap:14px;padding:6px 4px 0}',
            '.cap-ys span{flex:1 1 0;max-width:96px;text-align:center;font-size:.8rem;color:#6B7A90}',
            '.cap-ys span.on{color:var(--mandiri-blue,#003D79);font-weight:700}',
            '@media (max-width:767px){.ls-jadwal-table thead{display:none}.ls-jadwal-table,.ls-jadwal-table tbody{display:block;width:100%}',
            '.ls-jadwal-table tr.search-jadwal-row{display:block;padding:14px 16px;border-bottom:1px solid #E3E9F1}',
            '.ls-jadwal-table tr.search-jadwal-row td{display:block;border:0!important;padding:3px 0!important;width:auto!important}',
            '.ls-jadwal-table tr#noJadwalResultRow,.ls-jadwal-table tr#noJadwalResultRow td{display:block}',
            '.ls-jadwal-table tr.d-none{display:none!important}}',
            /* skema: modal unit */
            '@media (max-width:575px){#lsModalUnit .modal-body{padding:14px!important}#lsModalUnit table{font-size:.8rem!important}}'
        ];
        // Halaman jadwal belum punya gaya filter-panel: salin dari halaman skema/TUK/asesor.
        if (!document.querySelector('.filter-panel')) {
            css.push(
                '.filter-panel{background:#fff;border-radius:18px;box-shadow:0 16px 40px rgba(6,42,82,.10);padding:18px;margin-top:-40px;position:relative;z-index:2;display:flex;flex-wrap:wrap;gap:14px;align-items:center}',
                '.filter-search{flex:1 1 300px;display:flex;align-items:center;gap:10px;min-height:50px;padding:0 16px;border:1.5px solid #CBD6E3;border-radius:12px;color:#4F5F76;margin:0}',
                '.filter-search:focus-within{border-color:var(--mandiri-blue,#003D79)}',
                '.filter-search input{flex:1;border:0;outline:none;font-size:.92rem;background:transparent;min-width:0}',
                '.filter-chips{display:flex;flex-wrap:wrap;gap:8px}',
                '.filter-chip{min-height:42px;padding:0 16px;border-radius:999px;border:1.5px solid #CBD6E3;background:#fff;color:#33445C;font-size:.85rem;font-weight:600;cursor:pointer;transition:all .2s ease}',
                '.filter-chip:hover{border-color:var(--mandiri-blue,#003D79);color:var(--mandiri-blue,#003D79)}',
                '.filter-chip.active{background:var(--mandiri-blue,#003D79);border-color:var(--mandiri-blue,#003D79);color:#fff}',
                '.filter-chip .chip-count{opacity:.7;font-weight:500;margin-left:4px}',
                '.filter-summary{font-size:.88rem;color:#4F5F76;margin-top:22px}'
            );
        }
        var st = document.createElement('style');
        st.id = 'lspbm-gaya';
        st.textContent = css.join('\n');
        document.head.appendChild(st);
    }

    // ---------- pengendali daftar kartu (cari + chip + urutan) ----------
    // o: { grid, item, chips, search, count, empty, fn, judul }
    function Daftar(o) {
        var st = { chip: 'Semua', urut: 'no' };
        var grid = document.getElementById(o.grid);
        var cari = document.getElementById(o.search);
        var wadahChip = document.getElementById(o.chips);
        if (!grid || !cari || !wadahChip) { return null; }
        var panel = wadahChip.parentElement;

        function items() { return Array.prototype.slice.call(grid.querySelectorAll(o.item)); }
        function kosongEl() { return o.empty ? document.getElementById(o.empty) : null; }

        function terapkan() {
            var q = (cari.value || '').toLowerCase().trim(), n = 0;
            items().forEach(function (it) {
                var okChip = st.chip === 'Semua' || it.dataset.filter === st.chip;
                var okText = q === '' || it.textContent.toLowerCase().indexOf(q) >= 0;
                it.classList.toggle('d-none', !(okChip && okText));
                if (okChip && okText) { n++; }
            });
            var c = document.getElementById(o.count); if (c) { c.textContent = n; }
            var k = kosongEl(); if (k) { k.classList.toggle('d-none', n !== 0); }
        }
        function urutkan() {
            var arr = items();
            arr.sort(function (a, b) {
                if (st.urut === 'az') {
                    var c = (a.dataset.nama || '').localeCompare(b.dataset.nama || '', 'id');
                    if (c) { return c; }
                }
                return (+a.dataset.urut || 0) - (+b.dataset.urut || 0);
            });
            var k = kosongEl(), jangkar = k && k.parentElement === grid ? k : null;
            arr.forEach(function (it) { grid.insertBefore(it, jangkar); });
        }
        function tandai() {
            items().forEach(function (it, i) {
                if (it.dataset.urut === undefined) { it.dataset.urut = i; }
                if (it.dataset.nama === undefined) {
                    var t = it.querySelector(o.judul);
                    it.dataset.nama = (t ? t.textContent : '').trim().toLowerCase();
                }
            });
        }
        // list: [{ v: nilai, l: label }], jumlah dihitung dari data-filter kartu
        function chips(list) {
            var hitung = { Semua: 0 };
            items().forEach(function (it) { hitung.Semua++; hitung[it.dataset.filter] = (hitung[it.dataset.filter] || 0) + 1; });
            if (st.chip !== 'Semua' && !hitung[st.chip]) { st.chip = 'Semua'; }
            wadahChip.replaceChildren();
            [{ v: 'Semua', l: 'Semua' }].concat(list).forEach(function (x) {
                var b = el('button', 'filter-chip' + (x.v === st.chip ? ' active' : ''), x.l);
                b.type = 'button';
                b.dataset.value = x.v;
                b.setAttribute('aria-pressed', x.v === st.chip ? 'true' : 'false');
                b.appendChild(el('span', 'chip-count', angka(hitung[x.v] || 0)));
                b.addEventListener('click', function () {
                    st.chip = x.v;
                    wadahChip.querySelectorAll('.filter-chip').forEach(function (z) {
                        var on = z === b; z.classList.toggle('active', on); z.setAttribute('aria-pressed', on ? 'true' : 'false');
                    });
                    terapkan();
                });
                wadahChip.appendChild(b);
            });
        }
        // Chip bawaan halaman dipasang ulang supaya dikendalikan dari sini.
        function chipsBawaan() {
            var list = [];
            wadahChip.querySelectorAll('.filter-chip').forEach(function (b) {
                var v = b.dataset.value;
                if (v && v !== 'Semua') {
                    var lab = b.cloneNode(true), cc = lab.querySelector('.chip-count');
                    if (cc) { cc.remove(); }
                    list.push({ v: v, l: lab.textContent.trim() });
                }
            });
            chips(list);
        }
        // Pilihan urutan: sesuai daftar / A-Z
        if (panel && !panel.querySelector('.ls-sort')) {
            var lab = el('label', 'ls-sort');
            lab.appendChild(ikon('fas fa-sort-amount-down-alt'));
            var sel = el('select');
            sel.setAttribute('aria-label', 'Urutkan');
            [['no', 'Urutan daftar'], ['az', 'Nama A–Z']].forEach(function (x) {
                var op = el('option', '', x[1]); op.value = x[0]; sel.appendChild(op);
            });
            sel.addEventListener('change', function () { st.urut = sel.value; urutkan(); terapkan(); });
            lab.appendChild(sel);
            panel.appendChild(lab);
        }
        cari.oninput = terapkan;
        window[o.fn] = terapkan;   // fungsi lama halaman diarahkan ke sini

        tandai(); chipsBawaan(); urutkan(); terapkan();
        return {
            grid: grid,
            segarkan: function (chipList) { tandai(); chips(chipList); urutkan(); terapkan(); }
        };
    }

    // Jadwal
    function infoJadwal(list) {
        var now = hariIni();
        return list.map(function (j) {
            var a = tgl(j['TGL MULAI']), b = tgl(j['TGL SELESAI']) || a;
            var akhir = b && a && b.n > a.n ? b : a;
            var st = !a ? '' : akhir.n < now ? 'selesai' : a.n > now ? 'akan_datang' : 'berlangsung';
            return { j: j, a: a, b: akhir, st: st, lalu: st === 'selesai' || st === '' };
        }).filter(function (x) { return x.a; });
    }
    // Agenda Beranda: yang akan datang / berlangsung di atas (terdekat dulu), lalu yang selesai (terbaru dulu).
    function urutAgenda(list) {
        return infoJadwal(list).sort(function (x, y) {
            if (x.lalu !== y.lalu) { return x.lalu ? 1 : -1; }
            var c = x.lalu ? y.a.n - x.a.n : x.a.n - y.a.n;
            return c !== 0 ? c : (Number(y.j.NO) || 0) - (Number(x.j.NO) || 0);
        });
    }

    // ---------- Beranda ----------
    function renderBeranda(d) {
        var tiles = document.querySelectorAll('.stats-panel .stat-tile');
        var pt = d.capaian && d.capaian.per_tahun || [];
        var tot = pt.reduce(function (s, x) { s.p += +x.peserta || 0; s.k += +x.kompeten || 0; s.t += +x.sertifikat_terbit || 0; return s; }, { p: 0, k: 0, t: 0 });
        var skAktif = (d.skema || []).filter(function (s) { return String(s['STATUS SKEMA']).toUpperCase() === 'AKTIF'; });
        var jenis = {};
        skAktif.forEach(function (s) { var j = String(s.JENIS || '').toUpperCase(); jenis[j] = (jenis[j] || 0) + 1; });
        var asesorAktif = (d.asesor || []).filter(function (a) { return String(a['STATUS ASESOR']).toUpperCase() === 'ACTIVE'; }).length;
        var isi = [
            [tot.p, angka(tot.k) + ' asesi kompeten · ' + angka(tot.t) + ' sertifikat terbit'],
            [skAktif.length, ['KKNI', 'OKUPASI', 'KLASTER'].filter(function (j) { return jenis[j]; })
                .map(function (j) { return jenis[j] + ' ' + (j === 'KKNI' ? 'KKNI' : judul(j)); }).join(' · ')],
            [(d.tuk || []).length, (function () {
                var p = {}; (d.tuk || []).forEach(function (t) { if (t.PULAU) { p[t.PULAU] = 1; } });
                var n = Object.keys(p).length; return n ? 'Tersebar di ' + n + ' pulau' : 'Jaringan Mandiri University';
            })()],
            [asesorAktif, 'Sertifikat aktif, dari ' + angka((d.asesor || []).length) + ' asesor terdaftar']
        ];
        for (var i = 0; i < tiles.length && i < isi.length; i++) {
            var n = tiles[i].querySelector('.stat-nilai'), sub = tiles[i].querySelector('.stat-sub');
            if (n) { n.textContent = angka(isi[i][0]); }
            if (sub && isi[i][1]) { sub.textContent = isi[i][1]; }
        }
        renderCapaian(d);
        renderAgenda(d);
    }

    function bar(pct, kurang) {
        var track = el('div', 'bar-track'), fill = el('div', 'bar-fill');
        fill.style.width = Math.max(0, Math.min(100, Math.round(pct))) + '%';
        if (kurang) { fill.style.background = '#6F93BF'; }
        track.appendChild(fill);
        return track;
    }

    // Capaian di Beranda: total peserta & batch terhadap target untuk tahun yang dipilih,
    // plus grafik peserta per tahun. Rincian target per skema hanya ada di halaman admin.
    var capTahun = null, capData = null;
    function renderCapaian(d) {
        var blok = document.getElementById('rincianTarget');
        if (!blok || !d.capaian) { return; }
        capData = d;
        var wadah = blok.parentElement;
        var real = {}, tg = {};
        (d.capaian.per_tahun || []).forEach(function (x) { if (+x.tahun) { real[+x.tahun] = x; } });
        (d.target || []).forEach(function (t) {
            var y = +t.TAHUN; if (!y) { return; }
            var a = tg[y] = tg[y] || { p: 0, b: 0 };
            a.p += +t['TARGET PESERTA'] || 0; a.b += +t['TARGET BATCH'] || 0;
        });
        var tahunList = Object.keys(real).concat(Object.keys(tg)).map(Number)
            .filter(function (v, i, a) { return v && a.indexOf(v) === i; }).sort(function (a, b) { return b - a; });
        if (!tahunList.length) { return; }
        if (!capTahun || tahunList.indexOf(capTahun) < 0) {
            // bawaan: tahun terakhir yang sudah ada pesertanya (target tahun depan yang baru diisi tidak langsung tampil 0)
            capTahun = tahunList.filter(function (y) { return real[y] && +real[y].peserta > 0; })[0] || tahunList[0];
        }
        var r = real[capTahun] || { peserta: 0, batch: 0 }, t = tg[capTahun] || { p: 0, b: 0 };

        // judul + pilihan tahun
        var kepala = wadah.querySelector(':scope > .d-flex');
        if (kepala) {
            var sel = el('select', 'form-select form-select-sm cap-sel'); sel.setAttribute('aria-label', 'Pilih tahun capaian');
            tahunList.forEach(function (y) { var o = el('option', '', String(y)); o.value = y; if (y === capTahun) { o.selected = true; } sel.appendChild(o); });
            sel.addEventListener('change', function () { capTahun = +sel.value; renderCapaian(capData); });
            kepala.replaceChildren(el('div', 'fw-bold', 'Capaian Sertifikasi ' + capTahun), sel);
        }

        var utama = wadah.querySelector(':scope > .row');
        if (utama) {
            utama.replaceChildren();
            [[+r.peserta || 0, 'peserta', t.p, 'peserta'], [+r.batch || 0, 'batch uji', t.b, 'batch']].forEach(function (x) {
                var col = el('div', 'col-12 col-md-6');
                var top = el('div', 'small mb-1'); top.style.color = '#33445C';
                var st = el('strong', '', angka(x[0])); st.style.fontSize = '1.35rem'; st.style.color = 'var(--ink)';
                top.appendChild(st); top.appendChild(document.createTextNode(' ' + x[1]));
                col.appendChild(top);
                var pct = x[2] ? x[0] / x[2] * 100 : 0;
                col.appendChild(bar(x[2] ? pct : 0, false));
                var ket = el('div', 'small mt-1', x[2] ? 'Target ' + capTahun + ': ' + angka(x[2]) + ' ' + x[3] + ' (' + Math.round(pct) + '%)' : 'Target ' + capTahun + ' belum diisi');
                ket.style.color = 'var(--muted)';
                col.appendChild(ket);
                utama.appendChild(col);
            });
        }

        // tiga grafik sejajar: peserta per tahun (semua tahun), per skema & per bulan (tahun terpilih)
        blok.className = 'cap-chart';
        blok.removeAttribute('aria-expanded');
        var kartuGrafik = function (judulTeks, sub) {
            var c = el('div', 'cap-card');
            var j = el('div', 'fw-bold small mb-2', judulTeks); j.style.color = '#33445C';
            c.appendChild(j);
            if (sub) { c.appendChild(el('div', 'cap-sub', sub)); }
            return c;
        };
        // 1. per tahun
        var urut = Object.keys(real).map(Number).sort(function (a, b) { return a - b; });
        var maks = urut.reduce(function (m, y) { return Math.max(m, +real[y].peserta || 0); }, 0) || 1;
        var cols = el('div', 'cap-cols'), ys = el('div', 'cap-ys');
        var tot = { p: 0, k: 0 };
        urut.forEach(function (y) {
            var x = real[y], on = y === capTahun;
            tot.p += +x.peserta || 0; tot.k += +x.kompeten || 0;
            var c = el('button', 'cap-col' + (on ? ' on' : '')); c.type = 'button';
            c.setAttribute('aria-label', 'Tahun ' + y + ': ' + angka(x.peserta) + ' peserta'); c.setAttribute('aria-pressed', on ? 'true' : 'false');
            c.appendChild(el('span', 'cap-n', angka(x.peserta)));
            var b = el('span', 'cap-bar'); b.style.height = Math.max(2, Math.round((+x.peserta || 0) / maks * 115)) + 'px';
            c.appendChild(b);
            c.addEventListener('click', function () { capTahun = y; renderCapaian(capData); });
            cols.appendChild(c);
            ys.appendChild(el('span', on ? 'on' : '', String(y)));
        });
        var k1 = kartuGrafik('Peserta per tahun', 'Total ' + angka(tot.p) + ' peserta, ' + angka(tot.k) + ' kompeten');
        k1.appendChild(cols); k1.appendChild(ys);

        // 2. per skema: 5 teratas + skema lainnya
        var sk = (d.capaian.per_skema || []).filter(function (x) { return +x.tahun === capTahun && +x.peserta > 0; })
            .sort(function (a, b) { return b.peserta - a.peserta || String(a.skema).localeCompare(String(b.skema)); });
        var k2 = kartuGrafik('Peserta per skema', sk.length ? sk.length + ' skema diikuti di ' + capTahun : 'Belum ada peserta di ' + capTahun);
        var atas = sk.slice(0, 5), sisa = sk.slice(5);
        var baris = atas.map(function (x) { return { nm: judul(x.skema || '-'), n: +x.peserta }; });
        if (sisa.length) { baris.push({ nm: sisa.length + ' skema lainnya', n: sisa.reduce(function (s2, x) { return s2 + (+x.peserta || 0); }, 0), lain: true }); }
        var mk = baris.reduce(function (m, x) { return Math.max(m, x.n); }, 0) || 1;
        baris.forEach(function (x) {
            var r2 = el('div', 'cap-hb' + (x.lain ? ' lain' : ''));
            var nm = el('span', 'nm', x.nm); nm.title = x.nm;
            r2.appendChild(nm); r2.appendChild(el('span', 'nl', angka(x.n)));
            var tr = el('div', 'tr'), fl = el('div', 'fl'); fl.style.width = Math.max(2, Math.round(x.n / mk * 100)) + '%';
            tr.appendChild(fl); r2.appendChild(tr);
            k2.appendChild(r2);
        });

        // 3. per bulan
        var bl = {}; (d.capaian.per_bulan || []).forEach(function (x) { if (+x.tahun === capTahun) { bl[+x.bulan] = +x.peserta || 0; } });
        var mb = 0; for (var m = 1; m <= 12; m++) { mb = Math.max(mb, bl[m] || 0); }
        var puncak = Object.keys(bl).map(Number).sort(function (a, b) { return bl[b] - bl[a]; }).slice(0, 2).filter(function (m2) { return bl[m2] > 0; });
        var NB = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        var k3 = kartuGrafik('Peserta per bulan', puncak.length ? 'Paling ramai: ' + puncak.map(function (m2) { return BULAN[m2 - 1] + ' (' + angka(bl[m2]) + ')'; }).join(', ') : 'Belum ada peserta di ' + capTahun);
        var cb = el('div', 'cap-cols bulan'), yb = el('div', 'cap-ys bulan');
        for (var mm = 1; mm <= 12; mm++) {
            var v = bl[mm] || 0, c3 = el('div', 'cap-col' + (v ? ' on' : ''));
            c3.setAttribute('aria-label', BULAN[mm - 1] + ': ' + angka(v) + ' peserta'); c3.setAttribute('role', 'img');
            c3.appendChild(el('span', 'cap-n', v ? angka(v) : ''));
            var b3 = el('span', 'cap-bar'); b3.style.height = (v ? Math.max(3, Math.round(v / (mb || 1) * 115)) : 2) + 'px';
            c3.appendChild(b3); cb.appendChild(c3);
            yb.appendChild(el('span', '', NB[mm - 1]));
        }
        k3.appendChild(cb); k3.appendChild(yb);
        blok.replaceChildren(k1, k2, k3);
    }

    function renderAgenda(d) {
        var wadah = document.querySelector('.agenda-list');
        if (!wadah) { var lama = document.querySelector('.agenda-item'); wadah = lama && lama.parentElement; }
        if (!wadah) { return; }
        var daftar = urutAgenda(d.jadwal || []).slice(0, 3);
        if (!daftar.length) { return; }
        wadah.replaceChildren();
        daftar.forEach(function (x) {
            var it = el('div', 'agenda-item');
            var kotak = el('div', 'agenda-tgl');
            kotak.appendChild(el('span', 'd', String(x.a.d)));
            kotak.appendChild(el('span', 'm', BLN3[x.a.m - 1]));
            it.appendChild(kotak);
            var isi = el('div', 'min-w-0');
            isi.appendChild(el('div', 'agenda-judul', x.j.EVENT));
            isi.appendChild(el('div', 'agenda-meta', rentang(x.a, x.b) + ' · ' + lokasi(x.j)));
            it.appendChild(isi);
            wadah.appendChild(it);
        });
    }

    // ---------- Skema ----------
    var ctlSkema = null;
    function bukaUnit(s, units) {
        var m = document.getElementById('lsModalUnit');
        if (!m) {
            m = el('div', 'modal fade'); m.id = 'lsModalUnit'; m.tabIndex = -1; m.setAttribute('aria-hidden', 'true');
            var dlg = el('div', 'modal-dialog modal-dialog-centered modal-dialog-scrollable modal-lg');
            var ct = el('div', 'modal-content'); ct.style.cssText = 'border-radius:14px;overflow:hidden;border:none;';
            var hd = el('div', 'modal-header text-white p-3'); hd.style.backgroundColor = 'var(--mandiri-blue)';
            var h5 = el('h5', 'modal-title fw-bold'); h5.style.fontSize = '1.05rem';
            var x = el('button', 'btn-close btn-close-white'); x.type = 'button'; x.setAttribute('data-bs-dismiss', 'modal'); x.setAttribute('aria-label', 'Tutup');
            hd.appendChild(h5); hd.appendChild(x);
            var bd = el('div', 'modal-body p-4');
            ct.appendChild(hd); ct.appendChild(bd); dlg.appendChild(ct); m.appendChild(dlg);
            document.body.appendChild(m);
        }
        var judulEl = m.querySelector('.modal-title'), body = m.querySelector('.modal-body');
        judulEl.replaceChildren(ikon('fas fa-database me-2 text-warning'), document.createTextNode('Skema: ' + judul(s['NAMA SKEMA'] || s.NAMA)));
        body.replaceChildren();
        var bdg = el('div', 'mb-3 d-flex flex-wrap gap-2');
        var b1 = el('span', 'badge bg-primary text-white px-3 py-2 text-uppercase', 'Jenis: ' + (s.JENIS || '-')); b1.style.letterSpacing = '0.5px';
        var b2 = el('span', 'badge bg-light text-dark border px-3 py-2 text-uppercase text-wrap text-start', 'Kode: ' + s['KODE SKEMA LSP']); b2.style.letterSpacing = '0.5px';
        bdg.appendChild(b1); bdg.appendChild(b2);
        body.appendChild(bdg);
        if (s['STANDAR KOMPETENSI']) { body.appendChild(el('p', 'small text-secondary mb-3', 'Standar kompetensi: ' + s['STANDAR KOMPETENSI'])); }
        if (!units.length) {
            body.appendChild(el('p', 'text-muted small mb-0', 'Daftar unit kompetensi belum diisi.'));
        } else {
            var wrap = el('div', 'table-responsive');
            var t = el('table', 'table table-bordered table-hover align-middle mb-0'); t.style.fontSize = '0.88rem';
            var th = el('thead', 'table-light fw-bold text-secondary'), tr = el('tr', 'text-center');
            [['No', '8%'], ['Kode Unit', '32%'], ['Judul Unit Kompetensi', '60%']].forEach(function (c) { var x = el('th', '', c[0]); x.style.width = c[1]; tr.appendChild(x); });
            th.appendChild(tr); t.appendChild(th);
            var tb = el('tbody');
            units.forEach(function (u, i) {
                var r = el('tr');
                r.appendChild(el('td', 'text-center fw-bold text-muted', String(i + 1)));
                var k = el('td', 'text-center fw-semibold text-primary', u['KODE UNIT'] || '-'); k.style.fontFamily = 'monospace'; r.appendChild(k);
                r.appendChild(el('td', 'text-dark', u['JUDUL UNIT'] || '-'));
                tb.appendChild(r);
            });
            t.appendChild(tb); wrap.appendChild(t); body.appendChild(wrap);
        }
        if (window.bootstrap && window.bootstrap.Modal) { window.bootstrap.Modal.getOrCreateInstance(m).show(); }
    }
    function renderSkema(d) {
        var list = (d.skema || []).filter(function (s) { return String(s['STATUS SKEMA']).toUpperCase() === 'AKTIF'; })
            .sort(function (a, b) { return noUrut(a) - noUrut(b); });
        if (!list.length || !ctlSkema) { return; }
        var unit = {};
        (d.unit || []).forEach(function (u) { (unit[u['KODE SKEMA LSP']] = unit[u['KODE SKEMA LSP']] || []).push(u); });
        Object.keys(unit).forEach(function (k) { unit[k].sort(function (a, b) { return (+a['NO UNIT'] || 0) - (+b['NO UNIT'] || 0); }); });
        var grid = ctlSkema.grid;
        grid.querySelectorAll('.search-target-item, .modal').forEach(function (n) { n.remove(); });
        var jenisAda = {};
        list.forEach(function (s, i) {
            var jn = String(s.JENIS || '').toUpperCase();
            jenisAda[jn] = 1;
            var nm = judul(s['NAMA SKEMA'] || s.NAMA);
            var col = el('div', 'col-12 col-md-6 col-lg-4 search-target-item');
            col.dataset.filter = jn; col.dataset.urut = i; col.dataset.nama = nm.toLowerCase();
            var card = el('div', 'card skema-card p-4 shadow-sm');
            var box = el('div', 'skema-icon-box'); box.appendChild(ikon('fas fa-award')); card.appendChild(box);
            card.appendChild(el('div', 'skema-code', 'SKEMA ' + jn));
            card.appendChild(el('h4', 'skema-title', nm));
            card.appendChild(el('p', 'skema-desc mb-4', s['STANDAR KOMPETENSI'] || s['KODE SKEMA LSP']));
            var u = unit[s['KODE SKEMA LSP']] || [];
            var btn = el('button', 'btn btn-skema-action'); btn.type = 'button';
            btn.appendChild(ikon('fas fa-folder-open me-2'));
            btn.appendChild(document.createTextNode('Lihat Unit Kompetensi' + (u.length ? ' (' + u.length + ')' : '')));
            btn.addEventListener('click', function () { bukaUnit(s, u); });
            card.appendChild(btn);
            col.appendChild(card);
            grid.appendChild(col);
        });
        var urutJenis = ['KKNI', 'OKUPASI', 'KLASTER'].concat(Object.keys(jenisAda));
        ctlSkema.segarkan(urutJenis.filter(function (j, i) { return jenisAda[j] && urutJenis.indexOf(j) === i; })
            .map(function (j) { return { v: j, l: j }; }));
    }

    // ---------- TUK ----------
    var ctlTuk = null;
    function renderTuk(d) {
        var list = (d.tuk || []).slice().sort(function (a, b) { return noUrut(a) - noUrut(b); });
        if (!list.length || !ctlTuk) { return; }
        var kontak = telepon(d.konten && d.konten.wa_admin);
        var grid = ctlTuk.grid, kosong = document.getElementById('noTukResult');
        grid.querySelectorAll('.search-tuk-item').forEach(function (n) { n.remove(); });
        var ada = {};
        list.forEach(function (t, i) {
            var pl = t.PULAU || 'Lainnya';
            ada[pl] = 1;
            var col = el('div', 'col-12 col-md-6 col-lg-4 search-tuk-item');
            col.dataset.filter = pl; col.dataset.urut = i; col.dataset.nama = String(t['NAMA TUK'] || '').toLowerCase();
            var card = el('div', 'card tuk-card p-4 shadow-sm');
            var top = el('div', 'd-flex align-items-center justify-content-between mb-3');
            var box = el('div', 'tuk-icon-box'); box.appendChild(ikon('fas fa-map-marked-alt')); top.appendChild(box);
            top.appendChild(el('span', 'badge bg-primary px-3 py-2 rounded-pill small', 'TUK Sewaktu'));
            card.appendChild(top);
            var reg = el('div', 'small fw-semibold text-secondary mb-1'); reg.appendChild(ikon('fas fa-globe-asia me-1')); reg.appendChild(document.createTextNode(pl));
            card.appendChild(reg);
            var h4 = el('h4', 'fw-bold mb-2 text-dark', t['NAMA TUK']); h4.style.cssText = 'color:var(--mandiri-blue);font-size:1.2rem;';
            card.appendChild(h4);
            var ad = el('p', 'tuk-address mb-3 flex-grow-1'); ad.appendChild(ikon('fas fa-map-marker-alt text-danger me-2')); ad.appendChild(document.createTextNode(t.ALAMAT || '-'));
            card.appendChild(ad);
            if (kontak) {
                card.appendChild(el('hr', 'text-black-50 my-2'));
                var k = el('div', 'small text-secondary fw-medium'); k.appendChild(ikon('fas fa-phone-alt me-2 text-success')); k.appendChild(document.createTextNode('Kontak: ' + kontak));
                card.appendChild(k);
            }
            col.appendChild(card);
            grid.insertBefore(col, kosong && kosong.parentElement === grid ? kosong : null);
        });
        var urutan = PULAU.concat(Object.keys(ada).filter(function (p) { return PULAU.indexOf(p) < 0; }));
        ctlTuk.segarkan(urutan.filter(function (p) { return ada[p]; }).map(function (p) { return { v: p, l: p }; }));
    }

    // ---------- Asesor ----------
    var ctlAsesor = null;
    function renderAsesor(d) {
        var list = (d.asesor || []).slice().sort(function (a, b) { return noUrut(a) - noUrut(b); });
        if (!list.length || !ctlAsesor) { return; }
        var grid = ctlAsesor.grid, kosong = document.getElementById('noAsesorResult');
        grid.querySelectorAll('.search-asesor-item').forEach(function (n) { n.remove(); });
        list.forEach(function (a, i) {
            var aktif = String(a['STATUS ASESOR']).toUpperCase() === 'ACTIVE';
            var k = aktif ? 'Aktif' : 'Expired';
            var col = el('div', 'col-12 col-md-6 col-lg-4 search-asesor-item');
            col.dataset.filter = k; col.dataset.urut = i; col.dataset.nama = String(a.NAMA || '').toLowerCase();
            var card = el('div', 'card asesor-card p-4 shadow-sm');
            var box = el('div', 'asesor-icon-box'); box.appendChild(ikon('fas fa-user-shield')); card.appendChild(box);
            card.appendChild(el('h4', 'asesor-title', a.NAMA));
            card.appendChild(el('div', 'asesor-met', 'Reg. MET: ' + (a.MET || '-')));
            var p = el('p', 'asesor-desc mb-4');
            var lb = el('span', 'text-secondary small d-block mb-1 fw-bold', 'Skema Kompetensi:');
            lb.style.cssText = 'letter-spacing:0.3px;text-transform:uppercase;font-size:0.72rem;';
            p.appendChild(lb);
            p.appendChild(document.createTextNode(a['ALL SKEMA'] || '-'));
            card.appendChild(p);
            var st = el('div', 'status-area');
            var sl = el('span', 'text-muted small', 'Status Lisensi:'); sl.style.fontSize = '0.78rem';
            st.appendChild(sl); st.appendChild(document.createTextNode(' '));
            var bd = el('span', 'badge ' + (aktif ? 'bg-success' : 'bg-danger') + ' text-white rounded-pill px-2 py-1', k); bd.style.fontSize = '0.72rem';
            st.appendChild(bd);
            card.appendChild(st);
            col.appendChild(card);
            grid.insertBefore(col, kosong && kosong.parentElement === grid ? kosong : null);
        });
        ctlAsesor.segarkan([{ v: 'Aktif', l: 'Aktif' }, { v: 'Expired', l: 'Expired' }]);
    }

    // ---------- Jadwal ----------
    var jd = null;   // keadaan halaman jadwal
    function siapkanJadwal() {
        if (jd) { return jd; }
        var tbody = document.getElementById('jadwalTableBody');
        var table = tbody.closest('table');
        if (table) { table.classList.add('ls-jadwal-table'); }
        var lama = document.getElementById('inputSearchJadwal');
        var atas = lama ? lama.closest('.container') : null;
        var wadah = el('div', 'container px-3 px-md-4');
        var panel = el('div', 'filter-panel');
        var lab = el('label', 'filter-search'); lab.appendChild(ikon('fas fa-search'));
        var inp = el('input'); inp.type = 'search'; inp.id = 'jadwalSearch'; inp.placeholder = 'Cari kegiatan, skema, atau lokasi...'; inp.setAttribute('aria-label', 'Cari kegiatan');
        lab.appendChild(inp); panel.appendChild(lab);
        var chips = el('div', 'filter-chips'); chips.id = 'jadwalChips'; chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Filter tahun');
        panel.appendChild(chips);
        var sl = el('label', 'ls-sort'); sl.appendChild(ikon('fas fa-sort-amount-down-alt'));
        var sel = el('select'); sel.setAttribute('aria-label', 'Urutkan tanggal');
        [['desc', 'Tanggal: terbaru dulu'], ['asc', 'Tanggal: terlama dulu']].forEach(function (x) { var o = el('option', '', x[1]); o.value = x[0]; sel.appendChild(o); });
        sl.appendChild(sel); panel.appendChild(sl);
        wadah.appendChild(panel);
        var sum = el('div', 'filter-summary'); sum.appendChild(document.createTextNode('Menampilkan '));
        var cnt = el('strong', '', '0'); cnt.id = 'jadwalCount'; sum.appendChild(cnt); sum.appendChild(document.createTextNode(' kegiatan'));
        wadah.appendChild(sum);
        var sec = tbody.closest('section');
        if (atas) { atas.replaceWith(wadah); } else if (sec) { sec.parentElement.insertBefore(wadah, sec); }
        if (sec) { sec.style.paddingTop = '20px'; }
        var noRow = document.getElementById('noJadwalResultRow');
        if (noRow) { var td = noRow.querySelector('td'); if (td) { td.replaceChildren(ikon('fas fa-search-minus fa-3x d-block text-black-50 mb-3'), document.createTextNode('Tidak ada kegiatan yang cocok dengan pencarian / tahun yang dipilih.')); } }
        // Tombol halaman (10 kegiatan per halaman)
        var pager = el('div', 'd-flex flex-wrap align-items-center justify-content-between gap-2 mt-3 px-2 ls-pager');
        var info = el('span', 'small text-secondary');
        var grp = el('div', 'd-flex gap-2');
        var bPrev = el('button', 'btn btn-sm btn-outline-primary rounded-pill px-3', '← Lebih baru'); bPrev.type = 'button';
        var bNext = el('button', 'btn btn-sm btn-outline-primary rounded-pill px-3', 'Lebih lama →'); bNext.type = 'button';
        grp.appendChild(bPrev); grp.appendChild(bNext); pager.appendChild(info); pager.appendChild(grp);
        var kartu = table ? (table.closest('.card') || table) : tbody;
        kartu.parentNode.insertBefore(pager, kartu.nextSibling);
        jd = { tbody: tbody, inp: inp, chips: chips, sel: sel, cnt: cnt, tahun: null, page: null, info: info, bPrev: bPrev, bNext: bNext, pager: pager };
        bPrev.addEventListener('click', function () { jd.page = Math.max(0, (jd.page || 0) - 1); terapkanJadwal(true); });
        bNext.addEventListener('click', function () { jd.page = (jd.page || 0) + 1; terapkanJadwal(true); });
        inp.addEventListener('input', function () { jd.page = null; terapkanJadwal(); });
        sel.addEventListener('change', function () { jd.page = null; susunJadwal(); terapkanJadwal(); });
        window.liveSearchJadwal = terapkanJadwal;
        return jd;
    }
    var PER_HAL = 10;
    function terapkanJadwal(gulir) {
        if (!jd) { return; }
        var q = (jd.inp.value || '').toLowerCase().trim(), cocok = [];
        jd.tbody.querySelectorAll('tr.search-jadwal-row').forEach(function (tr) {
            var ok = (jd.tahun === 'Semua' || tr.dataset.tahun === jd.tahun) && (q === '' || tr.textContent.toLowerCase().indexOf(q) >= 0);
            if (ok) { cocok.push(tr); }
            tr.classList.add('d-none');
        });
        var n = cocok.length, hal = Math.max(1, Math.ceil(n / PER_HAL));
        if (jd.page === null || jd.page === undefined) { jd.page = 0; }   // selalu mulai dari halaman pertama (terbaru)
        jd.page = Math.min(Math.max(0, jd.page), hal - 1);
        cocok.slice(jd.page * PER_HAL, (jd.page + 1) * PER_HAL).forEach(function (tr) { tr.classList.remove('d-none'); });
        jd.cnt.textContent = n;
        jd.info.textContent = n ? 'Halaman ' + (jd.page + 1) + ' dari ' + hal + ' · kegiatan ' + (jd.page * PER_HAL + 1) + '–' + Math.min(n, (jd.page + 1) * PER_HAL) + ' dari ' + n : '';
        var baruDulu = jd.sel.value !== 'asc';
        jd.bPrev.textContent = baruDulu ? '← Lebih baru' : '← Lebih lama';
        jd.bNext.textContent = baruDulu ? 'Lebih lama →' : 'Lebih baru →';
        jd.bPrev.disabled = jd.page <= 0; jd.bNext.disabled = jd.page >= hal - 1;
        jd.pager.classList.toggle('d-none', n <= PER_HAL);
        var no = document.getElementById('noJadwalResultRow'); if (no) { no.classList.toggle('d-none', n !== 0); }
        if (gulir === true) { var t = jd.tbody.closest('table') || jd.tbody; t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    }
    function susunJadwal() {
        var arah = jd.sel.value === 'desc' ? -1 : 1;
        var rows = Array.prototype.slice.call(jd.tbody.querySelectorAll('tr.search-jadwal-row'));
        rows.sort(function (a, b) { return arah * ((+a.dataset.tgl - +b.dataset.tgl) || (+a.dataset.no - +b.dataset.no)); });
        var akhir = document.getElementById('noJadwalResultRow');
        rows.forEach(function (tr) { jd.tbody.insertBefore(tr, akhir && akhir.parentElement === jd.tbody ? akhir : null); });
    }
    function chipTahun(hitung) {
        var th = Object.keys(hitung).filter(function (k) { return k !== 'Semua'; }).sort(function (a, b) { return b - a; });
        if (jd.tahun === null || (jd.tahun !== 'Semua' && !hitung[jd.tahun])) { jd.tahun = 'Semua'; }   // bawaan: semua tahun, terbaru di atas
        jd.chips.replaceChildren();
        ['Semua'].concat(th).forEach(function (v) {
            var b = el('button', 'filter-chip' + (v === jd.tahun ? ' active' : ''), v);
            b.type = 'button'; b.dataset.value = v; b.setAttribute('aria-pressed', v === jd.tahun ? 'true' : 'false');
            b.appendChild(el('span', 'chip-count', angka(hitung[v])));
            b.addEventListener('click', function () {
                jd.tahun = v; jd.page = null;
                jd.chips.querySelectorAll('.filter-chip').forEach(function (z) { var on = z === b; z.classList.toggle('active', on); z.setAttribute('aria-pressed', on ? 'true' : 'false'); });
                terapkanJadwal();
            });
            jd.chips.appendChild(b);
        });
    }
    function renderJadwal(d) {
        var daftar = infoJadwal(d.jadwal || []);
        if (!daftar.length) { return; }
        siapkanJadwal();
        var tbody = jd.tbody;
        tbody.querySelectorAll('tr.search-jadwal-row, #emptyFallbackRow').forEach(function (tr) { tr.remove(); });
        var akhir = document.getElementById('noJadwalResultRow');
        var label = { akan_datang: ['Akan Datang', 'bg-primary'], berlangsung: ['Sedang Berlangsung', 'bg-warning text-dark'], selesai: ['Selesai', 'bg-secondary'] };
        var hitung = { Semua: 0 };
        daftar.forEach(function (x) {
            var th = String(x.a.y);
            hitung.Semua++; hitung[th] = (hitung[th] || 0) + 1;
            var tr = el('tr', 'search-jadwal-row');
            tr.dataset.tahun = th; tr.dataset.tgl = x.a.n; tr.dataset.akhir = x.b.n; tr.dataset.no = Number(x.j.NO) || 0;
            var c1 = el('td', 'py-4 px-4 agenda-cell');
            var nm = el('span', 'fw-bold text-primary d-block', x.j.EVENT); nm.style.fontSize = '1.05rem'; nm.style.lineHeight = '1.4';
            c1.appendChild(nm);
            var mt = metode(x.j.METODE);
            if (mt) { c1.appendChild(el('span', 'ls-metode ' + mt.toLowerCase(), mt)); }
            tr.appendChild(c1);

            var c2 = el('td', 'fw-semibold text-dark');
            c2.appendChild(ikon('far fa-calendar-alt text-warning me-2'));
            c2.appendChild(document.createTextNode(rentang(x.a, x.b)));
            if (label[x.st]) {
                var wb = el('div', 'mt-2'), bd = el('span', 'badge ' + label[x.st][1] + ' rounded-pill', label[x.st][0]);
                bd.style.cssText = 'display:inline-block;font-size:0.75rem;font-weight:600;padding:0.45em 0.9em;line-height:1.2;';
                wb.appendChild(bd); c2.appendChild(wb);
            }
            tr.appendChild(c2);

            var c3 = el('td', 'text-secondary small');
            c3.appendChild(ikon('far fa-clock me-2'));
            c3.appendChild(document.createTextNode(x.j.WAKTU || '-'));
            tr.appendChild(c3);

            var c4 = el('td', 'px-4');
            var lk = el('span', 'badge bg-light text-dark border p-2 rounded fw-medium text-wrap text-start'); lk.style.fontSize = '0.85rem';
            lk.appendChild(ikon('fas fa-map-marker-alt text-danger me-2'));
            lk.appendChild(document.createTextNode(lokasi(x.j)));
            c4.appendChild(lk);
            tr.appendChild(c4);
            tbody.insertBefore(tr, akhir && akhir.parentElement === tbody ? akhir : null);
        });
        chipTahun(hitung);
        susunJadwal();
        terapkanJadwal();
    }

    // ---------- siapkan halaman (juga tanpa data spreadsheet) ----------
    pasangGaya();
    try {
        if (adaSkema) { ctlSkema = Daftar({ grid: 'skemaGridWrapper', item: '.search-target-item', chips: 'skemaChips', search: 'skemaSearch', count: 'skemaCount', empty: 'noResultFeedback', fn: 'skemaApplyFilter', judul: '.skema-title' }); }
        if (adaTuk) { ctlTuk = Daftar({ grid: 'tukGridWrapper', item: '.search-tuk-item', chips: 'tukChips', search: 'tukSearch', count: 'tukCount', empty: 'noTukResult', fn: 'tukApplyFilter', judul: 'h4' }); }
        if (adaAsesor) { ctlAsesor = Daftar({ grid: 'asesorGridWrapper', item: '.search-asesor-item', chips: 'asesorChips', search: 'asesorSearch', count: 'asesorCount', empty: 'noAsesorResult', fn: 'asesorApplyFilter', judul: '.asesor-title' }); }
    } catch (e) { /* halaman tetap memakai filter bawaannya */ }

    // ---------- status memuat / gagal ----------
    function wadahStatus() {
        var w = [];
        if (adaSkema) { w.push([document.getElementById('skemaGridWrapper'), 'grid']); }
        if (adaTuk) { w.push([document.getElementById('tukGridWrapper'), 'grid']); }
        if (adaAsesor) { w.push([document.getElementById('asesorGridWrapper'), 'grid']); }
        if (adaJadwal) { w.push([document.getElementById('jadwalTableBody'), 'tbody']); }
        var ag = document.querySelector('.agenda-list, .agenda-item');
        if (ag) { w.push([ag.classList.contains('agenda-item') ? ag.parentElement : ag, 'div']); }
        return w;
    }
    function tandaStatus(gagal) {
        document.querySelectorAll('.ls-status').forEach(function (n) { n.remove(); });
        wadahStatus().forEach(function (x) {
            var wad = x[0], jenis = x[1];
            if (!wad) { return; }
            var isi = el('div', 'text-center text-muted py-5 small');
            if (gagal) {
                isi.appendChild(ikon('fas fa-cloud fa-2x d-block mb-2 text-black-50'));
                isi.appendChild(document.createTextNode('Data belum dapat dimuat. Periksa koneksi lalu coba lagi.'));
                var b = el('button', 'btn btn-sm btn-outline-primary rounded-pill d-block mx-auto mt-3 px-3', 'Coba lagi');
                b.type = 'button';
                b.addEventListener('click', muat);
                isi.appendChild(b);
            } else {
                isi.appendChild(el('span', 'spinner-border spinner-border-sm me-2'));
                isi.appendChild(document.createTextNode('Memuat data…'));
            }
            var n;
            if (jenis === 'tbody') { n = el('tr', 'ls-status'); var td = el('td'); td.colSpan = 4; td.appendChild(isi); n.appendChild(td); }
            else { n = el('div', 'ls-status' + (jenis === 'grid' ? ' col-12' : '')); n.appendChild(isi); }
            wad.insertBefore(n, wad.firstChild);
        });
        // sembunyikan teks "tidak ditemukan" selama memuat / gagal
        ['noResultFeedback', 'noTukResult', 'noAsesorResult', 'noJadwalResultRow', 'emptyFallbackRow'].forEach(function (id) {
            var e = document.getElementById(id); if (e) { e.classList.add('d-none'); }
        });
    }

    // ---------- muat ----------
    function render(d) {
        document.querySelectorAll('.ls-status').forEach(function (n) { n.remove(); });
        [[adaBeranda, renderBeranda], [adaSkema, renderSkema], [adaTuk, renderTuk], [adaAsesor, renderAsesor], [adaJadwal, renderJadwal]].forEach(function (b) {
            if (!b[0]) { return; }
            try { b[1](d); } catch (e) { /* bagian lain tetap tampil */ }
        });
        document.documentElement.setAttribute('data-sumber', 'spreadsheet');
        // header & footer bersama (layout.js) ikut memakai isi sheet KONTEN
        try { document.dispatchEvent(new CustomEvent('lspbm:data', { detail: d })); } catch (e) { /* browser lama */ }
    }
    function ambilApi() {
        if (!/^https?:\/\//i.test(API_URL)) { return Promise.reject(new Error('API_URL belum diisi')); }
        var ctrl = window.AbortController ? new AbortController() : null;
        var t = setTimeout(function () { if (ctrl) { ctrl.abort(); } }, TIMEOUT_MS);
        var opsi = { cache: 'no-store' }; if (ctrl) { opsi.signal = ctrl.signal; }
        return fetch(API_URL + '?action=public', opsi).then(function (r) { return r.json(); })
            .then(function (j) {
                clearTimeout(t);
                if (!j || !j.ok || !j.data) { throw new Error((j && j.error) || 'Data tidak valid'); }
                return j.data;
            }, function (e) { clearTimeout(t); throw e; });
    }
    var SESI_KEY = 'lspbm_public_sesi', SEGAR_MS = 60000;
    function dariSesi() {
        try { var c = JSON.parse(sessionStorage.getItem(SESI_KEY) || 'null'); return c && c.data ? c : null; } catch (e) { return null; }
    }
    function simpanSesi(d) {
        try { sessionStorage.setItem(SESI_KEY, JSON.stringify({ waktu: Date.now(), data: d })); } catch (e) { /* penuh: abaikan */ }
    }
    function muat() {
        var c = dariSesi();
        if (c) {
            render(c.data);
            if (Date.now() - c.waktu < SEGAR_MS) { return; }   // baru saja diambil: tidak perlu minta lagi
            ambilApi().then(function (d) { simpanSesi(d); render(d); }).catch(function () { /* tetap pakai data tadi */ });
            return;
        }
        tandaStatus(false);
        ambilApi().then(function (d) { simpanSesi(d); render(d); }).catch(function () { tandaStatus(true); });
    }
    // Halaman yang belum memuat layout.js (mis. hasil build lama): muat otomatis dari folder yang sama.
    if (!window.LSPBM_LAYOUT) {
        var sk = document.querySelector('script[src*="data-sheet.js"]');
        if (sk) { var ly = document.createElement('script'); ly.src = sk.src.replace(/data-sheet\.js(\?[^#]*)?$/, 'layout.js$1'); document.body.appendChild(ly); }
    }
    try { localStorage.removeItem('lspbm_public_v1'); localStorage.removeItem('lspbm_public_v2'); } catch (e) { /* abaikan */ }
    muat();
})();
