// Temporary E2E test for evacuation date range filter (Task 9)
const BASE = 'http://localhost:3000';

async function main() {
  // 1. Login
  const loginRes = await fetch(`${BASE}/api/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'login', email: 'admin@crm.ir', password: 'admin123' })
  });
  const setCookie = loginRes.headers.get('set-cookie') || '';
  const cookie = setCookie.split(';')[0];
  console.log('login status:', loginRes.status, '| cookie:', cookie ? 'OK' : 'MISSING');
  if (!loginRes.ok) {
    console.error('LOGIN FAILED:', loginRes.status, await loginRes.text().catch(() => ''));
    process.exit(1);
  }

  const auth = { headers: { Cookie: cookie } };

  async function query(label, qs) {
    const res = await fetch(`${BASE}/api/properties?${qs}`, auth);
    const j = await res.json();
    const items = j.data || [];
    console.log(`\n[${label}] status=${res.status} total=${j.pagination?.total ?? j.total ?? items.length}`);
    items.forEach(p => {
      const evac = p.rentalInfo?.evacuationDate || p.saleInfo?.evacuationDate;
      console.log('  ', p.code, p.title.slice(0, 28), '| type:', p.listingType, '| evac:', evac ? evac.slice(0, 10) : '—');
    });
    return items.map(p => p.code);
  }

  // 2. Range 2026-09-01 .. 2026-09-30 → expect R-001(09-15), R-005(09-05), S-001(09-25), S-007(09-10)
  const sep = await query('بازه سپتامبر 2026', 'evacFrom=2026-09-01&evacTo=2026-09-30');

  // 3. Only from 2026-11-01 → expect R-004(11-20), S-002(12-01)
  const fromNov = await query('فقط از 2026-11-01', 'evacFrom=2026-11-01');

  // 4. Rental-only listingType
  await query('اجاره فقط، سپتامبر', 'listingType=rental&evacFrom=2026-09-01&evacTo=2026-09-30');

  // 5. Validation
  const expectSep = ['R-001', 'R-005', 'S-001', 'S-007'];
  const ok1 = expectSep.every(c => sep.includes(c)) && sep.length === 4;
  const ok2 = fromNov.includes('R-004') && fromNov.includes('S-002');
  console.log('\n=== RESULT ===');
  console.log('September range exact match:', ok1 ? 'PASS' : 'FAIL');
  console.log('From-November match:', ok2 ? 'PASS' : 'FAIL');
  process.exit(ok1 && ok2 ? 0 : 1);
}

main().catch(e => { console.error(e); process.exit(1); });
