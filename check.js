// Controllo dei dati della giornata in index.html. Uso: node check.js  (esce con 1 se qualcosa non va)
const fs = require('fs'), { execFileSync } = require('child_process'), os = require('os'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const err = [];

// 1. lo script della pagina deve essere JavaScript valido
const js = html.slice(html.indexOf('<script>\n') + 9, html.lastIndexOf('</script>'));
const tmp = path.join(os.tmpdir(), 'scouting-check.js');
fs.writeFileSync(tmp, js);
try { execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' }); } catch (e) { err.push('Errore di sintassi nello script: ' + String(e.stderr).split('\n').slice(0, 5).join(' ')); }

// 2. legge gli array di dati senza eseguire il resto della pagina
const arr = name => { const a = js.indexOf(`const ${name}=[`); if (a < 0) { err.push(`Manca const ${name}`); return []; }
  const b = js.indexOf('\n];', a); try { return Function(`return ${js.slice(a + name.length + 7, b + 2)}`)(); } catch (e) { err.push(`${name} non si legge: ${e.message}`); return []; } };
const val = name => { const m = js.match(new RegExp(`const ${name}=(.*?);\\s*(//.*)?\\n`)); try { return m && Function(`return ${m[1]}`)(); } catch { return undefined; } };
const T = arr('T'), P = arr('P'), GI = arr('GI'), GM = arr('GM');
const GN = val('GN'), GD = val('GD'), GNOTE = val('GNOTE');

if (!Number.isInteger(GN) || GN < 1 || GN > 38) err.push(`GN deve essere un numero da 1 a 38, trovato ${GN}`);
if (typeof GD !== 'string' || !/^\d{2}\/\d{2}\/\d{4}/.test(GD)) err.push('GD deve iniziare con una data gg/mm/aaaa');
if (typeof GNOTE !== 'string' || GNOTE.length < 20) err.push('GNOTE mancante o troppo corta');

// 3. GI: una riga per ognuno dei 25 giocatori, 9 campi, impatto ammesso
const names = P.map(p => p[0]), IMP = ['ALTO', 'MEDIO', 'BASSO', 'FUORI'];
GI.forEach((g, i) => {
  if (!Array.isArray(g) || g.length !== 9) return err.push(`GI riga ${i + 1}: servono 9 campi, ne ha ${g && g.length}`);
  if (g.some(x => typeof x !== 'string' || !x.trim())) err.push(`GI ${g[0]}: tutti i campi devono essere testo non vuoto (usa '—' se non c'è niente)`);
  if (!names.includes(g[0])) err.push(`GI: "${g[0]}" non è tra i 25 giocatori di P`);
  if (!IMP.includes(g[8])) err.push(`GI ${g[0]}: impatto "${g[8]}" non ammesso (${IMP.join(', ')})`);
});
names.forEach(n => { const c = GI.filter(g => g[0] === n).length; if (c !== 1) err.push(`GI: "${n}" compare ${c} volte (deve essere 1)`); });

// 4. GM: 7 campi, squadre riconoscibili, giocatori seguiti esistenti
const teams = T.map(t => t[0]);
GM.forEach((m, i) => {
  if (!Array.isArray(m) || m.length !== 7) return err.push(`GM riga ${i + 1}: servono 7 campi`);
  [m[3], m[4]].forEach(s => { if (!Array.isArray(s) || s.length !== 2) return err.push(`GM ${m[0]}: squadra non nel formato ['Nome (Allenatore, modulo)', 'descrizione']`);
    const n = s[0].split(' (')[0]; if (!teams.includes(n)) err.push(`GM ${m[0]}: squadra "${n}" non trovata in T`); });
  m[2].replace(/ \([^)]*\)/g, '').split(', ').forEach(n => { if (!names.includes(n)) err.push(`GM ${m[0]}: giocatore seguito "${n}" non trovato in P`); });
});

// 5. le formazioni: servono almeno 1 portiere, 3 difensori, 3 centrocampisti e 1 attaccante disponibili
const ok = GI.filter(g => g[8] !== 'FUORI' && !/^Ha giocato/.test(g[4])).map(g => P.find(p => p[0] === g[0])).filter(Boolean);
const need = { P: 1, D: 3, C: 3, A: 1 };
for (const r in need) { const c = ok.filter(p => p[1] === r).length; if (c < need[r]) err.push(`Formazioni: solo ${c} giocatori disponibili nel ruolo ${r}, ne servono almeno ${need[r]}`); }

if (err.length) { console.error('CONTROLLO FALLITO:\n- ' + err.join('\n- ')); process.exit(1); }
console.log(`OK: giornata ${GN}, ${GI.length} giocatori in GI, ${GM.length} partite in GM, ${ok.length} disponibili.`);
