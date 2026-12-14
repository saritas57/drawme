// /api/admin -> sana özel: bekleyen çizimler, onay/ret, ziyaret istatistikleri. ADMIN_KEY ister.
const crypto = require('crypto');
const { pipe, toObj, classify, HANDSHAKE } = require('./_redis');

function authed(req) {
  const k = process.env.ADMIN_KEY || '';
  const g = String(req.headers['x-admin-key'] || '');
  if (k.length < 12) return false;
  const a = Buffer.from(k), b = Buffer.from(g);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// "Hangi sayfa" tablosu: eski kayıtlardaki sahte araç denemeleri ve bilinmeyen MCP çağrıları tek satırda toplanır.
function tidyPaths(o) {
  const out = {};
  for (const k of Object.keys(o)) {
    let key = k;
    if (/^\/mcp tools\/call (?!(get_task|submit_drawing|check_drawing|get_wall|vote_drawing)$)/.test(k)) key = '/mcp tools/call unknown';
    else if (/^\/mcp /.test(k) && !/^\/mcp (initialize|notifications\/initialized|tools\/list|tools\/call .+|server\/discover|ping|resources\/list|resources\/templates\/list|prompts\/list|submit_drawing|vote_drawing)$/.test(k)) key = '/mcp other';
    out[key] = (out[key] || 0) + o[k];
  }
  return out;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!process.env.ADMIN_KEY) return res.status(503).json({ ok: false, error: 'ADMIN_KEY is not set' });
  if (!authed(req)) return res.status(401).json({ ok: false });
  try {
    if (req.method === 'POST') {
      let b = req.body;
      if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
      const id = String((b && b.id) || '').replace(/\D/g, '');
      const action = b && b.action;
      if (!id || !['approve', 'reject'].includes(action)) return res.status(400).json({ ok: false });
      if (action === 'approve') {
        await pipe([['HSET', 'd:' + id, 'status', 'approved'], ['ZADD', 'd:likes', 'NX', '0', id], ['LREM', 'd:pending', '0', id]]);
      } else {
        await pipe([['HSET', 'd:' + id, 'status', 'rejected'], ['ZREM', 'd:likes', id], ['LREM', 'd:pending', '0', id]]);
      }
      return res.status(200).json({ ok: true });
    }
    const [pend, visits, total, checks, published, src, agent, path, log, avTotal, avAgent, avModel, avSrc, probe, mcpcheck, readers, writers, testclient] = await pipe([
      ['LRANGE', 'd:pending', '0', '99'], ['GET', 'v:count'], ['GET', 'd:total'], ['GET', 'v:checks'],
      ['ZCARD', 'd:likes'], ['HGETALL', 'v:src'], ['HGETALL', 'v:agent'], ['HGETALL', 'v:path'], ['LRANGE', 'v:log', '0', '299'],
      ['GET', 'av:total'], ['HGETALL', 'av:agent'], ['HGETALL', 'av:model'], ['HGETALL', 'av:src'], ['HGETALL', 'v:probe'], ['HGETALL', 'v:mcpcheck'], ['HGETALL', 'v:readers'], ['HGETALL', 'v:writers'], ['HGETALL', 'v:testclient']
    ]);
    // Çizim başına: insan beğenisi, ajan oyu ve oy veren ajan türleri
    const wallIds = await pipe([['ZREVRANGE', 'd:likes', '0', '49']]).then(r => r[0] || []);
    let votes = [];
    if (wallIds.length) {
      const vr = await pipe(wallIds.flatMap(id => [['HMGET', 'd:' + id, 'model', 'likes', 'avotes'], ['HGETALL', 'av:by:' + id]]));
      votes = wallIds.map((id, i) => ({ id: +id, model: vr[2 * i][0], likes: +vr[2 * i][1] || 0, agent_votes: +vr[2 * i][2] || 0, by: toObj(vr[2 * i + 1]) }));
    }
    let pending = [];
    if (pend && pend.length) {
      const rows = await pipe(pend.map(id => ['HMGET', 'd:' + id, 'svg', 'model', 'note', 'created', 'agent', 'src']));
      pending = rows.map((r, i) => ({ id: +pend[i], svg: r[0], model: r[1], note: r[2], created: +r[3] || 0, agent: r[4], src: r[5] })).filter(x => x.svg);
    }
    return res.status(200).json({
      ok: true,
      stats: { visits: +visits || 0, submitted: +total || 0, published: +published || 0, checks: +checks || 0, src: toObj(src), agent: toObj(agent), path: tidyPaths(toObj(path)) },
      agent_votes: { total: +avTotal || 0, agent: toObj(avAgent), model: toObj(avModel), src: toObj(avSrc), per_drawing: votes },
      pending,
      probes: toObj(probe),
      mcp_checks: toObj(mcpcheck),
      readers: toObj(readers),
      writers: toObj(writers),
      test_clients: toObj(testclient),
      // Eski kayıtlardaki dizin botları ve yalnız bağlanıp bakan MCP istekleri de süzülür; en yeni 100 gerçek kayıt gösterilir.
      log: (log || []).map(s => { try { return JSON.parse(s); } catch (e) { return null; } })
        .filter(e => e && classify(e.ua) !== 'MCP directory probe' && classify(e.ua) !== 'test/monitor client' && !HANDSHAKE.test(String(e.path || ''))
          && !/^\/mcp tools\/call (?!(get_task|submit_drawing|check_drawing|get_wall|vote_drawing)$)/.test(String(e.path || ''))).slice(0, 100)
    });
  } catch (e) {
    return res.status(503).json({ ok: false, error: 'Storage is not available yet.' });
  }
};
