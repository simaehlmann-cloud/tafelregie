// Zeigt, wie weit Apple mit den hochgeladenen Builds ist. Läuft im Workflow „TestFlight-Stand“, braucht die drei ASC-Secrets.
const { createPrivateKey, sign } = require('node:crypto');
const { ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 } = process.env, KENNUNG = 'de.wisdompeak.zeigewerk';
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url'), now = Math.floor(Date.now() / 1000);
const head = b64({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' }) + '.' + b64({ iss: ASC_ISSUER_ID, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' });
const token = head + '.' + sign('sha256', Buffer.from(head), { key: createPrivateKey(ASC_KEY_P8), dsaEncoding: 'ieee-p1363' }).toString('base64url');
async function get(path) {
  const r = await fetch('https://api.appstoreconnect.apple.com/v1/' + path, { headers: { Authorization: 'Bearer ' + token } }), j = await r.json();
  if (!r.ok) throw new Error(`${r.status} bei ${path.split('?')[0]}: ${(j.errors || []).map(e => e.detail).join(' ')}`);
  return j;
}
(async () => {
  const app = (await get(`apps?filter[bundleId]=${KENNUNG}`)).data[0];
  if (!app) throw new Error(`Keine App mit der Kennung ${KENNUNG} gefunden.`);
  console.log(`App: ${app.attributes.name} (${app.attributes.bundleId}), Apple-ID ${app.id}`);
  // Verwechslung ausschließen: Gibt es denselben Namen noch unter einer anderen Kennung? Andere Apps nennt das Protokoll nicht.
  const doppelt = (await get('apps?limit=200&fields[apps]=name,bundleId')).data.filter(a => a.id !== app.id && /zeigewerk|tafelregie/i.test(a.attributes.name + a.attributes.bundleId));
  console.log('App: weitere Einträge mit diesem Namen oder dieser Kennung: ' + (doppelt.map(a => `${a.attributes.name} (${a.attributes.bundleId})`).join(', ') || 'keine'));
  const builds = (await get(`builds?filter[app]=${app.id}&sort=-uploadedDate&limit=5&include=buildBetaDetail,preReleaseVersion`));
  // Uploads stehen hier schon, bevor ein Build sichtbar ist, samt Beanstandungen.
  const uploads = await get(`apps/${app.id}/buildUploads?limit=5`).catch(e => ({ data: [], fehler: e.message }));
  if (uploads.fehler) console.log('Uploads nicht abrufbar: ' + uploads.fehler);
  for (const { attributes: a } of uploads.data) console.log(`Upload ${a.cfBundleShortVersionString} (${a.cfBundleVersion}): ${JSON.stringify(a.state)}, erstellt ${a.createdDate}, übertragen ${a.uploadedDate}`);
  if (!builds.data.length) console.log('Noch kein Build sichtbar.');
  for (const b of builds.data) {
    const rel = n => { const d = b.relationships[n].data; return d && (builds.included || []).find(i => i.type === d.type && i.id === d.id); };
    const beta = rel('buildBetaDetail'), v = rel('preReleaseVersion');
    console.log(`Version ${v ? v.attributes.version : '?'} Build ${b.attributes.version}: Verarbeitung ${b.attributes.processingState}, intern ${beta ? beta.attributes.internalBuildState : '?'}, hochgeladen ${b.attributes.uploadedDate}`);
  }
  // Kauf der Vollversion: Stimmt die Kennung, und was fehlt Apple noch?
  const KAUF = 'de.wisdompeak.zeigewerk.vollversion', kaeufe = await get(`apps/${app.id}/inAppPurchasesV2?limit=50`).catch(e => ({ data: [], fehler: e.message }));
  if (kaeufe.fehler) console.log('Käufe nicht abrufbar: ' + kaeufe.fehler);
  for (const { id, attributes: k } of kaeufe.data) {
    console.log(`Kauf ${k.name}: ${k.productId}, ${k.inAppPurchaseType}, Stand ${k.state}${k.productId === KAUF ? '' : ' ACHTUNG, die App erwartet ' + KAUF}`);
    const texte = await get(`../v2/inAppPurchases/${id}/inAppPurchaseLocalizations`).catch(e => ({ data: [], fehler: e.message }));
    for (const { attributes: l } of texte.data) console.log(`  ${l.locale}: ${l.name} | ${l.description}`);
    if (texte.fehler) console.log('  Texte nicht abrufbar: ' + texte.fehler);
    const preis = await get(`inAppPurchasePriceSchedules/${id}/manualPrices?include=inAppPurchasePricePoint,territory&limit=50`).catch(e => ({ data: [], fehler: e.message }));
    for (const p of preis.included || []) if (p.type === 'inAppPurchasePricePoints') console.log(`  Preis: ${p.attributes.customerPrice}`);
    for (const p of preis.included || []) if (p.type === 'territories') console.log(`  Grundland: ${p.id} ${p.attributes.currency}`);
    if (preis.fehler) console.log('  Preis nicht abrufbar: ' + preis.fehler);
  }
  if (!kaeufe.data.length && !kaeufe.fehler) console.log('Noch kein Kauf angelegt.');
  for (const g of (await get(`apps/${app.id}/betaGroups?limit=20`)).data)
    console.log(`Gruppe ${g.attributes.isInternalGroup ? 'intern' : 'extern'}, alle Builds automatisch: ${!!g.attributes.hasAccessToAllBuilds}`);
})().catch(e => { console.error('::error::' + e.message); process.exit(1); });
