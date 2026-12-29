(() => {
  const $ = id => document.getElementById(id), API = (window.IT11 || {}).API; let ic = '';
  const hantar = async o => (await fetch(API, { method: 'POST', body: JSON.stringify(o) })).json();
  const putus = 'Sambungan terputus. Sila cuba semula.';
  setInterval(() => $('jam').textContent = new Date().toLocaleString('ms-MY', { dateStyle: 'medium', timeStyle: 'medium' }), 1000);
  $('carian').addEventListener('submit', async e => {
    e.preventDefault(); ic = $('ic').value.replace(/\D/g, ''); $('ralat').textContent = '';
    if (ic.length !== 12) { $('ralat').textContent = 'Masukkan 12 digit nombor IC.'; $('ic').focus(); return; }
    if (!API) { $('ralat').textContent = 'Semakan belum dibuka.'; return; }
    $('cari').disabled = true; $('cari').textContent = 'Menyemak…';
    try { const r = await hantar({ aksi: 'semak', ic }); r.ok ? papar(r) : $('ralat').textContent = r.ralat; }
    catch { $('ralat').textContent = putus; }
    finally { $('cari').disabled = false; $('cari').textContent = 'Semak'; }
  });
  function papar(r) {
    const sah = r.ada && r.status === 'Disahkan', diambil = sah && r.diambil;
    $('hasil').className = !r.ada ? 'tiada' : diambil ? 'sudah' : sah ? 'sah' : 'tunggu';
    $('tajuk').textContent = !r.ada ? 'Belum berdaftar' : diambil ? 'Merchandise telah diambil' : sah ? 'Pendaftaran disahkan' : r.status;
    $('ket').textContent = !r.ada ? 'Nombor IC ini tiada dalam rekod. Sila daftar dan buat bayaran.' : diambil ? r.diambil
      : sah ? 'Tunjukkan paparan ini kepada urusetia' : r.status === 'Perlu pengesahan' ? 'Sila rujuk urusetia berkenaan resit bayaran.' : 'Urusetia sedang menyemak resit bayaran anda.';
    $('butir').replaceChildren(...(r.ada ? [['No. pendaftaran', r.no], ['Nama', r.nama], ['No. IC', r.ic], ['Kriteria', r.kriteria], ['Negeri', r.negeri], ['Jawatan', r.jawatan], ['Tarikh daftar', r.tarikh]] : []).filter(x => x[1]).map(([a, b]) => {
      const d = document.createElement('div'), t = document.createElement('dt'), v = document.createElement('dd'); t.textContent = a; v.textContent = b; d.append(t, v); return d;
    }));
    $('keBorang').hidden = r.ada; $('urusetia').hidden = !sah || !!diambil; $('urusetia').open = false; $('jam').hidden = !r.ada;
    $('carian').hidden = true; $('hasil').hidden = false; $('hasil').focus();
  }
  $('borangPin').addEventListener('submit', async e => {
    e.preventDefault(); $('ralatPin').textContent = ''; $('serah').disabled = true;
    try { const r = await hantar({ aksi: 'ambil', ic, pin: $('pin').value }); r.ok ? papar(r) : $('ralatPin').textContent = r.ralat; }
    catch { $('ralatPin').textContent = putus; }
    finally { $('pin').value = ''; $('serah').disabled = false; }
  });
  $('lagi').addEventListener('click', () => { $('hasil').hidden = true; $('carian').hidden = false; $('ic').value = ''; $('ic').focus(); });
})();
