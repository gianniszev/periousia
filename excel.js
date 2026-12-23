'use strict';
// Φτιάχνει ένα απλό αρχείο .xlsx χωρίς βιβλιοθήκη: ένα zip (χωρίς συμπίεση) με μικρά XML.
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function zip(files) {
  const enc = new TextEncoder(), parts = [], dir = [];
  let at = 0;
  for (const [name, text] of files) {
    const n = enc.encode(name), data = enc.encode(text);
    let crc = 0xFFFFFFFF; for (const b of data) crc = CRC[(crc ^ b) & 255] ^ (crc >>> 8);
    const head = new DataView(new ArrayBuffer(26)); // κοινό κομμάτι των δύο επικεφαλίδων
    head.setUint16(0, 20, true); head.setUint16(2, 0x800, true); head.setUint16(8, 0x21, true); // έκδοση, UTF-8, ημερομηνία 1/1/1980
    head.setUint32(10, (crc ^ 0xFFFFFFFF) >>> 0, true); head.setUint32(14, data.length, true); head.setUint32(18, data.length, true); head.setUint16(22, n.length, true);
    const common = new Uint8Array(head.buffer), offset = new DataView(new ArrayBuffer(14));
    offset.setUint32(10, at, true);
    parts.push(Uint8Array.of(80, 75, 3, 4), common, n, data);
    dir.push(Uint8Array.of(80, 75, 1, 2, 20, 0), common, new Uint8Array(offset.buffer), n);
    at += 30 + n.length + data.length;
  }
  const size = dir.reduce((s, d) => s + d.length, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...dir, end.buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

// sheets: [{ name, head: ['...'], rows: [[...]] }]. Κελιά: αριθμός, κείμενο, ή { eur }, { pct }, { day: '2026-12-23' }
function xlsx(sheets) {
  const x = s => String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const col = i => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);
  const cell = (v, r, c, bold) => {
    const ref = `r="${col(c)}${r}"`, n = (v, style) => Number.isFinite(v) ? `<c ${ref} s="${style}"><v>${v}</v></c>` : '';
    if (v == null || v === '') return '';
    if (typeof v === 'number') return n(v, 0);
    if (typeof v === 'object') return 'eur' in v ? n(v.eur, 2) : 'pct' in v ? n(v.pct, 4) : n(Date.parse(v.day + 'T00:00:00Z') / 864e5 + 25569, 3);
    return `<c ${ref} t="inlineStr" s="${bold ? 1 : 0}"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
  };
  const sheet = s => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${s.head.map((h, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.min(40, Math.max(12, String(h).length + 2, ...s.rows.map(r => typeof r[i] === 'string' ? r[i].length + 2 : 0)))}" customWidth="1"/>`).join('')}</cols><sheetData>${[s.head, ...s.rows].map((row, r) => `<row r="${r + 1}">${row.map((v, c) => cell(v, r + 1, c, !r)).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const NS = 'http://schemas.openxmlformats.org/', head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  return zip([
    ['[Content_Types].xml', `${head}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${head}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${NS}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${head}<workbook xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${NS}officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${x(s.name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${head}<Relationships xmlns="${NS}package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${NS}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${NS}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${head}<styleSheet xmlns="${NS}spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(s)]),
  ]);
}

function backupSheets() {
  const s = summary(), name = (t, id) => S[t].find(r => r.id === id)?.name ?? '', e = v => ({ eur: +Number(v).toFixed(2) }), byDay = (a, b) => a.day.localeCompare(b.day), ms = months();
  return [
    { name: T('Λογαριασμοί'), head: [T('Λογαριασμός'), T('Μετρητά'), T('Επενδύσεις'), T('Σύνολο')], rows: S.wealth_platforms.map(p => { const v = s.pos.filter(x => x.platform_id === p.id).reduce((n, x) => n + x.value, 0); return [p.name, e(p.cash), e(v), e(v + Number(p.cash))]; }) },
    { name: T('Επενδύσεις'), head: [T('Λογαριασμός'), T('Όνομα'), T('Σύμβολο'), T('Είδος'), T('Ποσότητα'), T('Τιμή'), T('Αξία'), T('Κόστος'), T('Κέρδος'), '%'],
      rows: s.pos.map(p => [name('wealth_platforms', p.platform_id), p.asset.name, p.asset.symbol, T(KINDS[p.asset.kind]), +p.qty.toFixed(8), p.priced ? e(p.asset.price) : '', e(p.value), e(p.cost), e(p.value - p.cost), p.cost > 0 ? { pct: p.value / p.cost - 1 } : '']) },
    { name: T('Κινήσεις'), head: [T('Ημερομηνία'), T('Είδος'), T('Όνομα'), T('Σύμβολο'), T('Λογαριασμός'), T('Ποσότητα'), T('Ποσό')],
      rows: [...S.wealth_trades].sort(byDay).map(t => [{ day: t.day }, T(t.side === 'buy' ? 'Αγορά' : 'Πώληση'), name('wealth_assets', t.asset_id), S.wealth_assets.find(a => a.id === t.asset_id)?.symbol, name('wealth_platforms', t.platform_id), Number(t.qty), e(t.total)]) },
    { name: T('Έσοδα και έξοδα'), head: [T('Ημερομηνία'), T('Είδος'), T('Κατηγορία'), T('Ποσό'), T('Λογαριασμός'), T('Σημείωση')],
      rows: [...S.wealth_entries].sort(byDay).map(r => [{ day: r.day }, T(r.kind === 'income' ? 'Έσοδο' : 'Έξοδο'), T(r.category), e(r.amount), name('wealth_platforms', r.platform_id), r.note]) },
    { name: T('Μεταφορές'), head: [T('Ημερομηνία'), T('Από'), T('Προς'), T('Ποσό'), T('Σημείωση')],
      rows: [...S.wealth_transfers].sort(byDay).map(r => [{ day: r.day }, name('wealth_platforms', r.from_id), name('wealth_platforms', r.to_id), e(r.amount), r.note]) },
    { name: T('Μήνες'), head: [T('Μήνας'), T('Σύνολο'), T('Αλλαγή'), T('Έβαλες'), T('Απόδοση')],
      rows: ms.map((m, i) => { const x = split(m, ms[i - 1]); return [m.m, e(m.total), i ? e(m.total - ms[i - 1].total) : '', x ? e(x.added) : '', x ? e(x.earned) : '']; }) },
  ];
}

async function exportExcel() {
  const file = new File([xlsx(backupSheets())], `periousia-${today()}.xlsx`, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  // Στο iPhone, μια εφαρμογή στην αρχική οθόνη δεν κατεβάζει αρχεία. Το μενού κοινοποίησης τα αποθηκεύει στα Αρχεία.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
