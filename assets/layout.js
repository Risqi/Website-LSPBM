/*
 * layout.js — Header dan footer bersama untuk semua halaman publik LSP Bank Mandiri.
 *
 * Cukup ubah file ini untuk mengganti header/footer di semua halaman.
 * Isi kontak (alamat, WhatsApp, email, jam kerja, lisensi, dll.) diambil dari sheet KONTEN
 * lewat data-sheet.js, jadi perubahan cukup dilakukan di admin > Konten Web.
 * Nilai di BAWAAN dipakai bila data spreadsheet belum termuat.
 *
 * Pemakaian di halaman:
 *   <div id="lsp-header"></div>
 *   <script src="assets/layout.js?v=..."></script>     (tepat di bawah #lsp-header, supaya header langsung tampil)
 *   ...isi halaman...
 *   <div id="lsp-footer"></div>
 * Bila penanda tidak ada, header (nav.navbar) dan footer lama di halaman diganti otomatis.
 */
(function () {
    'use strict';
    if (window.LSPBM_LAYOUT) { return; }
    window.LSPBM_LAYOUT = true;

    var BAWAAN = {
        nama_lembaga: 'Lembaga Sertifikasi Profesi (LSP) Bank Mandiri',
        wa_admin: '6281398384500',
        pesan_wa_default: 'Halo Admin LSP Bank Mandiri...',
        email_admin: 'lsp.bankmandiri@gmail.com',
        jam_kerja: 'Senin - Jumat, 08.00 - 17.00 WIB',
        alamat_kantor: 'Menara Mandiri Lantai 4, Jl. Daan Mogot No. 3, Wijayakusuma, Grogol Petamburan, Jakarta Barat 11460',
        link_maps: 'https://www.google.com/maps/search/?api=1&query=Menara+Mandiri+Jl.+Daan+Mogot+No.+3+Jakarta+Barat',
        nomor_lisensi: 'BNSP-LSP-2446-ID',
        kalimat_footer: 'Mewujudkan SDM perbankan yang kompeten, profesional, dan terstandarisasi BNSP.',
        nama_pengembang: 'M. Achsanul Muchlis Al-Risqi'
    };
    var MENU = [
        ['index.html', 'Beranda'], ['profil.html', 'Profil'], ['skema.html', 'Skema'], ['tuk.html', 'TUK'],
        ['asesor.html', 'Asesor'], ['jadwal.html', 'Jadwal'], ['status.html', 'Sertifikat']
    ];
    var LOGO_LSP = 'logo/logo_lspbm.png', LOGO_BNSP = 'logo/logo_bnsp.png';

    // ---------- gaya ----------
    var css = [
        '.lh-bar{background:#fff;box-shadow:0 2px 10px rgba(0,45,89,.08);position:sticky;top:0;z-index:1030}',
        '.lh-in{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:76px}',
        '.lh-logo img{height:50px;width:auto;display:block;object-fit:contain}',
        '.lh-menu{display:flex;align-items:center;gap:4px;list-style:none;margin:0;padding:0}',
        '.lh-menu a.lh-link{display:inline-flex;align-items:center;min-height:42px;padding:0 13px;border-radius:10px;color:#4F5F76;font-weight:500;font-size:.93rem;text-decoration:none;transition:background-color .2s,color .2s}',
        '.lh-menu a.lh-link:hover{color:#003D79;background:#F3F7FC}',
        '.lh-menu a.lh-link.active{color:#003D79;font-weight:700;background:#EAF1FA;box-shadow:inset 0 -3px 0 #F2A900}',
        '.lh-cta{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:42px;padding:0 20px;border-radius:999px;background:#003D79;color:#fff!important;font-weight:600;font-size:.9rem;text-decoration:none;margin-left:12px;white-space:nowrap}',
        '.lh-cta:hover{background:#002A55}',
        '.lh-toggle{display:none;border:0;background:transparent;color:#003D79;font-size:1.5rem;width:44px;height:44px;border-radius:10px;cursor:pointer}',
        '.lh-toggle:focus-visible,.lh-menu a:focus-visible,.lh-cta:focus-visible{outline:2px solid #F2A900;outline-offset:2px}',
        '@media (max-width:991.98px){',
        ' .lh-in{min-height:64px}.lh-logo img{height:42px}',
        ' .lh-toggle{display:inline-flex;align-items:center;justify-content:center}',
        ' .lh-nav{display:none;position:absolute;left:0;right:0;top:100%;background:#fff;box-shadow:0 12px 20px rgba(0,45,89,.12);padding:8px 16px 16px}',
        ' .lh-bar.buka .lh-nav{display:block}',
        ' .lh-menu{flex-direction:column;align-items:stretch;gap:2px}',
        ' .lh-menu a.lh-link{display:flex;width:100%}',
        ' .lh-menu a.lh-link.active{box-shadow:inset 3px 0 0 #F2A900}',
        ' .lh-cta{margin:10px 0 0;width:100%}',
        '}',
        '.lf{background:#002d59;color:#fff;border-top:4px solid #F2A900;padding:52px 0 22px;font-size:.88rem}',
        '.lf-grid{display:grid;grid-template-columns:1.25fr .7fr 1.6fr 1fr;gap:32px}',
        '.lf h4{color:#F2A900;font-size:.98rem;font-weight:700;margin:6px 0 16px}',
        '.lf-logo{display:inline-block;background:#fff;border-radius:10px;padding:10px 16px;line-height:0}',
        '.lf-logo img{height:44px;width:auto;object-fit:contain}',
        '.lf-desc{color:#cbd5e1;line-height:1.7;margin:16px 0 0;max-width:300px}',
        '.lf-menu{list-style:none;margin:0;padding:0;display:grid;gap:9px}',
        '.lf a{color:#e2e8f0;text-decoration:none}.lf a:hover{color:#F2A900}',
        '.lf-kontak{list-style:none;margin:0;padding:0;display:grid;gap:10px}',
        '.lf-kontak li{display:flex;gap:10px;align-items:flex-start;color:#cbd5e1;line-height:1.6}',
        '.lf-kontak i{color:#F2A900;width:16px;text-align:center;margin-top:4px;flex:0 0 16px}',
        '.lf-kontak a.lf-u{text-decoration:underline;text-underline-offset:3px}',
        '.lf-bnsp{display:inline-block;background:#fff;border-radius:10px;padding:10px 16px;line-height:0}',
        '.lf-bnsp img{height:46px;width:auto;max-width:200px;object-fit:contain}',
        '.lf-lis{font-weight:700;margin-top:12px;letter-spacing:.3px}',
        '.lf-bawah{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;border-top:1px solid rgba(255,255,255,.15);margin-top:36px;padding-top:18px;color:#94a3b8;font-size:.78rem}',
        '@media (max-width:991.98px){.lf-grid{grid-template-columns:1fr 1fr}}',
        '@media (max-width:575.98px){.lf{padding-top:40px}.lf-grid{grid-template-columns:1fr;gap:28px}.lf-menu{grid-template-columns:1fr 1fr}.lf-bawah{flex-direction:column;align-items:center;text-align:center;gap:4px}}'
    ];
    var st = document.createElement('style'); st.textContent = css.join('\n'); (document.head || document.documentElement).appendChild(st);

    // ---------- alat ----------
    function el(tag, cls, teks) {
        var e = document.createElement(tag);
        if (cls) { e.className = cls; }
        if (teks !== undefined && teks !== null) { e.textContent = teks; }
        return e;
    }
    function ikon(cls) { var i = document.createElement('i'); i.className = cls; i.setAttribute('aria-hidden', 'true'); return i; }
    function halamanIni() {
        var p = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
        if (!/\.html?$/.test(p)) { p = 'index.html'; }
        return p.replace(/\.htm$/, '.html');
    }
    function nilai(k, d) { var v = k && k[d] !== undefined && k[d] !== null ? String(k[d]).trim() : ''; return v || BAWAAN[d]; }
    function linkWa(k) {
        var no = nilai(k, 'wa_admin').replace(/\D/g, '');
        if (no.charAt(0) === '0') { no = '62' + no.slice(1); }
        var pesan = nilai(k, 'pesan_wa_default');
        return 'https://wa.me/' + no + (pesan ? '?text=' + encodeURIComponent(pesan) : '');
    }
    function tampilWa(k) {
        var no = nilai(k, 'wa_admin').replace(/\D/g, '');
        if (no.indexOf('62') === 0) { no = '0' + no.slice(2); }
        return no.length > 8 ? no.replace(/^(\d{4})(\d{4})(\d+)$/, '$1-$2-$3') : no;
    }
    function emailOk(e) { return /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e); }
    function linkMaps(k) {
        var u = nilai(k, 'link_maps');
        return /^https:\/\//i.test(u) ? u : BAWAAN.link_maps;
    }

    // ---------- header ----------
    var bar = null;
    function buatHeader() {
        bar = el('header', 'lh-bar');
        var c = el('div', 'container lh-in');
        var logo = el('a', 'lh-logo'); logo.href = 'index.html'; logo.setAttribute('aria-label', 'Beranda LSP Bank Mandiri');
        var img = el('img'); img.src = LOGO_LSP; img.alt = 'Logo LSP Bank Mandiri'; logo.appendChild(img);
        var tog = el('button', 'lh-toggle'); tog.type = 'button'; tog.setAttribute('aria-label', 'Buka menu'); tog.setAttribute('aria-expanded', 'false');
        tog.appendChild(ikon('fas fa-bars'));
        var nav = el('nav', 'lh-nav'); nav.id = 'lh-nav'; nav.setAttribute('aria-label', 'Menu utama'); tog.setAttribute('aria-controls', 'lh-nav');
        var ul = el('ul', 'lh-menu'), ini = halamanIni();
        MENU.forEach(function (m) {
            var li = el('li'), a = el('a', 'lh-link', m[1]); a.href = m[0];
            if (m[0] === ini) { a.classList.add('active'); a.setAttribute('aria-current', 'page'); }
            li.appendChild(a); ul.appendChild(li);
        });
        var liC = el('li'), cta = el('a', 'lh-cta'); cta.target = '_blank'; cta.rel = 'noopener'; cta.dataset.lspWa = '1';
        cta.appendChild(ikon('fab fa-whatsapp')); cta.appendChild(document.createTextNode('Hubungi Admin'));
        liC.appendChild(cta); ul.appendChild(liC);
        nav.appendChild(ul);
        tog.addEventListener('click', function () {
            var buka = !bar.classList.contains('buka');
            bar.classList.toggle('buka', buka);
            tog.setAttribute('aria-expanded', buka ? 'true' : 'false');
            tog.setAttribute('aria-label', buka ? 'Tutup menu' : 'Buka menu');
            tog.firstChild.className = buka ? 'fas fa-times' : 'fas fa-bars';
        });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && bar.classList.contains('buka')) { tog.click(); } });
        c.appendChild(logo); c.appendChild(tog); c.appendChild(nav); bar.appendChild(c);
        return bar;
    }

    // ---------- footer ----------
    var foot = null;
    function buatFooter() {
        foot = el('footer', 'lf');
        foot.appendChild(el('div', 'container'));
        isiFooter(KONTEN);
        return foot;
    }
    function isiFooter(k) {
        if (!foot) { return; }
        var c = foot.firstChild; c.textContent = '';
        var g = el('div', 'lf-grid');

        var k1 = el('div');
        var lg = el('a', 'lf-logo'); lg.href = 'index.html'; lg.setAttribute('aria-label', 'Beranda LSP Bank Mandiri');
        var im = el('img'); im.src = LOGO_LSP; im.alt = 'Logo LSP Bank Mandiri'; lg.appendChild(im);
        k1.appendChild(lg); k1.appendChild(el('p', 'lf-desc', nilai(k, 'kalimat_footer')));

        var k2 = el('div'); k2.appendChild(el('h4', '', 'Menu'));
        var ul = el('ul', 'lf-menu');
        MENU.slice(1).forEach(function (m) {
            var li = el('li'), a = el('a', '', m[0] === 'status.html' ? 'Cek Sertifikat' : m[1]); a.href = m[0]; li.appendChild(a); ul.appendChild(li);
        });
        k2.appendChild(ul);

        var k3 = el('div'); k3.appendChild(el('h4', '', 'Kontak'));
        var kl = el('ul', 'lf-kontak');
        function baris(ik, isi) { var li = el('li'); li.appendChild(ikon(ik)); var s = el('span'); s.appendChild(isi); li.appendChild(s); kl.appendChild(li); }
        var wa = el('a', '', tampilWa(k)); wa.href = linkWa(k); wa.target = '_blank'; wa.rel = 'noopener'; wa.setAttribute('aria-label', 'WhatsApp ' + tampilWa(k));
        baris('fab fa-whatsapp', wa);
        var em = nilai(k, 'email_admin');
        if (emailOk(em)) { var ea = el('a', '', em); ea.href = 'mailto:' + em; baris('fas fa-envelope', ea); }
        baris('fas fa-clock', document.createTextNode(nilai(k, 'jam_kerja')));
        baris('fas fa-map-marker-alt', document.createTextNode(nilai(k, 'alamat_kantor')));
        var mp = el('a', 'lf-u', 'Buka di Google Maps'); mp.href = linkMaps(k); mp.target = '_blank'; mp.rel = 'noopener';
        baris('fas fa-map', mp);
        k3.appendChild(kl);

        var k4 = el('div'); k4.appendChild(el('h4', '', 'Lisensi'));
        var bn = el('div', 'lf-bnsp'), bi = el('img'); bi.src = LOGO_BNSP; bi.alt = 'Badan Nasional Sertifikasi Profesi (BNSP)'; bn.appendChild(bi);
        k4.appendChild(bn); k4.appendChild(el('div', 'lf-lis', nilai(k, 'nomor_lisensi')));

        g.appendChild(k1); g.appendChild(k2); g.appendChild(k3); g.appendChild(k4);
        c.appendChild(g);
        var bw = el('div', 'lf-bawah');
        bw.appendChild(el('span', '', '\u00a9 ' + new Date().getFullYear() + ' Lembaga Sertifikasi Profesi (LSP) Bank Mandiri'));
        bw.appendChild(el('span', '', 'Dirancang dan dikembangkan oleh ' + nilai(k, 'nama_pengembang')));
        c.appendChild(bw);
    }

    // ---------- data dari spreadsheet ----------
    var KONTEN = {};
    try {
        var simpan = JSON.parse(sessionStorage.getItem('lspbm_public_sesi') || 'null');
        if (simpan && simpan.data && simpan.data.konten) { KONTEN = simpan.data.konten; }
    } catch (e) { /* abaikan */ }
    function terapkan(k) {
        KONTEN = k || KONTEN;
        document.querySelectorAll('[data-lsp-wa]').forEach(function (a) { a.href = linkWa(KONTEN); });
        isiFooter(KONTEN);
    }
    document.addEventListener('lspbm:data', function (ev) { if (ev.detail && ev.detail.konten) { terapkan(ev.detail.konten); } });

    // ---------- pasang ----------
    function pasangHeader() {
        if (bar) { return; }
        var tempat = document.getElementById('lsp-header'), lama = document.querySelector('nav.navbar');
        if (tempat) { tempat.replaceWith(buatHeader()); }
        else if (lama) { lama.replaceWith(buatHeader()); }
        else { return; }
        if (lama && tempat) { lama.remove(); }
        terapkan();
    }
    function pasangFooter() {
        if (foot) { return; }
        var tempat = document.getElementById('lsp-footer'), lama = document.querySelector('footer:not(.lf)');
        if (tempat) { tempat.replaceWith(buatFooter()); if (lama) { lama.remove(); } }
        else if (lama) { lama.replaceWith(buatFooter()); }
    }
    pasangHeader();
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { pasangHeader(); pasangFooter(); });
    } else { pasangFooter(); }
})();
