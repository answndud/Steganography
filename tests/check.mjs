// Run with: node tests/check.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
new Function(script); // Syntax check only.

// Every id the script looks up exists exactly once.
const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
assert.equal(new Set(ids).size, ids.length, 'duplicate id');
for (const [, id] of script.matchAll(/\$\('([^']+)'\)/g)) assert.ok(ids.includes(id), `missing #${id}`);

const constants = script.slice(script.indexOf('const DELIMITER'), script.indexOf('// <stego-core>'));
const core = script.slice(script.indexOf('// <stego-core>'), script.indexOf('// </stego-core>'));
const app = new Function(`${constants}\n${core}\nreturn {
    encodeDataInImage, decodeDataFromImage, detectPayload, buildPayload, openPayload,
    getPayloadByteLength, getMaxPayloadBytes, countOpaquePixels, isWeakKey, readKeyText
};`)();

const createImage = (width = 60, height = 60) => {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < data.length; i += 1) data[i] = i % 4 === 3 ? (i % 52 === 3 ? 128 : 255) : (i * 7) % 256;
    return { data, width, height };
};

// Photos made by the previous version (tests/legacy-payloads.json holds its real output) still open.
const legacy = JSON.parse(fs.readFileSync(new URL('./legacy-payloads.json', import.meta.url), 'utf8'));
assert.equal(legacy.length, 4);
for (const { name, settings, payload, pixels } of legacy) {
    const image = { data: new Uint8ClampedArray(Buffer.from(pixels, 'base64')), width: 40, height: 40 };
    const found = app.detectPayload(image, settings.seed);
    assert.equal(found?.payload, payload, name);
    const opened = await app.openPayload(found.payload, ' key 1 ');
    assert.equal(opened.message, name === 'unencrypted' ? 'plain' : '이전 버전 메시지 🙂', name);
    // The pixel layout is unchanged, so previous versions can read new photos too.
    const again = { ...image, data: new Uint8ClampedArray(image.data) };
    app.encodeDataInImage(again, payload, settings);
    assert.deepEqual(again.data, image.data, name);
}

// Round trips over every supported setting.
const message = '내일 7시에 만나자\n두 번째 줄 🙂 "따옴표"';
for (const bitsPerChannel of [1, 2]) {
    for (const channels of [['r', 'g', 'b'], ['r', 'g'], ['r', 'b'], ['g', 'b'], ['r'], ['g'], ['b']]) {
        for (const randomize of [false, true]) {
            const settings = { bitsPerChannel, channels, randomize, seed: randomize ? '시드' : '' };
            const label = JSON.stringify(settings);
            const image = createImage();
            const payload = await app.buildPayload(message, '키 one', settings);
            assert.ok(payload.startsWith('STEGO2|E|'), label);
            assert.equal(new TextEncoder().encode(payload).length, app.getPayloadByteLength(message, settings), label);
            app.encodeDataInImage(image, payload, settings);
            assert.equal(app.detectPayload(image, settings.seed)?.payload, payload, label);
            if (randomize) assert.equal(app.detectPayload(image, ''), null, label);
        }
    }
}
assert.equal(app.detectPayload(createImage(), ''), null);

// Wrong or missing key.
const settings = { bitsPerChannel: 1, channels: ['r', 'g', 'b'], randomize: false, seed: '' };
const locked = await app.buildPayload(message, 'right', settings);
assert.equal((await app.openPayload(locked, 'right')).message, message);
await assert.rejects(app.openPayload(locked, 'wrong'), /열 수 없습니다/);
await assert.rejects(app.openPayload(locked, ''), /키를 입력/);

// Capacity: the advertised maximum fits and one byte more does not.
const image = createImage();
const max = app.getMaxPayloadBytes({ opaquePixels: app.countOpaquePixels(image.data) }, settings);
assert.equal(app.decodeDataFromImage(app.encodeDataInImage(createImage(), 'x'.repeat(max), settings), settings).length, max);
assert.throws(() => app.encodeDataInImage(createImage(), 'x'.repeat(max + 1), settings), /데이터가 너무 큽니다/);

// Key files keep spaces that belong to the key.
assert.equal(app.readKeyText(' key '), ' key ');
assert.equal(app.readKeyText('\uFEFF key \r\n'), ' key ');

for (const key of ['1234', 'password123456', 'passwordpassword', '1234567890123456789', 'aaaaaaaaaaaa']) assert.ok(app.isWeakKey(key), key);
for (const key of ['', '3f9a1c0be47d5528a6610f9e2b7c4d83', '노란 우산과 새벽 기차역']) assert.ok(!app.isWeakKey(key), key);

console.log('All checks passed.');
