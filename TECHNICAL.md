# 🔐 Steganography Vault - 기술 문서

이 문서는 웹 기반 이미지 스테가노그래피 도구의 구현 원리와 기술적 세부사항을 심층적으로 설명합니다. LSB(Least Significant Bit) 스테가노그래피 알고리즘, Web Crypto(PBKDF2-SHA256 + AES-256-GCM) 암호화, Canvas API를 활용한 픽셀 조작 등 핵심 기술들을 다룹니다.

---

## 📚 목차

1. [스테가노그래피 이론](#1-스테가노그래피-이론)
2. [LSB 알고리즘 상세](#2-lsb-알고리즘-상세)
3. [이진 데이터 표현](#3-이진-데이터-표현)
4. [암호화 (PBKDF2 + AES-256-GCM)](#4-암호화-pbkdf2--aes-256-gcm)
5. [Canvas API 픽셀 조작](#5-canvas-api-픽셀-조작)
6. [데이터 인코딩 프로토콜](#6-데이터-인코딩-프로토콜)
7. [디코딩 프로세스](#7-디코딩-프로세스)
8. [보안 분석](#8-보안-분석)
9. [성능 최적화](#9-성능-최적화)
10. [한계점 및 개선 방향](#10-한계점-및-개선-방향)

---

## 1. 스테가노그래피 이론

### 1.1 스테가노그래피란?

**스테가노그래피(Steganography)**는 그리스어로 "덮여진 글쓰기(covered writing)"를 의미하며, 비밀 메시지의 **존재 자체**를 숨기는 기술입니다. 암호화(Cryptography)와의 핵심 차이점:

| 구분 | 암호화 (Cryptography) | 스테가노그래피 (Steganography) |
|------|----------------------|-------------------------------|
| **목적** | 메시지 내용을 읽을 수 없게 함 | 메시지 존재 자체를 숨김 |
| **가시성** | 암호문이 보임 | 캐리어 미디어만 보임 |
| **의심 가능성** | 암호화된 것이 명확 | 일반 파일로 보임 |
| **공격 대상** | 암호 해독 시도 | 숨겨진 데이터 탐지 시도 |

### 1.2 이미지 스테가노그래피의 원리

디지털 이미지는 픽셀의 2차원 배열로 구성됩니다. 각 픽셀은 색상 값을 가지며, 이 값들의 미세한 변경은 **인간의 시각 시스템(HVS, Human Visual System)**으로는 감지할 수 없습니다.

```
원본 이미지        스테가노 이미지
[픽셀1][픽셀2]     [픽셀1'][픽셀2']
[픽셀3][픽셀4]  →  [픽셀3'][픽셀4']

RGB(128, 64, 255) → RGB(129, 64, 254)
육안으로는 동일하게 보임
```

### 1.3 캐리어, 페이로드, 스테고

스테가노그래피의 세 가지 핵심 요소:

1. **캐리어(Carrier/Cover)**: 비밀 데이터를 숨기는 호스트 미디어 (이미지)
2. **페이로드(Payload)**: 숨기려는 비밀 메시지
3. **스테고(Stego)**: 페이로드가 삽입된 결과물

```
Cover Image + Secret Message = Stego Image
    (캐리어)     (페이로드)      (스테고)
```

---

## 2. LSB 알고리즘 상세

### 2.1 LSB(Least Significant Bit) 개념

디지털 이미지의 각 픽셀 채널(R, G, B)은 8비트(0-255)로 표현됩니다. LSB는 이 8비트 중 **가장 오른쪽 비트(최하위 비트)**를 의미합니다.

```
십진수 128의 이진 표현:
┌───┬───┬───┬───┬───┬───┬───┬───┐
│ 1 │ 0 │ 0 │ 0 │ 0 │ 0 │ 0 │ 0 │
└───┴───┴───┴───┴───┴───┴───┴───┘
  ↑                           ↑
 MSB                         LSB
(128)                        (1)
```

### 2.2 LSB 변경의 영향

LSB를 변경하면 값이 최대 ±1만 변합니다:

| 원본 값 | 원본 이진 | 변경 후 이진 | 변경 후 값 | 차이 |
|---------|-----------|--------------|------------|------|
| 128 | 10000000 | 10000001 | 129 | +1 |
| 255 | 11111111 | 11111110 | 254 | -1 |
| 100 | 01100100 | 01100101 | 101 | +1 |

**색상 차이 시각화**:
```
원본 RGB(128, 64, 200)     ████████
변경 RGB(129, 65, 201)     ████████
                          ↑ 구분 불가능
```

### 2.3 LSB 삽입 알고리즘

```javascript
/**
 * LSB 삽입의 핵심 연산
 * 
 * 비트 연산 설명:
 * - AND 0xFE (11111110): LSB를 0으로 클리어
 * - OR bit: 원하는 비트값(0 또는 1)을 LSB에 설정
 */
function setLSB(pixelValue, bit) {
    return (pixelValue & 0xFE) | bit;
}

// 예시
// 원본: 128 (10000000)
// bit: 1
// 결과: (10000000 & 11111110) | 1 = 10000000 | 1 = 10000001 = 129
```

### 2.4 비트 연산 상세

#### AND 연산 (& 0xFE)
```
  10000111  (135)
& 11111110  (0xFE = 254)
──────────
  10000110  (134) ← LSB가 0으로 클리어됨
```

#### OR 연산 (| bit)
```
  10000110  (134)  ← LSB 클리어된 상태
| 00000001  (1)    ← 삽입할 비트
──────────
  10000111  (135)  ← 비트 1이 LSB에 삽입됨
```

### 2.5 구현 코드

실제 구현(`index.html`의 `encodeDataInImage`)은 비트 문자열 대신 바이트 배열을 사용하고, 슬롯(데이터를 싣는 채널 바이트) 순서를 `createSlotIterator`가 정합니다.

```javascript
function encodeDataInImage(imageData, data, settings) {
    const pixels = imageData.data;  // Uint8ClampedArray [R,G,B,A,R,G,B,A,...]
    const body = new TextEncoder().encode(data + DELIMITER);

    // 프레임 = [32비트 빅엔디언 비트 길이][UTF-8(data + DELIMITER)]
    const frame = new Uint8Array(4 + body.length);
    new DataView(frame.buffer).setUint32(0, body.length * 8);
    frame.set(body, 4);

    const slots = createSlotIterator(pixels, settings);   // 불투명 픽셀의 선택 채널만
    const totalBits = frame.length * 8;
    if (totalBits > slots.total * settings.bitsPerChannel) {
        throw new Error('데이터가 너무 큽니다.');          // 화면에 표시한 용량과 같은 기준
    }

    const mask = (1 << settings.bitsPerChannel) - 1;
    for (let bit = 0; bit < totalBits; bit += settings.bitsPerChannel) {
        const value = /* frame에서 MSB부터 bitsPerChannel 비트 */;
        const index = slots.next();
        pixels[index] = (pixels[index] & ~mask) | value;
    }
    return imageData;
}
```

- **순차 모드**: 픽셀을 앞에서부터 지연(lazy) 순회하므로 메시지 크기만큼만 읽고 씁니다(전체 인덱스 배열을 만들지 않음).
- **랜덤 모드**: 사용 가능한 모든 슬롯을 `Uint32Array`에 담아 시드(FNV-1a 해시 → mulberry32 PRNG) 기반 Fisher–Yates로 섞습니다. 완전히 불투명한 이미지에서는 v1과 같은 순서이므로 이전 이미지도 그대로 읽힙니다.

### 2.6 Alpha 채널과 투명 픽셀

```javascript
// ImageData.data 구조: [R, G, B, A, R, G, B, A, ...]
//                       0  1  2  3  4  5  6  7  ...
```

- Alpha 채널 자체에는 데이터를 넣지 않습니다.
- **alpha가 255가 아닌 픽셀(투명·반투명)은 건너뜁니다.** Canvas는 픽셀을 premultiplied alpha로 저장하므로, 투명 픽셀의 RGB는 0이 되고 반투명 픽셀의 RGB는 반올림으로 LSB가 바뀝니다. 이전 버전은 모든 픽셀에 썼기 때문에 투명 영역이 있는 PNG에서 헤더가 깨졌습니다.
- 인코딩·디코딩·용량 계산 모두 같은 규칙(불투명 픽셀만)을 사용합니다.

---

## 3. 이진 데이터 표현

### 3.1 문자열 → 이진 변환

JavaScript에서 문자열을 이진 데이터로 변환하는 과정:

```javascript
/**
 * 문자열을 UTF-8 이진 표현으로 변환
 * 
 * UTF-8 인코딩 규칙:
 * - ASCII (0-127): 1바이트
 * - 한글, 이모지 등: 2-4바이트
 */
function stringToBinary(str) {
    const encoder = new TextEncoder();  // UTF-8 인코더
    const bytes = encoder.encode(str);  // Uint8Array
    
    let binary = '';
    for (const byte of bytes) {
        // 각 바이트를 8비트 이진 문자열로 변환
        binary += byte.toString(2).padStart(8, '0');
    }
    return binary;
}

// 예시: "Hi" → UTF-8 바이트 [72, 105] → "0100100001101001"
// 예시: "안" → UTF-8 바이트 [236, 149, 136] → "111011001001010110001000"
```

### 3.2 이진 → 문자열 변환

```javascript
/**
 * 이진 문자열을 원본 텍스트로 복원
 */
function binaryToString(binary) {
    const bytes = [];
    
    // 8비트씩 분할하여 바이트 배열 생성
    for (let i = 0; i < binary.length; i += 8) {
        const byte = binary.slice(i, i + 8);
        if (byte.length === 8) {
            bytes.push(parseInt(byte, 2));
        }
    }
    
    const decoder = new TextDecoder();  // UTF-8 디코더
    return decoder.decode(new Uint8Array(bytes));
}
```

### 3.3 UTF-8 인코딩 상세

```
문자 'A' (ASCII):
코드포인트: U+0041 (65)
UTF-8:     01000001 (1바이트)

문자 '한':
코드포인트: U+D55C (54620)
UTF-8:     11101101 10010101 10011100 (3바이트)

문자 '😀':
코드포인트: U+1F600 (128512)
UTF-8:     11110000 10011111 10011000 10000000 (4바이트)
```

---

## 4. 암호화 (PBKDF2 + AES-256-GCM)

### 4.1 개요

키(비밀번호)를 입력하면 브라우저 내장 **Web Crypto API**로 암호화합니다. 외부 라이브러리는 사용하지 않습니다.

| 항목 | 값 |
|------|-----|
| 키 파생 | PBKDF2-HMAC-SHA256, **600,000회**, 랜덤 salt 16바이트 |
| 암호 | AES-256-GCM (인증 암호화: 변조·잘못된 키를 태그 검증으로 탐지) |
| IV | 랜덤 12바이트 (매 암호화마다 새로 생성) |
| AAD | 문자열 `STEGO2|E|` |
| 암호화 대상 | 메시지 **와** 설정 메타데이터(JSON) 전체 |

키를 비워 두면 암호화하지 않고 저장합니다(이미지를 가진 누구나 읽을 수 있음). UI에서 경고합니다.

### 4.2 구현

```javascript
async function deriveAesKey(password, salt) {
    const baseKey = await crypto.subtle.importKey(
        'raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
        baseKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function encryptText(plainText, password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveAesKey(password, salt);
    const cipher = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode('STEGO2|E|') },
        key, new TextEncoder().encode(plainText));
    return base64(salt || iv || cipher);   // cipher 끝 16바이트가 GCM 인증 태그
}
```

복호화는 같은 salt/IV로 키를 다시 파생한 뒤 `crypto.subtle.decrypt`를 호출합니다. 키가 틀리거나 데이터가 1비트라도 바뀌면 태그 검증이 실패해 "복호화 실패" 오류가 납니다.

> Web Crypto는 보안 컨텍스트(HTTPS, `localhost`)에서만 사용할 수 있습니다.

### 4.3 이전 형식(v1) 호환

이전 버전은 `CryptoJS.AES.encrypt(text, passphrase)`를 사용했습니다. 이는 PBKDF2가 아니라 OpenSSL 호환 **EVP_BytesToKey(MD5, 1회 반복)** 로 키/IV를 만들고 **AES-256-CBC**(PKCS#7, MAC 없음)로 암호화하는 방식이라, 비밀번호 대입 공격에 약하고 무결성 검증이 없습니다.

- 새로 만드는 이미지는 항상 v2 형식을 사용합니다.
- 페이로드가 v1 형식(`STEGO1|...` 또는 `U2FsdGVkX1...`)일 때만 CryptoJS 4.2.0을 cdnjs에서 **지연 로드**(SRI 무결성 검사 포함)해 복호화합니다. 그 외에는 외부 스크립트를 불러오지 않습니다.

### 4.4 암호화 강도에 대한 현실적인 설명

AES-256 자체를 무차별 대입하는 것은 불가능에 가깝지만, 실제 공격은 **비밀번호 추측**입니다. PBKDF2 600,000회는 추측 1회의 비용을 높일 뿐, 약한 비밀번호를 안전하게 만들어 주지는 않습니다. "생성" 버튼의 128비트 랜덤 키나 충분히 긴 패스프레이즈를 사용하세요.

---

## 5. Canvas API 픽셀 조작

### 5.1 Canvas 2D Context 설정

```javascript
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d', { 
    willReadFrequently: true  // 픽셀 읽기 최적화 힌트
});
```

### 5.2 이미지 로딩 및 픽셀 데이터 추출

```javascript
/**
 * 이미지를 Canvas에 그리고 픽셀 데이터 추출
 */
function loadImageData(image) {
    // Canvas 크기를 이미지에 맞추고(크기 설정 시 초기화) 명시적으로 비움
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // 이미지 그리기 (이전 내용 위에 알파 합성되지 않도록 빈 캔버스에)
    ctx.drawImage(image, 0, 0);
    
    // 픽셀 데이터 추출
    // ImageData { width, height, data: Uint8ClampedArray }
    return ctx.getImageData(0, 0, canvas.width, canvas.height);
}
```

### 5.3 ImageData 구조

```javascript
/*
 * ImageData.data는 1차원 Uint8ClampedArray
 * 
 * 배열 구조:
 * [R₀, G₀, B₀, A₀, R₁, G₁, B₁, A₁, R₂, G₂, B₂, A₂, ...]
 *  ↑───픽셀 0───↑   ↑───픽셀 1───↑   ↑───픽셀 2───↑
 * 
 * 인덱스 계산:
 * - 픽셀 (x, y)의 R: (y * width + x) * 4 + 0
 * - 픽셀 (x, y)의 G: (y * width + x) * 4 + 1
 * - 픽셀 (x, y)의 B: (y * width + x) * 4 + 2
 * - 픽셀 (x, y)의 A: (y * width + x) * 4 + 3
 */

// 예: 800x600 이미지
// - 총 픽셀 수: 480,000
// - 배열 길이: 1,920,000 (480,000 × 4)
// - 저장 가능 비트: 1,440,000 (불투명 이미지, 1-LSB, RGB: 480,000 × 3)
// - 저장 가능 바이트: ~180,000 (헤더 4바이트·구분자 15바이트 제외)
```

### 5.4 픽셀 수정 및 적용

```javascript
// 수정된 데이터를 Canvas에 다시 적용
ctx.putImageData(modifiedImageData, 0, 0);

// Canvas를 PNG Blob으로 변환 (Data URL보다 메모리 효율적)
canvas.toBlob((blob) => {
    // 미리보기/다운로드는 URL.createObjectURL(blob) 사용
}, 'image/png');
```

인코딩 직후 생성된 PNG Blob을 다시 이미지로 읽어 같은 설정으로 디코딩하고, 원래 페이로드와 일치하는지 검증합니다. Safari·Brave·Firefox 등의 캔버스 지문 방지 기능이 `getImageData` 결과에 노이즈를 섞으면 이 검증이 실패하고 경고가 표시됩니다.

### 5.5 왜 PNG를 사용하는가?

```
JPEG (손실 압축):
┌─────────────────────────────────────────────────┐
│ 원본 픽셀 → DCT 변환 → 양자화(손실) → 허프만 코딩 │
└─────────────────────────────────────────────────┘
  ↓
  LSB 데이터가 양자화 과정에서 손상됨

PNG (무손실 압축):
┌─────────────────────────────────────────────────┐
│ 원본 픽셀 → 필터링 → DEFLATE 압축 (무손실)      │
└─────────────────────────────────────────────────┘
  ↓
  LSB 데이터가 완벽하게 보존됨
```

---

## 6. 데이터 인코딩 프로토콜

### 6.1 데이터 구조 설계

```
┌──────────────────────────────────────────────────────────────┐
│                    스테가노 데이터 구조                        │
├────────────────┬─────────────────────────┬──────────────────┤
│   헤더 (32bit) │       페이로드 문자열     │   종료 구분자     │
│ 뒤따르는 비트 수 │   (UTF-8, 아래 형식)     │ "###STEGO_END###"│
└────────────────┴─────────────────────────┴──────────────────┘

총 비트 = 32 + (페이로드 바이트 + 15) × 8
```

### 6.1.1 페이로드 형식

**v2 (현재)**

```
키 있음:  STEGO2|E|<base64( salt 16B | IV 12B | AES-GCM 암호문 + 태그 16B )>
키 없음:  STEGO2|P|{"bits":1,"channels":"RGB","randomize":false,"message":"..."}
```

키가 있으면 `{"bits","channels","randomize","message"}` JSON 전체가 암호화되므로, LSB를 읽을 수 있는 사람도 `STEGO2|E|` 버전 표시 외에는 아무것도 알 수 없습니다.

**v1 (이전 버전, 읽기만 지원)**

```
STEGO1|{"v":1,"bits":1,"channels":"RGB","randomize":false}|<CryptoJS 암호문>
<CryptoJS 암호문>   (더 이전 버전: "U2FsdGVkX1..."로 시작)
```

> 랜덤 삽입 시드는 어느 형식에도 저장하지 않으며, 디코딩 시 직접 입력해야 합니다.

### 6.2 헤더 설계

```javascript
// 32비트 헤더로 최대 2^32 = 약 40억 비트 = 약 500MB 표현 가능
const HEADER_LENGTH = 32;

function createHeader(bitLength) {
    // 뒤따르는 데이터의 비트 수를 32비트 빅엔디언 정수로 기록
    const header = new Uint8Array(4);
    new DataView(header.buffer).setUint32(0, bitLength);
    return header;
}

// 예: 1000비트 데이터
// → 비트열 00000000000000000000001111101000
```

### 6.3 종료 구분자 (Delimiter)

```javascript
const DELIMITER = '###STEGO_END###';

// 구분자의 역할:
// 1. 데이터 끝을 명확히 표시
// 2. 디코딩 시 유효한 데이터 범위 확인
// 3. 손상된 데이터 탐지

// 구분자가 없으면?
// → 이미지의 모든 픽셀에서 LSB를 읽어야 함
// → 노이즈 데이터가 포함될 수 있음
```

### 6.4 전체 인코딩 흐름

```javascript
async function encodeMessage(message, password, settings) {
    // 1. 페이로드 생성 (키가 있으면 PBKDF2 + AES-256-GCM, 설정 메타데이터 포함)
    const payload = await buildPayload(message, password, settings);
    // 예: "STEGO2|E|q3J0..."

    // 2. 용량 검사: 화면에 표시한 최대 바이트와 같은 계산
    //    최대 = floor((불투명 픽셀 × 채널 수 × 비트 깊이 − 32) / 8) − 15

    // 3. 원본 ImageData 복사본에 삽입 (Web Worker 또는 메인 스레드)
    const encoded = encodeDataInImage(cloneImageData(originalImageData), payload, settings);

    // 4. PNG Blob 생성 후 다시 읽어 검증
    ctx.putImageData(encoded, 0, 0);
    const blob = await canvasToBlob(canvas);
    const ok = await verifyEncodedBlob(blob, payload, settings);
    return { blob, ok };
}
```

### 6.5 픽셀 순회 및 데이터 삽입

```javascript
function embedDataInPixels(imageData, binaryData, settings) {
    const pixels = imageData.data;
    let bitIndex = 0;
    
    // 픽셀 순회 패턴 시각화 (왼쪽→오른쪽, 위→아래, alpha≠255 픽셀은 건너뜀)
    // ┌─────────────────────┐
    // │ P0→ P1→ P2→ P3→ P4│ 행 0
    // │ P5→ P6→ P7→ P8→ P9│ 행 1
    // │ ...                 │
    // └─────────────────────┘
    
    // settings.bitsPerChannel, settings.channels, settings.randomize에 따라
    // 채널 선택/비트 수/삽입 순서를 변경할 수 있음
}
```

---

## 7. 디코딩 프로세스

### 7.1 전체 디코딩 흐름

```javascript
async function decodeMessage(imageData, password, uiSettings) {
    // 1. 숨김 데이터 탐색 (detectPayload)
    //    현재 UI 설정 → 순차 모드의 모든 조합(1/2-LSB × 7가지 채널 조합)
    //    → 시드가 입력된 경우 랜덤 모드(현재 채널, 1/2-LSB) 순으로 시도하고,
    //    헤더·구분자·알려진 접두사(STEGO2|, STEGO1|, U2FsdGVkX1)가 맞는 첫 결과를 사용
    const { payload, settings } = detectPayload(imageData, uiSettings);

    // 2. 찾은 설정을 UI에 반영
    applySettingsToUI(settings);

    // 3. 형식별 처리
    //    STEGO2|P| → JSON 그대로
    //    STEGO2|E| → PBKDF2 + AES-256-GCM 복호화
    //    STEGO1| / U2FsdGVkX1 → CryptoJS 지연 로드 후 이전 방식으로 복호화
    const { message } = await openPayload(payload, password);
    return message;
}
```

"숨김 데이터 검사" 버튼도 같은 탐색을 사용하므로, 현재 설정이 달라도 실제 설정(비트 깊이·채널·순서)과 형식을 알려 줍니다.

### 7.2 비트 추출 함수

```javascript
function decodeDataFromImage(imageData, settings) {
    const slots = createSlotIterator(imageData.data, settings);   // 인코딩과 같은 슬롯 순서
    const mask = (1 << settings.bitsPerChannel) - 1;
    const readByte = () => {
        let value = 0;
        for (let i = 0; i < 8 / settings.bitsPerChannel; i++) {
            value = (value << settings.bitsPerChannel) | (imageData.data[slots.next()] & mask);
        }
        return value;
    };

    const bitLength = /* readByte() 4번으로 32비트 헤더 */;
    // 0 이하, 8의 배수가 아님, 용량 초과 → "숨겨진 데이터가 없거나 손상됨"
    const bytes = /* bitLength / 8 바이트 읽기 */;
    const text = new TextDecoder().decode(bytes);
    return text.substring(0, text.indexOf(DELIMITER));
}
```

### 7.3 LSB 추출 연산

```javascript
// LSB 추출: AND 연산으로 마지막 비트만 가져옴
const lsb = pixelValue & 1;

// 예시:
// 129 (10000001) & 1 (00000001) = 1
// 128 (10000000) & 1 (00000001) = 0
```

---

## 8. 보안 분석

### 8.1 보안 계층 구조

```
┌─────────────────────────────────────────────────────────┐
│                    보안 계층                            │
├─────────────────────────────────────────────────────────┤
│ Layer 3: 스테가노그래피 (데이터 존재 은닉)              │
│   - LSB 삽입으로 시각적 감지 방지                       │
│   - 통계적 분석 없이는 데이터 존재 확인 어려움          │
├─────────────────────────────────────────────────────────┤
│ Layer 2: AES-256-GCM 암호화 (데이터 내용 보호, 선택)    │
│   - PBKDF2-SHA256 600,000회로 키 파생                   │
│   - 강도는 결국 비밀번호(키)의 엔트로피에 달림          │
├─────────────────────────────────────────────────────────┤
│ Layer 1: 클라이언트 사이드 처리 (전송 보안)             │
│   - 이미지·메시지·키를 서버로 전송하지 않음             │
│   - 외부 요청은 v1 이미지 복호화 시 CryptoJS 로드뿐     │
└─────────────────────────────────────────────────────────┘
```

### 8.2 공격 벡터 분석

#### 1) 시각적 공격 (Visual Attack)
```
공격: 원본과 스테고 이미지를 시각적으로 비교
방어: LSB 변경은 ±1의 미세한 차이 → 육안 구분 불가
위험도: ★☆☆☆☆ (매우 낮음)
```

#### 2) 통계적 공격 (Statistical Attack)
```
공격: 픽셀 값 분포의 통계적 이상 탐지
  - Chi-square 분석
  - RS 스테가노분석
  - 샘플 페어 분석

방어 한계: 대량의 데이터 삽입 시 통계적 이상 발생 가능
권장: 이미지 용량의 50% 이하만 사용

위험도: ★★★☆☆ (중간)
```

#### 3) 암호 분석 공격 (Cryptanalysis)
```
공격: 비밀번호 오프라인 대입 (이미지에서 salt·IV·암호문을 추출한 뒤)
방어:
  - PBKDF2-SHA256 600,000회로 추측 1회 비용 증가
  - AES-GCM 태그로 변조 탐지
한계: 약한 비밀번호는 여전히 추측 가능 → 랜덤 생성 키 권장
위험도: ★☆☆☆☆ (강력한 키 사용 시) / ★★★★☆ (짧은 비밀번호)
참고: v1 이미지는 EVP_BytesToKey(MD5, 1회)라 대입 공격에 훨씬 약함
```

#### 4) 사회공학적 공격
```
공격: 사용자를 속여 키를 획득
방어: 기술적 보호 범위 외
권장: 키 관리 교육, 키 공유 시 별도 채널 사용
위험도: ★★★★☆ (높음)
```

### 8.3 키 강도 분석

UI의 강도 표시는 `길이 × log2(문자 집합 크기)`로 엔트로피를 대략 추정합니다(사전 단어·반복 패턴은 고려하지 않으므로 상한값에 가깝습니다).

```javascript
function estimatePasswordBits(password) {
    let pool = 0;
    if (/[a-z]/.test(password)) pool += 26;
    if (/[A-Z]/.test(password)) pool += 26;
    if (/[0-9]/.test(password)) pool += 10;
    if (/[\x20-\x2F\x3A-\x40\x5B-\x60\x7B-\x7E]/.test(password)) pool += 33;   // ASCII 특수문자
    if (/[^\x00-\x7F]/.test(password)) pool += 100;       // 한글 등 비ASCII
    return Array.from(password).length * Math.log2(Math.max(pool, 2));
}

/*
 * 표시 기준:
 * - < 28 비트: 매우 약함
 * - 28-39 비트: 약함
 * - 40-59 비트: 보통
 * - 60-79 비트: 강함
 * - 80+ 비트: 매우 강함 (생성 키 32자리 hex ≈ 165비트 추정, 실제 128비트)
 */
```

### 8.4 랜덤 키 생성

```javascript
/**
 * 암호학적으로 안전한 랜덤 키 생성
 * Web Crypto API 사용 (Math.random()보다 안전)
 */
function generateSecureKey(length = 16) {
    const array = new Uint8Array(length);
    window.crypto.getRandomValues(array);
    
    // 16진수 문자열로 변환 (32자 = 128비트)
    return Array.from(array, byte => 
        byte.toString(16).padStart(2, '0')
    ).join('');
}

// 예: "a7f3c92e1d8b4502f6e9c3a8d1b7e4f2"
```

---

## 9. 성능 최적화

### 9.1 대용량 이미지 처리

```javascript
// 문제: 큰 이미지에서 getImageData가 메인 스레드를 블록

// 해결 1: 청크 단위 처리
async function processInChunks(imageData, chunkSize = 100000) {
    const pixels = imageData.data;
    const totalChunks = Math.ceil(pixels.length / chunkSize);
    
    for (let i = 0; i < totalChunks; i++) {
        const start = i * chunkSize;
        const end = Math.min(start + chunkSize, pixels.length);
        
        // 청크 처리
        processChunk(pixels, start, end);
        
        // UI 업데이트를 위한 양보
        await new Promise(resolve => setTimeout(resolve, 0));
        
        // 진행률 표시
        updateProgress((i + 1) / totalChunks * 100);
    }
}
```

### 9.2 Web Worker 활용 (고급)

```javascript
// 별도 파일 없이, 메인 스크립트의 함수 소스를 Blob으로 묶어 Worker를 만듦
// (메인 스레드와 Worker가 같은 코드를 사용)
const workerCode = [
    `const HEADER_LENGTH = 32;`,
    `const DELIMITER = "###STEGO_END###";`,
    ...[createSlotIterator, encodeDataInImage, decodeDataFromImage, detectPayload /* ... */]
        .map(fn => fn.toString()),
    'self.onmessage = handleWorkerMessage;'
].join('\n');
const worker = new Worker(URL.createObjectURL(new Blob([workerCode])));

// 작업: encode / decode / detect. 응답은 { id, result } 또는 { id, error }.
// worker의 error / messageerror 이벤트(메모리 부족 등)도 처리해
// 로딩 오버레이를 닫고 Worker를 재생성하도록 함.
```

### 9.3 메모리 관리

```javascript
// (예시 - 현재 미구현) Canvas 크기 제한
const MAX_DIMENSION = 4096;

function resizeIfNeeded(image) {
    const scale = Math.min(
        MAX_DIMENSION / image.width,
        MAX_DIMENSION / image.height,
        1  // 원본보다 크게 하지 않음
    );
    
    if (scale < 1) {
        canvas.width = image.width * scale;
        canvas.height = image.height * scale;
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    }
}
```

### 9.4 성능 측정

```javascript
function measurePerformance(operation, ...args) {
    const start = performance.now();
    const result = operation(...args);
    const end = performance.now();
    
    console.log(`${operation.name}: ${(end - start).toFixed(2)}ms`);
    return result;
}

// 사용
measurePerformance(encodeDataInImage, imageData, binaryData);
```

---

## 10. 한계점 및 개선 방향

### 10.1 현재 구현의 한계

| 한계 | 설명 | 개선 방안 |
|------|------|----------|
| **통계적 탐지** | 대량 데이터 삽입 시 탐지 가능 | 랜덤 픽셀 선택, 노이즈 추가 |
| **JPEG 지원** | 손실 압축으로 데이터 손상 | PNG 전용 또는 JPEG 저항 기법 |
| **용량 제한** | 이미지 크기에 의존 | 다중 이미지 분산 저장 |
| **단일 채널** | RGB만 사용 | DCT, DWT 기반 방법 |
| **투명 영역** | alpha≠255 픽셀은 사용하지 않아 용량 감소 | 불투명 이미지 사용 |
| **캔버스 노이즈** | 지문 방지 기능이 픽셀을 바꾸면 데이터 손상 | 인코딩 후 자동 재검증, 다른 브라우저 사용 |

### 10.2 고급 스테가노그래피 기법

#### 1) 랜덤 픽셀 선택
```javascript
// 의사 난수 생성기로 픽셀 순서 섞기
function getPixelOrder(seed, count) {
    const order = Array.from({ length: count }, (_, i) => i);
    const rng = new SeededRandom(seed);
    
    // Fisher-Yates 셔플
    for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(rng.next() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
    }
    
    return order;
}
```

#### 2) 다중 비트 삽입
```javascript
// 2-LSB 삽입 (용량 2배, 탐지 위험 증가)
function set2LSB(value, bits) {
    return (value & 0xFC) | bits;  // 마지막 2비트 수정
}
```

#### 3) 주파수 영역 스테가노그래피
```
공간 영역 (현재): 픽셀 값 직접 수정
주파수 영역: DCT/DWT 계수 수정 → JPEG 저항성 향상
```

### 10.3 향후 개선 사항

```
┌─────────────────────────────────────────────────────────┐
│                     로드맵                              │
├─────────────────────────────────────────────────────────┤
│ v1.1: 다중 이미지 분산 저장                             │
│ v1.2: 키 파일 지원 (비밀번호 + 키 파일)                 │
│ v1.3: 오디오/비디오 스테가노그래피                      │
│ v2.0: 주파수 영역 기반 JPEG 지원                        │
│ v2.1: 스테가노분석 탐지 회피 기법                       │
└─────────────────────────────────────────────────────────┘
```

---

## 부록: 주요 상수 및 설정

```javascript
// 상수 정의
const DELIMITER = '###STEGO_END###';     // 데이터 종료 마커 (15바이트)
const HEADER_LENGTH = 32;                 // 길이 헤더 비트 수
const MAX_FILE_SIZE = 10 * 1024 * 1024;   // 최대 파일 크기 (10MB)
const PBKDF2_ITERATIONS = 600000;         // PBKDF2-SHA256 반복 횟수
const SALT_BYTES = 16, IV_BYTES = 12, GCM_TAG_BYTES = 16;

// 용량 계산 (화면 표시와 인코딩 검사에 같은 식 사용, 안전 계수 없음)
function getMaxPayloadBytes(opaquePixels, channelCount, bitsPerChannel) {
    const capacityBits = opaquePixels * channelCount * bitsPerChannel;
    return Math.floor((capacityBits - HEADER_LENGTH) / 8) - 15;   // 헤더·구분자 제외
}

// 예: 1920×1080 불투명 이미지, 1-LSB, RGB
// → 2,073,600 픽셀 × 3 채널 = 6,220,800 비트
// → 777,581 바이트 ≈ 759 KB (페이로드 문자열 기준)
// 키를 쓰면 페이로드 = 9 + base64(44 + 메시지 JSON) 바이트이므로
// 실제 메시지는 이보다 약 25% 적게 들어감
```

---

## 참고 자료

1. **Steganography and Digital Watermarking** - Katzenbeisser & Petitcolas
2. **Information Hiding: Steganography and Watermarking** - Wayner
3. **Web Crypto API - MDN** - https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API
   (이전 형식 호환용: CryptoJS Documentation - https://cryptojs.gitbook.io/docs/)
4. **Canvas API - MDN** - https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API
5. **AES Specification (FIPS 197)** - NIST

---

*이 문서는 Steganography Vault 프로젝트의 기술적 구현 세부사항을 설명합니다.*
*보안 관련 결정은 전문가와 상담하시기 바랍니다.*
