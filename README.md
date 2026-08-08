# PS4 13.50 WebKit — CSSFontFace UAF research POC

Standalone proof-of-concept and research notes for **PlayStation 4 firmware 13.50** (WebKit userland). Built from lab work on [ntfargo's CSSFontFace exploit](https://github.com/ntfargo/CSSFontFace-Exploit) (vulnerable through **13.52**).

**Status:** Partial chain — **write primitive confirmed**, **read8 / addrof not achieved** on 13.50 with current JS-only techniques.

---

## Quick summary

| Stage | Result on PS4 13.50 |
|-------|---------------------|
| CACHE UAF (`check(b,B)` + `!has(B)`) | **PASS** |
| Dangling ref in `load()` return | **PASS** (`load-hit-self`, `dangling-in-return`) |
| Alternate entry (pending-delete mid-load) | **PASS** (`dangling-entry`) |
| Stage 3 write on dangling wrapper | **PASS** (~5/9 properties reflect) |
| Stage 4 read / RC13 getter leak | **FAIL** (blocked) |
| byteDelta / propbag overlap | **FAIL** (no signal) |

The **>11.02 break** is not the UAF itself — it is the **read path**. Legacy exploits corrupt inline `m_featureSettings`; on 13.50+ getters route through `CSSFontFace::properties()` → `MutableStyleProperties::getPropertyValue()`. You need **native heap overlap** (fake property bag) to read memory; we never got RC13 in a getter on hardware.

---

## What this repo contains

```
fontface-1350-poc/
├── README.md
├── LICENSE
├── index.html          ← single-page POC UI
├── main.js
├── lib/
│   ├── core.js         ← snap, write gate, propbag spray, leak scan
│   └── poc.js          ← load-window chain + pending-delete chain
├── serve.py            ← optional HTTPS static server
└── .gitignore
```

One button runs both entry paths and logs pass/fail/signal lines.

---

## Requirements

- **PS4** on firmware **13.50** (tested target; exploit class works through 13.52 per public research)
- **PC** on same network to host the files
- **HTTPS** strongly recommended (PS4 browser); use `serve.py` + a local TLS cert, or any HTTPS static host

---

## Run on PS4

### 1. Host the files

**Option A — HTTPS (recommended)**

```bash
cd fontface-1350-poc
# Place localhost.pem in this folder (mkcert, openssl, etc.)
python serve.py
```

**Option B — HTTP**

```bash
cd fontface-1350-poc
python -m http.server 8080
```

### 2. Open on PS4

```
https://<your-pc-ip>/
```

### 3. Run the POC

- Tap **Run full POC (both entries)** — use a **fresh tab** per run if the heap feels tight.
- Cyan **`[SIGNAL]`** lines = confirmed dangling entry.
- **`[LEAK]`** = RC13 in getter (breakthrough — not seen on our 13.50 tests).

---

## Technical notes (for contributors)

### Trigger (13.50 — not classic ntfargo AB reclaim)

1. Single `@font-face` rule for family `b` (`local(Helvetica)`).
2. `FontFace.prototype.then` hook on font `a` during `document.fonts.load('1em a, b', 'AB')`.
3. Delete all stylesheet rules in the getter window.
4. Verify: `check('1em b','B')` && `!has(capturedB)`.

Do **not** spray 100+ CSS rules on 13.50 — OOM.

### Best entry (confirmed)

**Load-window:** outer AB `load()` return contains `=== capturedB` with `has(B)===false`.

**Pending-delete:** delete rules mid-load — dangling ref in return without thenable hook.

### Stage 3 write

JS property writes on dangling B. ~5/9 reflect; some props write but readback differs.

### Why read8 is stuck

13.50 target: corrupt `m_propertiesOrCSSConnection` → fake `MutableStyleProperties`.

Without Ghidra offsets or propbag reclaim (RC13 in getter), no `read8` → no `addrof` / ARW.

**Next steps:**

1. Ghidra on 13.50 WebKit `CSSFontFace` (lab guess `0xc8` / `@0x92` unconfirmed).
2. adopt-byteDelta / overlap modules from extended CSSFontFace-Exploit tree (not in this folder).
3. Post-load spray timing (included here — still green on test PS4).

---

## Completing the chain — public release required

If you finish what this POC starts — a **working CACHE UAF path on 13.50+ with read8 / read primitives, verified offsets, addrof, or full userland ARW** — and you want to share it with the community **building on this research**, you **must**:

1. **Publish it publicly** — open GitHub/GitLab repo, or a clearly public fork/PR to this project. No private dumps, paywalled files, or “DM for exploit” distribution if you are contributing a completion meant for others to use.
2. **Ship a license with the code** — include a `LICENSE` file in the same repo/release. Use a **permissive open-source license** so others can study, run, and build on it (e.g. **MIT**, **Apache-2.0**, or **BSD-2-Clause**). State the license in the README and keep third-party notices if you embed ntfargo or other upstream code.
3. **Document what you verified** — target firmware, WebKit/build if known, offset source (Ghidra notes, symbols), and how to reproduce read8 on hardware.

Submissions that are **secret, commercial-only, or license-incompatible** with public research use do not belong in the “community completion” path for this project. Researchers who prefer to keep a full chain private may do so on their own terms, but **this repo’s intent is open, reproducible progress** — completions offered here should match that.

**Suggested workflow:** fork → implement read8/overrides → open PR or link a public repo in an issue → include `LICENSE` + offset notes + PS4 test logs.

---

## References

- [ntfargo/CSSFontFace-Exploit](https://github.com/ntfargo/CSSFontFace-Exploit)
- 9.00 userland pattern: addrof → fake TypedArray → ARW (needs read8 first)

---

## Disclaimer

Authorized security research on hardware you own only. Not a jailbreak or complete exploit.

---

## License

This research POC is released under the **MIT License** — see [LICENSE](LICENSE).

**Contributors who complete read8 / offsets / ARW** and publish that work for others to use should apply the same or another **OSI-approved permissive license** to their release and include it alongside the code. Do not contribute completion artifacts to the public chain without a clear license file.
