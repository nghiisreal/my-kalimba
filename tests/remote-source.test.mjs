import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fetchSourceFile,isFileLink,scoreLimit} from '../src/remote-source.ts';
import {newScore,readMIDI,writeMidi} from '../src/exchange.ts';
import {parseTab} from '../src/music.ts';

const url = 'https://files.example.net/download?sig=fixture';
const signal = () => new AbortController().signal;

test('liên kết trang nghe nhạc đi qua tra cứu, link HTTPS đi qua nhập tệp', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => assert.fail('Không tải trang nghe nhạc'));
  for (const link of ['https://youtu.be/abc','https://music.youtube.com/watch?v=abc','https://open.spotify.com/track/abc']) {
    assert.equal(isFileLink(link), false);
    await assert.rejects(fetchSourceFile(link, signal()), /link trang nghe nhạc/);
  }
  assert.equal(isFileLink(url), true);
  await assert.rejects(fetchSourceFile('http://example.net/sample.mp3', signal()), /HTTPS/);
  await assert.rejects(fetchSourceFile('https://user:pass@example.net/sample.mp3', signal()), /HTTPS/);
  assert.equal(fetch.mock.callCount(), 0);
});

test('đọc nốt từ link MIDI không có phần mở rộng theo Content-Type', async t => {
  const score = newScore('Mẫu từ URL', parseTab('C4 E4+G4:2'));
  const midi = await writeMidi(score).arrayBuffer();
  t.mock.method(globalThis, 'fetch', async (requestURL, options) => {
    assert.equal(requestURL.href, url);
    assert.equal(options.mode, 'cors');
    assert.equal(options.referrerPolicy, 'no-referrer');
    return new Response(midi, {headers:{'Content-Type':'audio/x-midi'}});
  });
  const {file,kind} = await fetchSourceFile(url, signal());
  assert.equal(kind,'score');
  assert.equal(file.name,'download.mid');
  const imported=readMIDI(await file.arrayBuffer(),file.name);
  assert.equal(imported.title,'Mẫu từ URL');
  assert.deepEqual(imported.events.map(e=>e.notes),[[60],[64,67]]);
});

test('chuyển URL âm thanh thành tệp và chặn HTML, playlist, lỗi CORS', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(new Uint8Array([1,2,3]), {headers:{'Content-Type':'audio/mpeg'}}));
  const {kind,file} = await fetchSourceFile('https://files.example.net/B%C3%A0i%20t%E1%BA%ADp.mp3', signal());
  assert.equal(kind,'audio');
  assert.equal(file.name,'Bài tập.mp3');
  assert.deepEqual([...new Uint8Array(await file.arrayBuffer())],[1,2,3]);
  fetch.mock.mockImplementation(async () => new Response('<html></html>', {headers:{'Content-Type':'text/html'}}));
  await assert.rejects(fetchSourceFile('https://files.example.net/page.mp3',signal()), /trang web/);
  fetch.mock.mockImplementation(async () => new Response('#EXTM3U', {headers:{'Content-Type':'application/vnd.apple.mpegurl'}}));
  await assert.rejects(fetchSourceFile('https://files.example.net/music.m3u8',signal()), /tệp âm thanh/);
  fetch.mock.mockImplementation(async () => {throw new TypeError('Failed to fetch');});
  await assert.rejects(fetchSourceFile(url,signal()), /CORS/);
});

test('giới hạn cả tải qua Content-Length và luồng, hủy được yêu cầu', async t => {
  const link='https://files.example.net/score.mid';
  const fetch=t.mock.method(globalThis,'fetch',async () => new Response(new Uint8Array([0]), {headers:{'Content-Length':String(scoreLimit+1)}}));
  await assert.rejects(fetchSourceFile(link,signal()), /6 MB/);
  fetch.mock.mockImplementation(async () => new Response(new Uint8Array(scoreLimit+1)));
  await assert.rejects(fetchSourceFile(link,signal()), /6 MB/);
  fetch.mock.mockImplementation(async (_url,{signal}) => {
    return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
  });
  const controller=new AbortController();
  const pending=fetchSourceFile(link,controller.signal);
  controller.abort();
  await assert.rejects(pending,{name:'AbortError'});
});
