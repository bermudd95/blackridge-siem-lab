/**
 * Minimal browser-side .docx builder (ZIP store + OOXML).
 * No external dependency — suitable for client downloads.
 */

function crc32(buf: Uint8Array): number {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]!;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function u16(n: number): Uint8Array {
  const b = new Uint8Array(2);
  new DataView(b.buffer).setUint16(0, n, true);
  return b;
}

function u32(n: number): Uint8Array {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, n, true);
  return b;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const len = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

function zipStore(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const local: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const enc = new TextEncoder();

  for (const f of files) {
    const nameBytes = enc.encode(f.name);
    const crc = crc32(f.data);
    const localHeader = concat([
      u32(0x04034b50),
      u16(20),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(crc),
      u32(f.data.length),
      u32(f.data.length),
      u16(nameBytes.length),
      u16(0),
      nameBytes,
      f.data,
    ]);
    local.push(localHeader);

    const centralHeader = concat([
      u32(0x02014b50),
      u16(20),
      u16(20),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(crc),
      u32(f.data.length),
      u32(f.data.length),
      u16(nameBytes.length),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(0),
      u32(offset),
      nameBytes,
    ]);
    central.push(centralHeader);
    offset += localHeader.length;
  }

  const centralDir = concat(central);
  const end = concat([
    u32(0x06054b50),
    u16(0),
    u16(0),
    u16(files.length),
    u16(files.length),
    u32(centralDir.length),
    u32(offset),
    u16(0),
  ]);

  return concat([...local, centralDir, end]);
}

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export type DocParagraph =
  | { type: "heading"; level: 1 | 2 | 3; text: string }
  | { type: "body"; text: string; bold?: boolean; muted?: boolean }
  | { type: "bullet"; text: string }
  | { type: "spacer" };

export type DocSpec = {
  title: string;
  company: string;
  subtitle?: string;
  paragraphs: DocParagraph[];
};

function paragraphXml(p: DocParagraph): string {
  if (p.type === "spacer") {
    return `<w:p><w:pPr><w:spacing w:after="120"/></w:pPr></w:p>`;
  }
  if (p.type === "heading") {
    const size = p.level === 1 ? 32 : p.level === 2 ? 26 : 22;
    const after = p.level === 1 ? 200 : 120;
    return `<w:p>
      <w:pPr><w:spacing w:before="200" w:after="${after}"/></w:pPr>
      <w:r><w:rPr><w:b/><w:sz w:val="${size}"/><w:color w:val="1A2332"/></w:rPr>
      <w:t xml:space="preserve">${xmlEscape(p.text)}</w:t></w:r>
    </w:p>`;
  }
  if (p.type === "bullet") {
    return `<w:p>
      <w:pPr>
        <w:ind w:left="360"/>
        <w:spacing w:after="60"/>
      </w:pPr>
      <w:r><w:t xml:space="preserve">• ${xmlEscape(p.text)}</w:t></w:r>
    </w:p>`;
  }
  const bold = p.bold ? "<w:b/>" : "";
  const color = p.muted ? '<w:color w:val="5C6B7A"/>' : '<w:color w:val="1A2332"/>';
  return `<w:p>
    <w:pPr><w:spacing w:after="80"/></w:pPr>
    <w:r><w:rPr>${bold}${color}<w:sz w:val="20"/></w:rPr>
    <w:t xml:space="preserve">${xmlEscape(p.text)}</w:t></w:r>
  </w:p>`;
}

/** Build a .docx Blob from a simple document spec. */
export function buildDocx(spec: DocSpec): Blob {
  const enc = new TextEncoder();
  const headerBlock = `
    <w:p>
      <w:pPr><w:spacing w:after="40"/></w:pPr>
      <w:r><w:rPr><w:b/><w:sz w:val="28"/><w:color w:val="0B1F33"/></w:rPr>
      <w:t>${xmlEscape(spec.company.toUpperCase())}</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:spacing w:after="40"/></w:pPr>
      <w:r><w:rPr><w:sz w:val="18"/><w:color w:val="5C6B7A"/></w:rPr>
      <w:t>Security Operations · Investigation Report</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr>
        <w:pBdr><w:bottom w:val="single" w:sz="12" w:space="8" w:color="C45C4A"/></w:pBdr>
        <w:spacing w:after="240"/>
      </w:pPr>
      <w:r><w:rPr><w:sz w:val="16"/><w:color w:val="8B939E"/></w:rPr>
      <w:t>Blackridge SIEM Lab · Controlled training environment</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:spacing w:after="200"/></w:pPr>
      <w:r><w:rPr><w:b/><w:sz w:val="36"/><w:color w:val="0B1F33"/></w:rPr>
      <w:t>${xmlEscape(spec.title)}</w:t></w:r>
    </w:p>
    ${spec.subtitle ? `<w:p><w:pPr><w:spacing w:after="200"/></w:pPr><w:r><w:rPr><w:sz w:val="20"/><w:color w:val="5C6B7A"/></w:rPr><w:t>${xmlEscape(spec.subtitle)}</w:t></w:r></w:p>` : ""}
  `;

  const body = spec.paragraphs.map(paragraphXml).join("\n");

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${headerBlock}
    ${body}
    <w:sectPr>
      <w:pgSz w:w="12240" w:h="15840"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`;

  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`;

  const now = new Date().toISOString();
  const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"
  xmlns:dc="http://purl.org/dc/elements/1.1/"
  xmlns:dcterms="http://purl.org/dc/terms/"
  xmlns:dcmitype="http://purl.org/dc/dcmitype/"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${xmlEscape(spec.title)}</dc:title>
  <dc:creator>Blackridge SIEM Lab</dc:creator>
  <cp:lastModifiedBy>Blackridge SIEM Lab</cp:lastModifiedBy>
  <dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified>
</cp:coreProperties>`;

  const bytes = zipStore([
    { name: "[Content_Types].xml", data: enc.encode(contentTypes) },
    { name: "_rels/.rels", data: enc.encode(rels) },
    { name: "word/document.xml", data: enc.encode(documentXml) },
    { name: "word/_rels/document.xml.rels", data: enc.encode(docRels) },
    { name: "docProps/core.xml", data: enc.encode(core) },
  ]);

  return new Blob([bytes], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
