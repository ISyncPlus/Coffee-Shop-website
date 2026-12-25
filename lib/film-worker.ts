/* Runs in a background thread: decodes the film's frames and keeps each one as a JPEG, so the page never stutters. */
export type ToWorker = { config: VideoDecoderConfig; width: number; height: number } | Piece | { end: true };
export type FromWorker = { show: number; blob: Blob } | { failed: string };
type Piece = { data: Uint8Array; key: boolean; show: number };

const thread = self as unknown as { onmessage: (event: MessageEvent<ToWorker>) => void; postMessage: (message: FromWorker) => void };
/** Pictures being saved at once. Each is 6 MB until it's a JPEG, so this keeps phones from running out of memory. */
const AT_ONCE = 5;
const waiting: Piece[] = []; let decoder: VideoDecoder | undefined, saving = 0, ending = false, timer = 0;
const fail = (error: unknown) => thread.postMessage({ failed: String(error) });

function feed() {
  clearTimeout(timer); if (!decoder || decoder.state !== 'configured') return;
  while (waiting.length && saving < AT_ONCE && decoder.decodeQueueSize < AT_ONCE) { const { data, key, show } = waiting.shift()!; decoder.decode(new EncodedVideoChunk({ type: key ? 'key' : 'delta', timestamp: show * 1000, data })); }
  if (waiting.length) timer = self.setTimeout(feed, 8); else if (ending) { ending = false; decoder.flush().catch(fail); }
}

thread.onmessage = ({ data: message }) => {
  try {
    if ('config' in message) {
      const { width, height } = message, canvas = new OffscreenCanvas(width, height), g = canvas.getContext('2d', { alpha: false })!;
      decoder = new VideoDecoder({
        output: frame => {
          const show = Math.round(frame.timestamp / 1000); g.drawImage(frame, 0, 0, width, height); frame.close(); saving++;
          canvas.convertToBlob({ type: 'image/jpeg', quality: .9 }).then(blob => { saving--; thread.postMessage({ show, blob }); feed(); }, fail);
        }, error: fail,
      });
      decoder.configure(message.config);
    } else { if ('data' in message) waiting.push(message); else ending = true; feed(); }
  } catch (error) { fail(error); }
};
