/** Shared helpers — 13.50 CACHE UAF + FontFace property path */

export const MARK = "RC13";
export const PROPS = [
  "family",
  "featureSettings",
  "unicodeRange",
  "display",
  "weight",
  "style",
  "stretch",
  "status",
];

export const WRITE_MATRIX = [
  ["unicodeRange", "U+0-10FFFF"],
  ["unicodeRange", "U+0041-FFFF"],
  ["family", "b"],
  ["family", "bfam"],
  ["weight", "700"],
  ["stretch", "condensed"],
  ["display", "swap"],
  ["featureSettings", '"liga" 1'],
  ["featureSettings", '"xzzq" 1'],
];

export function findFaceB() {
  let f = null;
  try {
    document.fonts.forEach((x) => {
      if (x.family === "b") f = x;
    });
  } catch (_) {
    /* ignore */
  }
  return f;
}

export function snap(face) {
  const o = {};
  for (const p of PROPS) {
    try {
      o[p] = String(face[p]);
    } catch (e) {
      o[p] = `THROW:${e.message}`;
    }
  }
  return o;
}

export function safeWrite(face, prop, val) {
  try {
    face[prop] = val;
    return true;
  } catch (_) {
    return false;
  }
}

export function runWriteGate(face) {
  const results = [];
  let pass = 0;
  for (const [prop, val] of WRITE_MATRIX) {
    const ok = safeWrite(face, prop, val);
    let readback = "";
    try {
      readback = String(face[prop]);
    } catch (e) {
      readback = `THROW:${e.message}`;
    }
    const reflects = ok && readback === val;
    if (reflects) pass++;
    results.push({ prop, val, writeOk: ok, readback, reflects });
  }
  return { pass, total: WRITE_MATRIX.length, results, ok: pass >= 5 };
}

export function fillRc13(u8, size, statusOff) {
  for (let off = 0; off + 4 <= u8.length; off += 16) {
    u8[off] = 0x52;
    u8[off + 1] = 0x43;
    u8[off + 2] = 0x31;
    u8[off + 3] = 0x33;
  }
  if (statusOff >= 0 && statusOff < size) u8[statusOff] = 3;
}

export function sprayPropbag(size = 0xc8, statusOff = 0x92, count = 32) {
  for (let i = 0; i < count; i++) {
    const ab = new ArrayBuffer(size);
    fillRc13(new Uint8Array(ab), size, statusOff);
  }
  document.body.offsetTop;
}

export function scanGetterLeaks(face, mark = MARK) {
  const hits = [];
  for (const p of PROPS) {
    let val;
    try {
      val = String(face[p]);
    } catch (_) {
      continue;
    }
    if (val.includes(mark)) hits.push({ kind: "marker", prop: p, sample: val.slice(0, 80) });
    if (val.length > 140) hits.push({ kind: "long", prop: p, sample: `len=${val.length}` });
    let weird = 0;
    for (let j = 0; j < val.length; j++) {
      const c = val.charCodeAt(j);
      if (c < 9 || (c > 13 && c < 32) || c > 126) weird++;
    }
    if (weird > 4) hits.push({ kind: "garbage", prop: p, sample: val.slice(0, 40) });
  }
  return hits;
}

export function scanLoadReturn(fonts, dangling, label) {
  const signals = [];
  if (!fonts || !dangling) return signals;
  for (let j = 0; j < fonts.length; j++) {
    const f = fonts[j];
    if (f !== dangling) continue;
    signals.push({ kind: "load-hit-self", label, index: j });
    try {
      if (!document.fonts.has(f)) signals.push({ kind: "dangling-in-return", label, index: j });
    } catch (_) {
      /* ignore */
    }
  }
  return signals;
}

export function cacheUafOk(face) {
  return (
    document.fonts.check("1em b", "B") === true &&
    (typeof document.fonts.has !== "function" || !document.fonts.has(face))
  );
}
