/**
 * Lecture minimale d'un fichier Excel (.xlsx) : un .xlsx est une archive zip de fichiers XML.
 * Renvoie chaque feuille sous forme de tableau de lignes (texte des cellules), sans dépendance externe.
 */
import { inflateRawSync } from 'node:zlib';

/** Fichiers de l'archive zip (lus dans le répertoire central) */
function unzip(buf: Buffer): Map<string, Buffer> {
  const out = new Map<string, Buffer>();
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('fichier xlsx illisible (archive zip invalide)');
  const n = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let k = 0; k < n; k++) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28), extraLen = buf.readUInt16LE(p + 30), commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42), name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + size);
    out.set(name, method === 8 ? inflateRawSync(raw) : Buffer.from(raw));
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

const unxml = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&');
const colIndex = (ref: string) => { let c = 0; for (const ch of ref.replace(/\d+/g, '')) c = c * 26 + ch.charCodeAt(0) - 64; return c - 1; };

/** Feuilles du classeur : nom → lignes → cellules (texte brut, vide si la cellule n'existe pas) */
export function readXlsx(buf: Buffer): Map<string, string[][]> {
  const files = unzip(buf), text = (f: string) => files.get(f)?.toString('utf8') ?? '';
  const shared = [...text('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => unxml([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join('')));
  const rels = new Map([...text('xl/_rels/workbook.xml.rels').matchAll(/<Relationship [^>]*>/g)].map((m) => [/Id="([^"]+)"/.exec(m[0])![1], /Target="([^"]+)"/.exec(m[0])![1]]));
  const sheets = new Map<string, string[][]>();
  for (const m of text('xl/workbook.xml').matchAll(/<sheet [^>]*>/g)) {
    const name = unxml(/name="([^"]*)"/.exec(m[0])![1]), rid = /r:id="([^"]+)"/.exec(m[0])![1];
    const target = rels.get(rid)!.replace(/^\/?xl\//, '').replace(/^\//, '');
    const rows: string[][] = [];
    for (const r of text('xl/' + target).matchAll(/<row [^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const ri = Number(/ r="(\d+)"/.exec(r[0])?.[1] ?? rows.length + 1) - 1, cells: string[] = [];
      for (const c of (r[1] ?? '').matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = /r="([A-Z]+\d+)"/.exec(c[1])?.[1], t = /t="(\w+)"/.exec(c[1])?.[1], body = c[2] ?? '';
        const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? /<t[^>]*>([\s\S]*?)<\/t>/.exec(body)?.[1] ?? '';
        cells[ref ? colIndex(ref) : cells.length] = t === 's' ? shared[Number(v)] ?? '' : unxml(v);
      }
      rows[ri] = Array.from(cells, (x) => x ?? '');
    }
    sheets.set(name, Array.from(rows, (x) => x ?? []));
  }
  return sheets;
}

/** Date Excel (nombre de jours depuis le 30/12/1899) → AAAA-MM */
export const excelMonth = (serial: number) => new Date(Date.UTC(1899, 11, 30) + serial * 86400000).toISOString().slice(0, 7);
