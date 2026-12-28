/* Datei an die Person übergeben. Ergebnis: 'ok', 'declined' (abgelehnt), 'host' (diese App kann nicht speichern) oder 'none' (hier nicht möglich). */
window.TR.saveFile = async function (name, bytes) {
  'use strict';
  const blob = new Blob([bytes], { type: 'application/pdf' });
  if (window.claude && window.claude.use) {
    const d = await window.claude.use('downloads');
    if (!d) return 'none';
    try { await d.save({ filename: name, data: blob }); return 'ok'; } catch (e) {
      const code = e && e.code;
      return code === 'declined' || code === 'rate_limited' ? 'declined' : code === 'host_unavailable' ? 'host' : 'none';
    }
  }
  if (window.cordova && window.cordova.platformId === 'android' && window.TafelRegieDisplay) { // Android fragt nach dem Speicherort
    const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
    return new Promise(ok => window.TafelRegieDisplay.save(name, url.slice(url.indexOf(',') + 1), ok));
  }
  if (window.cordova) { // Teilen-Menü der App. Das Ziel wählt die Lehrkraft.
    const file = new File([blob], name, { type: blob.type });
    if (!navigator.canShare || !navigator.canShare({ files: [file] })) return 'none';
    try { await navigator.share({ files: [file] }); return 'ok'; } catch (e) { return 'declined'; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return 'ok';
};
