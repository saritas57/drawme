// Bir kerelik sayim duzeltmesi.
// v:log'daki gecmis kayitlardan okuma/yazma/test sayaclarini yeniden hesaplar.
// Panelin canli kodundaki ayni kurallari kullanir (api/_redis.js), ayri bir kural yazilmaz.
// Calistirma:  node backfill-counters.js          -> yalniz gosterir, yazmaz
//              node backfill-counters.js --apply  -> sayaclari yazar
const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '.env.local');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = /^\s*([A-Za-z_0-9]+)\s*=\s*(.*)$/.exec(line);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
  }
}

const { pipe, classify, WRITE_PATH, READ_PATH } = require('./api/_redis.js');
const clientName = ua => (String(ua || '').split(/[\/\s(]/)[0] || 'kimliksiz').slice(0, 40);
const apply = process.argv.includes('--apply');

(async () => {
  const [raw] = await pipe([['LRANGE', 'v:log', '0', '-1']]);
  const rows = (raw || []).map(s => { try { return JSON.parse(s); } catch (e) { return null; } }).filter(Boolean);

  const readers = {}, writers = {}, testClients = {}, probeClients = {};
  const ornekUa = {};
  let skippedTest = 0;
  for (const e of rows) {
    const name = clientName(e.ua);
    if (!ornekUa[name]) ornekUa[name] = String(e.ua || '(bos)');
    const sinif = classify(e.ua);
    if (sinif === 'MCP directory probe') { probeClients[name] = (probeClients[name] || 0) + 1; continue; }
    if (sinif === 'test/monitor client') { testClients[name] = (testClients[name] || 0) + 1; skippedTest++; continue; }
    const p = String(e.path || '');
    if (WRITE_PATH.test(p)) writers[name] = (writers[name] || 0) + 1;
    else if (READ_PATH.test(p)) readers[name] = (readers[name] || 0) + 1;
  }

  const show = (baslik, o) => {
    const a = Object.entries(o).sort((x, y) => y[1] - x[1]);
    console.log('\n' + baslik + ' — ' + a.length + ' tekil istemci');
    a.slice(0, 15).forEach(([k, v]) => console.log('   ' + String(v).padStart(5) + '  ' + k));
    if (a.length > 15) console.log('   ... ve ' + (a.length - 15) + ' tane daha');
  };

  console.log('Kayit sayisi: ' + rows.length + ' (test/izleme servisi olarak ayrilan: ' + skippedTest + ')');
  show('YAZANLAR (cizim gonderdi ya da oy verdi)', writers);
  show('SADECE OKUYANLAR', readers);
  show('TEST VE IZLEME SERVISLERI', testClients);
  show('DIZIN BOTLARI (eski kayitlardan, sayilmaz)', probeClients);

  // Teshis: okuyanlar arasinda test kuralina uymasi gerekirken uymayan var mi
  console.log('\nTESHIS — okuyanlarin ham kimligi ve siniflandirmasi:');
  Object.keys(readers).sort((a, b) => readers[b] - readers[a]).slice(0, 8).forEach(function (ad) {
    const ua = ornekUa[ad] || '';
    console.log('   ' + ad.padEnd(34) + ' -> ' + classify(ua).padEnd(22) + ' | ham: ' + JSON.stringify(ua).slice(0, 70));
  });

  if (!apply) { console.log('\nYalniz gosterildi. Yazmak icin: node backfill-counters.js --apply'); return; }

  const cmds = [['DEL', 'v:readers'], ['DEL', 'v:writers'], ['DEL', 'v:testclient']];
  for (const [k, v] of Object.entries(readers)) cmds.push(['HINCRBY', 'v:readers', k, String(v)]);
  for (const [k, v] of Object.entries(writers)) cmds.push(['HINCRBY', 'v:writers', k, String(v)]);
  for (const [k, v] of Object.entries(testClients)) cmds.push(['HINCRBY', 'v:testclient', k, String(v)]);
  for (let i = 0; i < cmds.length; i += 200) await pipe(cmds.slice(i, i + 200));
  console.log('\nSayaclar yazildi.');
})().catch(e => { console.error('HATA: ' + e.message); process.exit(1); });
