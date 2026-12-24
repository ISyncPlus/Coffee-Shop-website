/* Reads just enough of an MP4 to find each video frame inside it, so the film can be decoded while it downloads. */
export type Mp4 = {
  config: { codec: string; codedWidth: number; codedHeight: number; description: Uint8Array };
  /** In file order. `show` is the frame's place when played. */
  samples: { start: number; end: number; key: boolean; show: number }[];
  /** Frames can depend on later ones, so the film must be decoded in one piece. */
  reordered: boolean;
};

const NESTED = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl']);

/** Null until the file's index has arrived. Throws if this isn't a film it understands (H.264 video). */
export function readMp4(bytes: Uint8Array, received: number): Mp4 | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, received), name = (at: number) => String.fromCharCode(view.getUint8(at + 4), view.getUint8(at + 5), view.getUint8(at + 6), view.getUint8(at + 7));
  let at = 0;
  while (at + 16 <= received) {   // find the index box, `moov`, at the top level
    let size = view.getUint32(at); if (size === 1) size = Number(view.getBigUint64(at + 8)); if (size < 8) throw new Error('Not a readable MP4.');
    if (name(at) === 'moov') return at + size <= received ? readIndex(at + 8, at + size) : null;
    at += size;
  }
  return null;

  function readIndex(start: number, end: number): Mp4 {
    const tracks: Record<string, number>[] = []; let track: Record<string, number> = {};
    const walk = (from: number, to: number) => {
      for (let p = from; p + 8 <= to;) { const size = view.getUint32(p), box = name(p); if (size < 8) break; if (box === 'trak') tracks.push(track = {}); if (NESTED.has(box)) walk(p + 8, p + size); else track[box] ??= p; p += size; }
    };
    walk(start, end);
    const video = tracks.find(t => t.vmhd && t.stsd && t.stsz && t.stsc && (t.stco || t.co64)); if (!video) throw new Error('No video in this file.');
    const table = (box: number, skip: number) => (i: number) => view.getUint32(box + skip + i * 4);

    const entry = video.stsd + 16; if (!/^avc[13]$/.test(name(entry))) throw new Error('Only H.264 film can be read this way.');
    const codedWidth = view.getUint16(entry + 32), codedHeight = view.getUint16(entry + 34); let avcC = entry + 86;
    while (name(avcC) !== 'avcC') { avcC += view.getUint32(avcC); if (avcC + 8 > end) throw new Error('Missing decoder settings.'); }
    const description = bytes.slice(avcC + 8, avcC + view.getUint32(avcC)), codec = `avc1.${[...description.subarray(1, 4)].map(b => b.toString(16).padStart(2, '0')).join('')}`;

    const count = view.getUint32(video.stsz + 16), fixed = view.getUint32(video.stsz + 12), size = table(video.stsz, 20), run = table(video.stsc, 16), runs = view.getUint32(video.stsc + 12);
    const chunks = view.getUint32((video.stco || video.co64) + 12), chunkAt = (i: number) => (video.stco ? view.getUint32(video.stco + 16 + i * 4) : Number(view.getBigUint64(video.co64 + 16 + i * 8)));
    const keys = video.stss ? new Set(Array.from({ length: view.getUint32(video.stss + 12) }, (_, i) => view.getUint32(video.stss + 16 + i * 4) - 1)) : null;
    const samples: Mp4['samples'] = [];
    for (let chunk = 0, r = 0; chunk < chunks; chunk++) {
      while (r + 1 < runs && run((r + 1) * 3) <= chunk + 1) r++;
      let from = chunkAt(chunk);
      for (let n = run(r * 3 + 1); n > 0 && samples.length < count; n--) { const i = samples.length, to = from + (fixed || size(i)); samples.push({ start: from, end: to, key: !keys || keys.has(i), show: i }); from = to; }
    }
    if (video.ctts) {   // stored out of order: work out when each frame is shown
      const each = (box: number, get: (p: number) => number) => { const out: number[] = []; for (let i = 0, p = box + 16; i < view.getUint32(box + 12); i++, p += 8) for (let n = view.getUint32(p); n > 0; n--) out.push(get(p + 4)); return out; };
      let clock = 0; const late = each(video.ctts, p => view.getInt32(p)), shown = each(video.stts, p => view.getUint32(p)).map((d, i) => { const t = clock + (late[i] ?? 0); clock += d; return t; });
      [...samples.keys()].sort((a, b) => shown[a] - shown[b]).forEach((i, order) => { samples[i].show = order; });
    }
    return { config: { codec, codedWidth, codedHeight, description }, samples, reordered: Boolean(video.ctts) };
  }
}
