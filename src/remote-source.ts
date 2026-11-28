export const audioLimit = 36 * 1024 * 1024;
export const scoreLimit = 6 * 1024 * 1024;

export const isMusicPage = (url: URL) => /(^|\.)(youtube\.com|youtu\.be|spotify\.com|apple\.com)$/.test(url.hostname);

function sourceURL(raw: string) {
  try {
    const url = new URL(raw.trim());
    if (url.protocol === 'https:' && !url.username && !url.password) return url;
  } catch {
    // Invalid URLs are handled by the import form.
  }
  return undefined;
}

export function isFileLink(raw: string) {
  const url = sourceURL(raw);
  return !!url && !isMusicPage(url);
}

const midiTypes = ['audio/midi', 'audio/mid', 'audio/x-midi', 'application/x-midi'];
const xmlTypes = ['application/xml', 'text/xml', 'application/vnd.recordare.musicxml+xml'];

function describeFile(url: URL, type: string) {
  const basename = url.pathname.split('/').at(-1) || 'Bản nhạc';
  let name = basename;
  try { name = decodeURIComponent(basename); } catch { /* Keep the original path segment. */ }
  name = name.replace(/[\x00-\x1f\x7f/\\]/g, '-').slice(-180);
  const midi = /\.midi?$/i.test(name);
  const xml = /\.(musicxml|xml)$/i.test(name);
  if (midi || midiTypes.includes(type)) {
    return {kind:'score' as const, name:midi ? name : name+'.mid', type:'audio/midi'};
  }
  if (xml || xmlTypes.includes(type)) {
    return {kind:'score' as const, name:xml ? name : name+'.musicxml', type:'application/xml'};
  }
  if (/mpegurl|scpls/.test(type) || /\.(m3u8?|mpd|pls)$/i.test(name)) return;
  if (type.startsWith('audio/') || /\.(mp3|wav|m4a|aac|ogg|opus|flac|webm)$/i.test(name)) {
    return {kind:'audio' as const, name, type:type.startsWith('audio/') ? type : 'application/octet-stream'};
  }
}

export async function fetchSourceFile(raw: string, caller: AbortSignal) {
  const url = sourceURL(raw);
  if (!url) throw Error('Nhập liên kết HTTPS trực tiếp đến tệp âm thanh, MIDI hoặc MusicXML.');
  if (isMusicPage(url)) throw Error('Đây là link trang nghe nhạc. Hãy dán link trực tiếp đến tệp âm thanh, MIDI, MusicXML hoặc chọn tệp đã có.');
  const timeout = AbortSignal.timeout(60_000);
  const signal = AbortSignal.any([caller, timeout]);
  try {
    const res = await fetch(url, {
      mode:'cors', credentials:'same-origin', referrerPolicy:'no-referrer', cache:'no-store', signal
    }).catch(error => {
      signal.throwIfAborted();
      if (error instanceof TypeError) throw Error('Trình duyệt chưa tải được tệp từ nguồn này. Hãy kiểm tra liên kết và quyền CORS, hoặc chọn tệp từ máy.');
      throw error;
    });
    try {
      if (!res.ok) throw Error('Nguồn trả HTTP ' + res.status + '. Hãy thử một link tệp có quyền truy cập hoặc chọn tệp từ máy.');
      const finalURL = res.url ? sourceURL(res.url) : url;
      const mime = (res.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
      if (!finalURL || isMusicPage(finalURL) || /html/.test(mime)) throw Error('Link mở một trang web. Hãy dùng URL trỏ trực tiếp đến tệp cần nhập.');
      const info = describeFile(finalURL, mime) ?? describeFile(url, mime);
      if (!info) throw Error('Cần link tới tệp âm thanh, MIDI hoặc MusicXML. Nếu đang ở trang chia sẻ, hãy lấy link tải tệp hoặc chọn tệp từ máy.');
      const limit = info.kind === 'audio' ? audioLimit : scoreLimit;
      const tooLarge = () => Error('Tệp vượt quá ' + (limit / 1024 / 1024) + ' MB.');
      if (Number(res.headers.get('Content-Length')) > limit) throw tooLarge();
      if (!res.body) throw Error('Nguồn không trả nội dung tệp.');
      const reader = res.body.getReader();
      const chunks: BlobPart[] = [];
      let size = 0;
      try {
        for (;;) {
          const {done, value} = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > limit) {
            void reader.cancel().catch(() => {});
            throw tooLarge();
          }
          chunks.push(value);
        }
      } finally {
        reader.releaseLock();
      }
      signal.throwIfAborted();
      if (!size) throw Error('Tệp ở liên kết này đang rỗng.');
      return {kind:info.kind, file:new File(chunks, info.name, {type:info.type})};
    } finally {
      if (!res.bodyUsed) void res.body?.cancel().catch(() => {});
    }
  } catch (error) {
    if (!caller.aborted && timeout.aborted) throw Error('Tải tệp quá thời gian chờ. Thử lại hoặc chọn tệp từ máy.');
    throw error;
  }
}
