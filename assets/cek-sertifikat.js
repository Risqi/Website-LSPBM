/*
 * cek-sertifikat.js — Validasi sertifikat untuk versi HTML statis (GitHub Pages).
 * Semua pengecekan langsung ke spreadsheet lewat Web App (window.LSPBM_API_URL dari data-sheet.js).
 * Tidak ada data sertifikat yang disimpan di GitHub.
 *
 *  - Tab "Nomor Blanko/Sertifikat": GET ?action=cek&no=...
 *  - Tab "NIP + tanggal lahir"   : POST {action:'cek_nip', nip, tgl} (5x salah = dikunci 15 menit)
 * Hasil keduanya memakai desain kartu yang sama.
 */
(function () {
    'use strict';

    var hasil = document.getElementById('hasilCek');
    var input = document.querySelector('input[name="q"]');
    if (!hasil || !input) { return; }
    var form = input.form;
    if (!form) { return; }

    var BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    var URUT = { 'AKTIF': 0, 'PROSES TERBIT': 1, 'EXPIRED': 2, 'BELUM KOMPETEN': 3 };
    var TEKS_AKTIF = 'Sertifikat ini sah, valid, dan terdaftar resmi di data pencatatan LSP Bank Mandiri.';

    function el(tag, cls, teks) {
        var e = document.createElement(tag);
        if (cls) { e.className = cls; }
        if (teks !== undefined && teks !== null) { e.textContent = teks; }
        return e;
    }
    function ikon(cls) { var i = document.createElement('i'); i.className = cls; i.setAttribute('aria-hidden', 'true'); return i; }
    function formatTanggal(iso) {
        var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
        return m ? (+m[3]) + ' ' + BULAN[+m[2] - 1] + ' ' + m[1] : (iso || '-');
    }
    function sudahLewat(iso) {
        var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
        return m ? new Date(+m[1], +m[2] - 1, +m[3], 23, 59, 59) < new Date() : false;
    }
    function apiUrl() {
        var u = window.LSPBM_API_URL || '';
        return /^https:\/\//i.test(u) || /^http:\/\/localhost[:/]/i.test(u) ? u : '';
    }

    // ---------- gaya ----------
    (function () {
        var css = [
            '.cek-tabs{display:flex;gap:6px;background:#EEF3F9;border-radius:12px;padding:4px;margin-bottom:16px}',
            '.cek-tab{flex:1;border:0;background:transparent;border-radius:9px;padding:9px 8px;font-size:.85rem;font-weight:600;color:#4F5F76;cursor:pointer}',
            '.cek-tab.active{background:#fff;color:var(--mandiri-blue,#003D79);box-shadow:0 2px 8px rgba(0,61,121,.12)}',
            '.cek-head{background:#fff;border-radius:16px;box-shadow:0 10px 30px rgba(0,61,121,.08);padding:18px 20px;margin-bottom:14px}',
            '.cek-head h4{font-size:1.15rem;font-weight:700;margin:2px 0 4px;color:#0F2340}',
            '.cek-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:14px}',
            '.cek-card{background:#fff;border-radius:14px;box-shadow:0 6px 20px rgba(0,61,121,.07);border-top:5px solid #198754;padding:16px 18px;display:flex;flex-direction:column}',
            '.cek-card.proses{border-top-color:#FFC107}.cek-card.expired{border-top-color:#DC3545}.cek-card.bk{border-top-color:#9AA5B4}',
            '.cek-card .sk{font-weight:700;color:#0F2340;font-size:.98rem;line-height:1.35;margin:8px 0 10px}',
            '.cek-badge{align-self:flex-start;font-size:.72rem;font-weight:700;letter-spacing:.3px;padding:4px 11px;border-radius:999px;background:#D1F0DF;color:#146C43}',
            '.cek-card.proses .cek-badge{background:#FFF3CD;color:#8A6400}.cek-card.expired .cek-badge{background:#F8D7DA;color:#A11C2B}.cek-card.bk .cek-badge{background:#E9EDF2;color:#4F5F76}',
            '.cek-row{display:flex;justify-content:space-between;gap:10px;font-size:.82rem;padding:6px 0;border-top:1px dashed #E3E9F1}',
            '.cek-row span:first-child{color:#6B7A90;white-space:nowrap}.cek-row span:last-child{font-weight:600;color:#1F2D3D;text-align:right;word-break:break-word}',
            '.cek-note{font-size:.8rem;color:#4F5F76;background:#F6F8FB;border-radius:8px;padding:8px 10px;margin-top:10px;line-height:1.5}',
            '.cek-doc{margin-top:12px}',
            '.cek-nip-hint{font-size:.8rem;color:#4F5F76;border:1px dashed #C9D4E3;border-radius:8px;padding:8px 10px}'
        ];
        var st = document.createElement('style'); st.textContent = css.join('\n'); document.head.appendChild(st);
    })();

    // ---------- tampilan ----------
    function tampilkanPesan(ikonCls, teks) {
        var box = el('div', 'text-center py-3 text-secondary');
        box.appendChild(ikon(ikonCls + ' fa-2x mb-2'));
        var p = el('p', 'small mb-0', teks); p.style.fontSize = '0.82rem';
        box.appendChild(p);
        hasil.replaceChildren(box);
    }
    function tampilkanGagal(judul, teks, warna) {
        var card = el('div', 'card border-0 p-4 text-center bg-white shadow-sm animate-fade-in');
        card.style.borderRadius = '16px';
        var ik = el('div', (warna || 'text-danger') + ' mb-3'); ik.appendChild(ikon('fas fa-exclamation-triangle fa-3x')); card.appendChild(ik);
        var h5 = el('h5', 'fw-bold text-dark mb-1', judul); h5.style.fontSize = '1.1rem'; card.appendChild(h5);
        var p = el('p', 'text-secondary small mb-0 px-md-3', teks); p.style.fontSize = '0.85rem'; p.style.lineHeight = '1.6';
        card.appendChild(p);
        hasil.replaceChildren(card);
    }
    function statusKartu(x) {
        var s = String(x.status || '').toUpperCase();
        if (s === 'ACTIVE') { s = 'AKTIF'; }
        if (s === 'AKTIF' && sudahLewat(x.tanggal_exp)) { s = 'EXPIRED'; }
        if (s === 'PROSES TERBIT') { return { k: 'proses', l: 'Proses Terbit', s: s, n: 'Sertifikat sedang diproses dan menunggu penerbitan.' }; }
        if (s === 'EXPIRED') { return { k: 'expired', l: 'Expired', s: s, n: 'Masa berlaku sertifikat sudah habis. Silakan hubungi LSP untuk sertifikasi ulang.' }; }
        if (s === 'BELUM KOMPETEN') { return { k: 'bk', l: 'Belum Kompeten', s: s, n: 'Silakan hubungi LSP untuk informasi uji ulang.' }; }
        return { k: '', l: 'Aktif', s: 'AKTIF', n: TEKS_AKTIF };
    }
    function baris(label, nilai) {
        var r = el('div', 'cek-row'); r.appendChild(el('span', '', label)); r.appendChild(el('span', '', nilai || '-')); return r;
    }
    function tombolDokumen(link) {
        var w = el('div', 'cek-doc');
        if (/^https:\/\//i.test(link || '')) {
            var a = el('a', 'btn btn-sm btn-primary rounded-pill px-3 py-1 fw-medium shadow-sm');
            a.href = link; a.target = '_blank'; a.rel = 'noopener'; a.style.fontSize = '0.85rem';
            a.appendChild(ikon('fas fa-file-pdf me-1'));
            a.appendChild(document.createTextNode(' Buka / Unduh Dokumen '));
            a.appendChild(ikon('fas fa-external-link-alt ms-1 small'));
            w.appendChild(a);
        } else {
            var sp = el('span', 'text-muted small');
            sp.appendChild(ikon('fas fa-info-circle me-1'));
            sp.appendChild(document.createTextNode('Dokumen sertifikat digital belum diunggah'));
            w.appendChild(sp);
        }
        return w;
    }
    // Satu desain untuk semua hasil (nomor maupun NIP, 1 atau lebih sertifikat).
    // Cek nomor tidak mengirim link dokumen; pemilik membukanya lewat NIP + tanggal lahir.
    function petunjukNip() {
        var w = el('div', 'cek-doc cek-nip-hint');
        w.appendChild(ikon('fas fa-lock me-1'));
        w.appendChild(document.createTextNode('Pemilik sertifikat? '));
        var b = el('button', 'btn btn-link btn-sm p-0 align-baseline fw-semibold', 'Buka dokumen lewat NIP + tanggal lahir');
        b.type = 'button'; b.style.fontSize = 'inherit';
        b.addEventListener('click', function () { pilihTab(true); window.scrollTo({ top: 0, behavior: 'smooth' }); });
        w.appendChild(b);
        return w;
    }
    function tampilkanHasil(nama, list, viaNip) {
        var data = list.map(function (x) { return { x: x, st: statusKartu(x) }; });
        data.sort(function (a, b) { return (URUT[a.st.s] - URUT[b.st.s]) || String(b.x.tanggal_terbit || '').localeCompare(String(a.x.tanggal_terbit || '')); });
        var hit = {};
        data.forEach(function (o) { hit[o.st.l] = (hit[o.st.l] || 0) + 1; });
        var wrap = el('div', 'animate-fade-in');
        var head = el('div', 'cek-head');
        head.appendChild(el('div', 'small text-secondary', 'Terverifikasi di data pencatatan LSP Bank Mandiri'));
        head.appendChild(el('h4', '', nama || '-'));
        var ring = ['Aktif', 'Proses Terbit', 'Expired', 'Belum Kompeten'].filter(function (k) { return hit[k]; })
            .map(function (k) { return hit[k] + ' ' + k.toLowerCase(); }).join(', ');
        var info = el('div', 'small fw-semibold', data.length + ' sertifikat ditemukan' + (ring ? ' · ' + ring : ''));
        info.style.color = 'var(--mandiri-blue)';
        head.appendChild(info);
        wrap.appendChild(head);
        var grid = el('div', 'cek-grid');
        data.forEach(function (o) {
            var x = o.x, c = el('div', 'cek-card ' + o.st.k), terbit = o.st.s === 'AKTIF' || o.st.s === 'EXPIRED';
            c.appendChild(el('span', 'cek-badge', o.st.l));
            c.appendChild(el('div', 'sk', x.skema || '-'));
            if (terbit) {
                c.appendChild(baris('No. blanko', x.no_blanko));
                c.appendChild(baris('No. sertifikat', x.no_sertifikat));
                c.appendChild(baris('Terbit', formatTanggal(x.tanggal_terbit)));
                c.appendChild(baris('Berlaku sampai', formatTanggal(x.tanggal_exp)));   // 3 tahun setelah terbit
            } else if (o.st.s === 'PROSES TERBIT') {
                c.appendChild(baris('Tanggal terbit', 'Menunggu penerbitan'));
            }
            c.appendChild(el('div', 'cek-note', o.st.n));
            if (terbit) { c.appendChild(viaNip ? tombolDokumen(x.dokumen) : petunjukNip()); }
            grid.appendChild(c);
        });
        wrap.appendChild(grid);
        hasil.replaceChildren(wrap);
    }

    // ---------- permintaan ke spreadsheet ----------
    function minta(url, opsi) {
        var ctrl = window.AbortController ? new AbortController() : null;
        var t = setTimeout(function () { if (ctrl) { ctrl.abort(); } }, 15000);
        if (ctrl) { opsi.signal = ctrl.signal; }
        return fetch(url, opsi).then(function (r) { return r.json(); })
            .then(function (j) { clearTimeout(t); return j; }, function (e) { clearTimeout(t); throw e; });
    }
    function tidakTerhubung() {
        tampilkanGagal('Sistem Belum Dapat Dihubungi', 'Data sertifikat belum dapat dimuat. Silakan coba lagi beberapa saat lagi.', 'text-warning');
    }

    function cekNomor(teks) {
        var url = apiUrl();
        if (!url) { tidakTerhubung(); return; }
        tampilkanPesan('fas fa-spinner fa-spin', 'Memeriksa data sertifikat...');
        minta(url + '?action=cek&no=' + encodeURIComponent(teks), { cache: 'no-store' }).then(function (j) {
            if (j && j.ok) {
                var h = (j.data && j.data.hasil) || [];
                if (!h.length) {
                    tampilkanGagal('Data Tidak Ditemukan', 'Nomor Blanko atau Nomor Sertifikat "' + teks + '" tidak terdaftar di data pencatatan LSP Bank Mandiri. Mohon pastikan kembali penulisannya sudah benar.');
                    return;
                }
                tampilkanHasil(h[0].nama, h.filter(function (x) { return x.nama === h[0].nama; }));
            } else if (j && j.code === 400) {
                tampilkanGagal('Nomor Belum Lengkap', j.error || 'Masukkan nomor blanko / nomor sertifikat yang lengkap.', 'text-warning');
            } else if (j && j.code === 429) {
                tampilkanGagal('Coba Lagi Nanti', j.error || 'Terlalu banyak permintaan. Coba lagi 1 menit lagi.', 'text-warning');
            } else { tidakTerhubung(); }
        }).catch(tidakTerhubung);
    }

    // ---------- tab ----------
    var kartuCari = form.closest('.search-box-card') || form.parentElement;
    var tabs = el('div', 'cek-tabs'); tabs.setAttribute('role', 'tablist');
    var tNo = el('button', 'cek-tab active', 'Nomor Blanko/Sertifikat'); tNo.type = 'button';
    var tNip = el('button', 'cek-tab', 'NIP + tanggal lahir'); tNip.type = 'button';
    tabs.appendChild(tNo); tabs.appendChild(tNip);
    kartuCari.insertBefore(tabs, form);

    var fNip = el('form', 'd-none'); fNip.setAttribute('autocomplete', 'off');
    var rowF = el('div', 'row g-2 align-items-end');
    function kolom(cls, label, inp) {
        var c = el('div', cls), l = el('label', 'form-label small fw-bold text-secondary mb-1', label);
        l.htmlFor = inp.id; c.appendChild(l); c.appendChild(inp); return c;
    }
    var iNip = el('input', 'form-control form-control-lg shadow-none'); iNip.id = 'cekNip'; iNip.inputMode = 'numeric';
    iNip.placeholder = 'Nomor induk pegawai'; iNip.required = true; iNip.style.fontSize = '0.92rem';
    var iTgl = el('input', 'form-control form-control-lg shadow-none'); iTgl.id = 'cekTgl'; iTgl.type = 'date'; iTgl.required = true; iTgl.style.fontSize = '0.92rem';
    var bCek = el('button', 'btn text-white w-100 btn-lg'); bCek.type = 'submit';
    bCek.style.cssText = 'background-color:var(--mandiri-blue);font-weight:600;font-size:0.9rem;';
    bCek.appendChild(ikon('fas fa-search me-2')); bCek.appendChild(document.createTextNode('Cek'));
    rowF.appendChild(kolom('col-12 col-sm-5', 'NIP', iNip));
    rowF.appendChild(kolom('col-12 col-sm-5', 'Tanggal lahir', iTgl));
    var cB = el('div', 'col-12 col-sm-2'); cB.appendChild(bCek); rowF.appendChild(cB);
    fNip.appendChild(rowF);
    kartuCari.insertBefore(fNip, form.nextSibling);

    function pilihTab(nip) {
        tNo.classList.toggle('active', !nip); tNip.classList.toggle('active', nip);
        form.classList.toggle('d-none', nip); fNip.classList.toggle('d-none', !nip);
        tampilkanPesan('fas fa-id-card-alt opacity-50', nip ? 'Masukkan NIP dan tanggal lahir, lalu tekan Cek.' : 'Sistem menunggu input pencarian kata kunci...');
        (nip ? iNip : input).focus();
    }
    tNo.addEventListener('click', function () { pilihTab(false); });
    tNip.addEventListener('click', function () { pilihTab(true); });

    // Formulir nomor: cek tanpa memuat ulang halaman, alamat tetap bisa dibagikan (status.html?q=...)
    form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var teks = input.value.trim();
        if (!teks) { return; }
        history.replaceState(null, '', '?q=' + encodeURIComponent(teks));
        cekNomor(teks);
    });

    // Formulir NIP: NIP & tanggal lahir tidak disimpan di alamat halaman maupun di browser.
    fNip.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var nip = iNip.value.replace(/\s+/g, ''), t = iTgl.value;
        if (!nip || !/^\d{4}-\d{2}-\d{2}$/.test(t)) { return; }
        var url = apiUrl();
        if (!url) { tidakTerhubung(); return; }
        bCek.disabled = true;
        tampilkanPesan('fas fa-spinner fa-spin', 'Memeriksa data sertifikat...');
        minta(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'cek_nip', nip: nip, tgl: t }) })
            .then(function (j) {
                if (j && j.ok && j.data) { tampilkanHasil(j.data.nama, j.data.sertifikat || [], true); return; }
                var code = j && j.code;
                if (code === 429) { tampilkanGagal('Coba Lagi Nanti', (j && j.error) || 'Terlalu banyak percobaan. Silakan coba lagi nanti.', 'text-warning'); }
                else if (code === 404) { tampilkanGagal('Data Tidak Cocok', 'Data tidak cocok. Periksa kembali NIP dan tanggal lahir.'); }
                else if (code === 400) { tampilkanGagal('Data Belum Lengkap', (j && j.error) || 'Periksa kembali NIP dan tanggal lahir.', 'text-warning'); }
                else { tidakTerhubung(); }
            }).catch(tidakTerhubung).then(function () { bCek.disabled = false; });
    });

    var q = new URLSearchParams(location.search).get('q');
    if (q && q.trim()) { input.value = q.trim(); cekNomor(q.trim()); }
})();
