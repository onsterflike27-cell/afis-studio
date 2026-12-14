/**
 * Çökme izi (breadcrumb) günlüğü — native çökmelerde bile kanıt bırakır.
 * Her adım dosyaya yazılır; uygulama kapanırsa bir sonraki açılışta
 * son kayıtlı adımlar ana ekranda gösterilir.
 *
 * Tamamen sessiz çalışır: hiçbir hatada uygulamayı etkilemez.
 */

type FSModule = {
  documentDirectory: string | null;
  writeAsStringAsync: (uri: string, contents: string) => Promise<void>;
  readAsStringAsync: (uri: string) => Promise<string>;
  deleteAsync: (uri: string) => Promise<void>;
};

const FILE_NAME = 'afis-crash-log.txt';
const MAX_LINES = 120;

const buffer: string[] = [];
let previousLog: string | null = null;
let previousLoaded: Promise<void> | null = null;

function stamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function getLegacyFS(): FSModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('expo-file-system/legacy') as Partial<FSModule>;
    if (fs && typeof fs.writeAsStringAsync === 'function' && fs.documentDirectory) {
      return fs as FSModule;
    }
  } catch {
    // yok
  }
  return null;
}

function fileUri(): string | null {
  const fs = getLegacyFS();
  return fs?.documentDirectory ? fs.documentDirectory + FILE_NAME : null;
}

function flush(): void {
  try {
    const uri = fileUri();
    const fs = getLegacyFS();
    if (!uri || !fs) return;
    fs.writeAsStringAsync(uri, buffer.join('\n')).catch(() => undefined);
  } catch {
    // sessiz
  }
}

function loadPrevious(): Promise<void> {
  if (previousLoaded) return previousLoaded;
  previousLoaded = (async () => {
    try {
      const uri = fileUri();
      const fs = getLegacyFS();
      if (!uri || !fs) return;
      const text = await fs.readAsStringAsync(uri);
      previousLog = text.length > 0 ? text : null;
    } catch {
      previousLog = null;
    }
  })();
  return previousLoaded;
}

/** Yeni bir adım kaydeder (ateşle-unut). */
export function logStep(tag: string): void {
  try {
    buffer.push(`${stamp()} ${tag}`);
    if (buffer.length > MAX_LINES) buffer.shift();
    if (!previousLoaded) {
      // ilk adımda önceki oturumun izlerini kurtar, sonra üzerine yaz
      loadPrevious().then(flush).catch(() => undefined);
    } else {
      flush();
    }
  } catch {
    // sessiz
  }
}

/** Önceki oturumun izleri (uygulama kapanmışsa son satırlar = kapanma noktası). */
export function getPreviousLog(): string | null {
  return previousLog;
}

export function clearPreviousLog(): void {
  previousLog = null;
}
