/**
 * LeetCode-style drivers. Each driver wraps the candidate's function, runs every
 * test case inside ONE sandbox execution and prints one machine-readable line
 * per result, prefixed with a per-run nonce:
 *
 *   <nonce>{"t":"test","i":0,"out":[0,1],"ms":0.01,"so":"..."}
 *   <nonce>{"t":"test","i":1,"err":"IndexError: ...","kind":"runtime"}
 *   <nonce>{"t":"bench","who":"cand","n":4000,"ms":1.7}
 *   <nonce>{"t":"mem","who":"cand","n":4000,"kb":31.2}
 *   <nonce>{"t":"done"}
 *
 * Expected outputs are NEVER sent into the sandbox: the driver only reports what
 * the function returned and the server compares (lib/coding/compare.ts). So a
 * submission cannot read the hidden answers, and forging a "pass" line would
 * still require printing the correct value.
 *
 * Python and JavaScript get the full feature set (per-test timeouts, captured
 * stdout, empirical time benchmark; Python also measures peak allocation with
 * tracemalloc). Java and C++ get per-test results via generated source with
 * typed literals; a hang or crash ends the process, so the harness marks the
 * first unreported test from Judge0's status and the rest as not run.
 *
 * Prior art (ideas only, no code copied):
 *  - Judge0 CE API (GPL-3.0 server; we only call its public HTTP API).
 *  - LeetCode's driver model: candidate writes `class Solution` / a function,
 *    the platform appends a main that deserialises tests and serialises output.
 *  - big_O (BSD-3-Clause, github.com/pberkes/big_O): time the function on
 *    inputs of growing n and fit candidate complexity classes. Our fit is a
 *    log-log slope comparison against a reference run (lib/coding/complexity.ts).
 */
import type { BankProblem, BankTest, GenSpec } from "./problemBank";
import type { HarnessLanguage, ParamType } from "./types";
import { CPP_TYPE_MAP, JAVA_TYPE_MAP } from "./publicProblem";

export interface DriverConfig {
  nonce: string;
  fn: string;
  tests: Array<{ args: unknown[] }>;
  testTimeoutSec: number;
  captureStdout: boolean;
  bench: null | {
    sizes: number[];
    args: GenSpec[];
    budgetSec: number;     // total time allowed for the candidate's benchmark
    perCallCapSec: number; // stop growing n after a call slower than this
    callTimeoutSec: number;
    memory: boolean;
    reference: string | null; // reference source in the same language
  };
}

export interface BuiltSubmission {
  source: string;
  stdin: string;
}

// ------------------------------------------------------------------ PYTHON

const PY_DRIVER = String.raw`

# ---- InterviewAI test harness (appended to your code) ----
import sys as _ih_sys, json as _ih_json, time as _ih_time, io as _ih_io, signal as _ih_signal, random as _ih_random

class _IHTimeout(BaseException):
    pass

def _ih_on_alarm(signum, frame):
    raise _IHTimeout()

def _ih_default(o):
    if isinstance(o, (set, frozenset, tuple)):
        return list(o)
    return str(o)

def _ih_cp(x):
    if isinstance(x, list):
        if x and isinstance(x[0], list):
            return [_ih_cp(e) for e in x]
        return x[:]
    return x

def _ih_gen(spec, n, rnd):
    k = spec["k"]
    if k == "ints":
        lo, hi = spec["min"], spec["max"]
        return [rnd.randint(lo, hi) for _ in range(n)]
    if k == "rotated":
        a = list(range(0, 2 * n, 2))
        p = n // 3
        return a[p:] + a[:p]
    if k == "const":
        return _ih_json.loads(_ih_json.dumps(spec["value"]))
    if k == "n":
        return int(n * spec.get("mul", 1))
    if k == "str":
        al = spec["alphabet"]
        return "".join(rnd.choice(al) for _ in range(n))
    if k == "ustr":
        d = min(n, spec["distinct"])
        chars = [chr(0x100 + i) for i in range(d)]
        rnd.shuffle(chars)
        return "".join(chars[i % d] for i in range(n))
    if k == "nested":
        h = n // 2
        return spec["open"] * h + spec["close"] * h
    if k == "words":
        al, L = spec["alphabet"], spec["wordLen"]
        return ["".join(rnd.choice(al) for _ in range(L)) for _ in range(n)]
    if k == "intervals":
        span = spec["span"]
        out = []
        for _ in range(n):
            s = rnd.randint(0, span)
            out.append([s, s + rnd.randint(0, max(1, span // max(1, n)) * 2)])
        return out
    if k == "grid":
        side = max(1, int(round(n ** 0.5)))
        d = spec["density"]
        return [[1 if rnd.random() < d else 0 for _ in range(side)] for _ in range(side)]
    raise ValueError("unknown generator " + str(k))

def _ih_main():
    _out = _ih_sys.__stdout__
    cfg = _ih_json.loads(_IH_CFG)
    nonce = cfg["nonce"]

    def emit(obj):
        s = _ih_json.dumps(obj, default=_ih_default)
        if len(s) > 20000:
            s = _ih_json.dumps({"t": obj.get("t"), "i": obj.get("i"), "big": True, "out": s[:2000]})
        _out.write("\n" + nonce + s + "\n")
        _out.flush()

    fn_name = cfg["fn"]

    def resolve(ns):
        sol = ns.get("Solution")
        if isinstance(sol, type):
            try:
                f = getattr(sol(), fn_name, None)
                if callable(f):
                    return f
            except Exception:
                pass
        f = ns.get(fn_name)
        if callable(f):
            return f
        snake = "".join("_" + c.lower() if c.isupper() else c for c in fn_name)
        f = ns.get(snake)
        return f if callable(f) else None

    cand = resolve(globals())
    if cand is None:
        emit({"t": "fatal", "error": "Could not find " + fn_name + "(). Keep the class/function name from the starter code."})
        return

    have_alarm = hasattr(_ih_signal, "setitimer")
    if have_alarm:
        _ih_signal.signal(_ih_signal.SIGALRM, _ih_on_alarm)

    def call_with_timeout(f, args, limit):
        if have_alarm:
            _ih_signal.setitimer(_ih_signal.ITIMER_REAL, limit)
        try:
            t0 = _ih_time.perf_counter()
            r = f(*args)
            dt = _ih_time.perf_counter() - t0
        finally:
            if have_alarm:
                _ih_signal.setitimer(_ih_signal.ITIMER_REAL, 0)
        return r, dt

    timeouts = 0
    for i, tc in enumerate(cfg["tests"]):
        if timeouts >= 2:
            emit({"t": "test", "i": i, "kind": "skipped", "err": "Skipped after repeated timeouts"})
            continue
        buf = _ih_io.StringIO()
        _ih_sys.stdout = buf
        try:
            r, dt = call_with_timeout(cand, _ih_cp(tc["args"]), cfg["testTimeoutSec"])
            _ih_sys.stdout = _out
            res = {"t": "test", "i": i, "out": r, "ms": round(dt * 1000, 3)}
        except _IHTimeout:
            _ih_sys.stdout = _out
            timeouts += 1
            res = {"t": "test", "i": i, "kind": "timeout", "err": "Time limit exceeded (%.1fs)" % cfg["testTimeoutSec"]}
        except RecursionError as e:
            _ih_sys.stdout = _out
            res = {"t": "test", "i": i, "kind": "runtime", "err": "RecursionError: " + str(e)[:300]}
        except BaseException as e:
            _ih_sys.stdout = _out
            res = {"t": "test", "i": i, "kind": "runtime", "err": type(e).__name__ + ": " + str(e)[:300]}
        if cfg["captureStdout"]:
            so = buf.getvalue()
            if so:
                res["so"] = so[:1000]
        emit(res)

    bench = cfg.get("bench")
    if bench:
        targets = [("cand", cand)]
        if bench.get("reference"):
            ns = {"__name__": "_ih_ref"}
            try:
                exec(bench["reference"], ns)
                rf = resolve(ns)
                if rf is not None:
                    targets.append(("ref", rf))
            except BaseException as e:
                emit({"t": "note", "msg": "reference failed: " + str(e)[:200]})
        for who, f in targets:
            rnd = _ih_random.Random(20260101)
            total = 0.0
            done_sizes = []
            for n in bench["sizes"]:
                args = [_ih_gen(s, n, rnd) for s in bench["args"]]
                best = None
                reps = 0
                spent = 0.0
                err = None
                buf = _ih_io.StringIO()
                _ih_sys.stdout = buf
                try:
                    while True:
                        a = _ih_cp(args)
                        _, dt = call_with_timeout(f, a, bench["callTimeoutSec"])
                        reps += 1
                        spent += dt
                        best = dt if best is None or dt < best else best
                        if dt > 0.02 or reps >= 15 or spent > 0.05:
                            break
                except _IHTimeout:
                    err = "timeout"
                except BaseException as e:
                    err = type(e).__name__ + ": " + str(e)[:200]
                _ih_sys.stdout = _out
                if err:
                    emit({"t": "bench", "who": who, "n": n, "err": err})
                    break
                emit({"t": "bench", "who": who, "n": n, "ms": round(best * 1000, 4)})
                done_sizes.append((n, best))
                total += spent
                if best > bench["perCallCapSec"] or total > bench["budgetSec"]:
                    break
            if bench.get("memory") and done_sizes:
                import tracemalloc as _ih_tm
                rnd = _ih_random.Random(20260101)
                usable = [n for n, t in done_sizes if t < 0.1]
                for n in bench["sizes"]:
                    args = [_ih_gen(s, n, rnd) for s in bench["args"]]
                    if n not in usable:
                        if n > max(usable or [0]):
                            break
                        continue
                    a = _ih_cp(args)
                    buf = _ih_io.StringIO()
                    _ih_sys.stdout = buf
                    try:
                        _ih_tm.start()
                        base = _ih_tm.get_traced_memory()[0]
                        _ih_tm.reset_peak()
                        call_with_timeout(f, a, bench["callTimeoutSec"])
                        peak = _ih_tm.get_traced_memory()[1]
                        _ih_tm.stop()
                        _ih_sys.stdout = _out
                        emit({"t": "mem", "who": who, "n": n, "kb": round(max(0, peak - base) / 1024.0, 2)})
                    except BaseException as e:
                        _ih_sys.stdout = _out
                        try:
                            _ih_tm.stop()
                        except Exception:
                            pass
                        break
    emit({"t": "done"})

_ih_main()
`;

function buildPython(candidate: string, cfg: DriverConfig): BuiltSubmission {
  // The config is embedded as a Python string literal (JSON is valid inside r'''...''' only
  // when it has no ''' sequence; json.dumps never emits that, but escape defensively).
  const cfgJson = JSON.stringify(cfg);
  const literal = JSON.stringify(cfgJson); // a JSON string literal is also a valid Python literal
  return {
    source: `${candidate}\n\n_IH_CFG = ${literal}\n${PY_DRIVER}`,
    stdin: "",
  };
}

// -------------------------------------------------------------- JAVASCRIPT

const JS_DRIVER = String.raw`
// ---- InterviewAI test harness ----
const __ih_vm = require('vm');
const __ih_cfg = JSON.parse(__IH_CFG);
const __ih_nonce = __ih_cfg.nonce;
function __ih_emit(o) {
  let s;
  try { s = JSON.stringify(o, (k, v) => (v === undefined ? null : (v instanceof Set ? Array.from(v) : v))); }
  catch (e) { s = JSON.stringify({ t: o.t, i: o.i, kind: 'runtime', err: 'Return value is not serialisable: ' + e.message }); }
  if (s === undefined) s = JSON.stringify({ t: o.t, i: o.i, out: null });
  if (s.length > 20000) s = JSON.stringify({ t: o.t, i: o.i, big: true, out: s.slice(0, 2000) });
  process.stdout.write('\n' + __ih_nonce + s + '\n');
}
function __ih_now() { return Number(process.hrtime.bigint()) / 1e6; }

function __ih_rng(seed) {
  let a = seed >>> 0;
  return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function __ih_gen(spec, n, r) {
  const ri = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  switch (spec.k) {
    case 'ints': { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = ri(spec.min, spec.max); return a; }
    case 'rotated': { const a = []; for (let i = 0; i < n; i++) a.push(2 * i); const p = Math.floor(n / 3); return a.slice(p).concat(a.slice(0, p)); }
    case 'const': return JSON.parse(JSON.stringify(spec.value));
    case 'n': return Math.floor(n * (spec.mul || 1));
    case 'str': { let s = ''; for (let i = 0; i < n; i++) s += spec.alphabet[Math.floor(r() * spec.alphabet.length)]; return s; }
    case 'ustr': { const d = Math.min(n, spec.distinct); const c = []; for (let i = 0; i < d; i++) c.push(String.fromCharCode(0x100 + i));
      for (let i = d - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = c[i]; c[i] = c[j]; c[j] = t; }
      let s = ''; for (let i = 0; i < n; i++) s += c[i % d]; return s; }
    case 'nested': { const h = Math.floor(n / 2); return spec.open.repeat(h) + spec.close.repeat(h); }
    case 'words': { const a = []; for (let i = 0; i < n; i++) { let w = ''; for (let j = 0; j < spec.wordLen; j++) w += spec.alphabet[Math.floor(r() * spec.alphabet.length)]; a.push(w); } return a; }
    case 'intervals': { const a = []; const w = Math.max(1, Math.floor(spec.span / Math.max(1, n))) * 2; for (let i = 0; i < n; i++) { const s = ri(0, spec.span); a.push([s, s + ri(0, w)]); } return a; }
    case 'grid': { const side = Math.max(1, Math.round(Math.sqrt(n))); const g = []; for (let i = 0; i < side; i++) { const row = []; for (let j = 0; j < side; j++) row.push(r() < spec.density ? 1 : 0); g.push(row); } return g; }
  }
  throw new Error('unknown generator ' + spec.k);
}

function __ih_load(src, label) {
  const logs = [];
  const fakeConsole = {};
  for (const m of ['log', 'info', 'warn', 'error', 'debug']) fakeConsole[m] = (...a) => { if (logs.length < 200) logs.push(a.map((x) => typeof x === 'string' ? x : (() => { try { return JSON.stringify(x); } catch (e) { return String(x); } })()).join(' ')); };
  // Global lookups inside a vm context go through an interceptor and are not
  // optimised (Math.max in a loop ran ~150x slower than in plain Node).
  // Script-level const bindings for common builtins restore normal speed. If the
  // code declares one of these names itself, load it without the prelude.
  const PRELUDE = 'const ' + ['Math', 'Array', 'Object', 'Map', 'Set', 'WeakMap', 'JSON', 'Number', 'String', 'Boolean', 'BigInt', 'parseInt', 'parseFloat', 'Symbol', 'Error', 'Date', 'RegExp', 'Int32Array', 'Float64Array', 'Uint8Array', 'Int8Array', 'Uint32Array', 'Int16Array', 'Uint16Array'].map((n) => n + ' = globalThis.' + n).join(', ') + ';';
  let ctx;
  try {
    ctx = __ih_vm.createContext({ console: fakeConsole, require, __ih_now });
    __ih_vm.runInContext(PRELUDE, ctx);
    __ih_vm.runInContext(src, ctx, { filename: label, timeout: 3000 });
  } catch (e) {
    if (!(e && e.name === 'SyntaxError' && /already been declared/.test(String(e.message)))) throw e;
    ctx = __ih_vm.createContext({ console: fakeConsole, require, __ih_now });
    __ih_vm.runInContext(src, ctx, { filename: label, timeout: 3000 });
  }
  const fn = __ih_vm.runInContext(
    '(function(){ try { if (typeof Solution === "function") { const s = new Solution(); if (typeof s.' + __ih_cfg.fn + ' === "function") return s.' + __ih_cfg.fn + '.bind(s); } } catch (e) {}' +
    ' try { if (typeof ' + __ih_cfg.fn + ' === "function") return ' + __ih_cfg.fn + '; } catch (e) {} return null; })()', ctx);
  ctx.__ih_fn = fn;
  return { ctx, fn, logs };
}

const __IH_CALL = '(function(){ const a = JSON.parse(__ih_args); const t0 = __ih_now(); const r = __ih_fn(...a); const dt = __ih_now() - t0; return { r: JSON.stringify(r === undefined ? null : r, (k, v) => v instanceof Set ? Array.from(v) : v), dt }; })()';
const __IH_BENCH = '(function(){ const a = JSON.parse(__ih_args); const t0 = __ih_now(); __ih_fn(...a); return __ih_now() - t0; })()';

(function main() {
  let cand;
  try {
    cand = __ih_load(__IH_SRC, 'solution.js');
  } catch (e) {
    const isSyntax = e && e.name === 'SyntaxError';
    __ih_emit({ t: 'fatal', kind: isSyntax ? 'compile' : 'runtime', error: (e && e.name ? e.name + ': ' : '') + (e && e.message ? e.message : String(e)) });
    return;
  }
  if (!cand.fn) { __ih_emit({ t: 'fatal', error: 'Could not find ' + __ih_cfg.fn + '(). Keep the function name from the starter code.' }); return; }

  let timeouts = 0;
  __ih_cfg.tests.forEach((tc, i) => {
    if (timeouts >= 2) { __ih_emit({ t: 'test', i, kind: 'skipped', err: 'Skipped after repeated timeouts' }); return; }
    cand.logs.length = 0;
    cand.ctx.__ih_args = JSON.stringify(tc.args);
    let res;
    try {
      const o = __ih_vm.runInContext(__IH_CALL, cand.ctx, { timeout: Math.round(__ih_cfg.testTimeoutSec * 1000) });
      res = { t: 'test', i, out: JSON.parse(o.r), ms: Math.round(o.dt * 1000) / 1000 };
    } catch (e) {
      const timeout = e && (e.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT' || /timed out/.test(String(e.message)));
      if (timeout) { timeouts++; res = { t: 'test', i, kind: 'timeout', err: 'Time limit exceeded (' + __ih_cfg.testTimeoutSec + 's)' }; }
      else res = { t: 'test', i, kind: 'runtime', err: ((e && e.name) || 'Error') + ': ' + String((e && e.message) || e).slice(0, 300) };
    }
    if (__ih_cfg.captureStdout && cand.logs.length) res.so = cand.logs.join('\n').slice(0, 1000);
    __ih_emit(res);
  });

  const bench = __ih_cfg.bench;
  if (bench) {
    const targets = [['cand', cand]];
    if (bench.reference) {
      try {
        const ref = __ih_load(bench.reference, 'reference.js');
        if (ref.fn) {
          // Give the reference the same call history as the candidate (the
          // test inputs) so V8's optimisation state is comparable.
          for (const tc of __ih_cfg.tests) { try { ref.ctx.__ih_args = JSON.stringify(tc.args); __ih_vm.runInContext(__IH_CALL, ref.ctx, { timeout: 2000 }); } catch (e) { /* ignore */ } }
          targets.push(['ref', ref]);
        }
      }
      catch (e) { __ih_emit({ t: 'note', msg: 'reference failed: ' + String(e.message).slice(0, 200) }); }
    }
    for (const [who, tgt] of targets) {
      // Warm-up so JIT compilation is not timed as part of the smallest sizes.
      try {
        tgt.ctx.__ih_args = JSON.stringify(bench.args.map((s) => __ih_gen(s, bench.sizes[0], __ih_rng(7))));
        for (let w = 0; w < 5; w++) __ih_vm.runInContext(__IH_BENCH, tgt.ctx, { timeout: Math.round(bench.callTimeoutSec * 1000) });
      } catch (e) { /* reported by the timed run below */ }
      const r = __ih_rng(20260101);
      let total = 0;
      for (const n of bench.sizes) {
        const json = JSON.stringify(bench.args.map((s) => __ih_gen(s, n, r)));
        tgt.ctx.__ih_args = json;
        let best = null, reps = 0, spent = 0, err = null;
        try {
          while (true) {
            const dt = __ih_vm.runInContext(__IH_BENCH, tgt.ctx, { timeout: Math.round(bench.callTimeoutSec * 1000) }) / 1000;
            reps++; spent += dt; best = best === null || dt < best ? dt : best;
            if (dt > 0.02 || reps >= 15 || spent > 0.05) break;
          }
        } catch (e) {
          err = e && (e.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT' || /timed out/.test(String(e.message))) ? 'timeout' : ((e && e.name) || 'Error') + ': ' + String((e && e.message) || e).slice(0, 200);
        }
        if (err) { __ih_emit({ t: 'bench', who, n, err }); break; }
        __ih_emit({ t: 'bench', who, n, ms: Math.round(best * 1e7) / 1e4 });
        total += spent;
        if (best > bench.perCallCapSec || total > bench.budgetSec) break;
      }
    }
  }
  __ih_emit({ t: 'done' });
})();
`;

function buildJavascript(candidate: string, cfg: DriverConfig): BuiltSubmission {
  return {
    source: `const __IH_CFG = ${JSON.stringify(JSON.stringify(cfg))};\nconst __IH_SRC = ${JSON.stringify(candidate)};\n${JS_DRIVER}`,
    stdin: "",
  };
}

// -------------------------------------------------------------------- JAVA

function javaString(s: string): string {
  let out = '"';
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    if (ch === '"') out += '\\"';
    else if (ch === "\\") out += "\\\\";
    else if (c < 0x20) {
      // Octal escape: a \\u escape for a control character would be decoded
      // before lexing and could put a raw newline inside the literal.
      out += "\\" + c.toString(8).padStart(3, "0");
    } else if (c > 0x7e) {
      // UTF-16 escapes (astral characters become surrogate pairs).
      for (let i = 0; i < ch.length; i++) out += "\\u" + ch.charCodeAt(i).toString(16).padStart(4, "0");
    } else out += ch;
  }
  return out + '"';
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- shape is guaranteed by the ParamType switch
function javaLiteral(type: ParamType, v: any): string {
  switch (type) {
    case "int": return String(Math.trunc(v));
    case "double": return Number(v).toString().includes(".") ? String(v) : `${v}.0`;
    case "bool": return v ? "true" : "false";
    case "string": return javaString(String(v));
    case "int[]": return `new int[]{${(v as number[]).join(",")}}`;
    case "int[][]": return `new int[][]{${(v as number[][]).map((r) => `{${r.join(",")}}`).join(",")}}`;
    case "string[]": return `new String[]{${(v as string[]).map(javaString).join(",")}}`;
    case "string[][]": return `new ArrayList<>(Arrays.asList(${(v as string[][]).map((r) => `new ArrayList<>(Arrays.asList(${r.map(javaString).join(",")}))`).join(",")}))`;
  }
}

function buildJava(candidate: string, problem: BankProblem, tests: BankTest[], nonce: string): BuiltSubmission {
  const sig = problem.signature;
  const methods = tests.map((t, i) => {
    const decls = sig.params.map((p, j) => `${JAVA_TYPE_MAP[p.type]} a${j} = ${javaLiteral(p.type, t.args[j])};`).join(" ");
    const call = `new Solution().${sig.fn}(${sig.params.map((_, j) => `a${j}`).join(", ")})`;
    return `  static void t${i}() {
    ByteArrayOutputStream buf = new ByteArrayOutputStream();
    System.setOut(new PrintStream(buf, true));
    String res;
    try {
      ${decls}
      long t0 = System.nanoTime();
      Object r = ${call};
      long t1 = System.nanoTime();
      System.setOut(REAL);
      res = "{\\"t\\":\\"test\\",\\"i\\":${i},\\"out\\":" + ser(r) + ",\\"ms\\":" + ((t1 - t0) / 1000) / 1000.0 + so(buf) + "}";
    } catch (Throwable e) {
      System.setOut(REAL);
      res = "{\\"t\\":\\"test\\",\\"i\\":${i},\\"kind\\":\\"runtime\\",\\"err\\":" + q(e.getClass().getSimpleName() + ": " + String.valueOf(e.getMessage())) + so(buf) + "}";
    }
    emit(res);
  }`;
  });
  // Imports must precede every type declaration, so the harness imports go first.
  const source = `import java.io.*;
import java.util.*;
${candidate}

// ---- InterviewAI test harness ----
public class Main {
  static final PrintStream REAL = System.out;
  static final String NONCE = ${javaString(nonce)};
  static void emit(String s) { REAL.print("\\n" + NONCE + s + "\\n"); REAL.flush(); }
  static String q(String s) {
    StringBuilder b = new StringBuilder("\\"");
    for (char c : s.toCharArray()) {
      if (c == '"') b.append("\\\\\\""); else if (c == '\\\\') b.append("\\\\\\\\");
      else if (c < 0x20 || c > 0x7e) b.append(String.format("\\\\u%04x", (int) c)); else b.append(c);
    }
    return b.append("\\"").toString();
  }
  static String so(ByteArrayOutputStream buf) {
    String s = buf.toString();
    if (s.isEmpty()) return "";
    if (s.length() > 1000) s = s.substring(0, 1000);
    return ",\\"so\\":" + q(s);
  }
  static String ser(Object o) {
    if (o == null) return "null";
    if (o instanceof String) return q((String) o);
    if (o instanceof Character) return q(String.valueOf(o));
    if (o instanceof Boolean || o instanceof Integer || o instanceof Long || o instanceof Short || o instanceof Byte) return o.toString();
    if (o instanceof Double || o instanceof Float) { double d = ((Number) o).doubleValue(); return (Double.isNaN(d) || Double.isInfinite(d)) ? "null" : Double.toString(d); }
    StringBuilder b = new StringBuilder("[");
    if (o instanceof int[]) { int[] a = (int[]) o; for (int i = 0; i < a.length; i++) { if (i > 0) b.append(","); b.append(a[i]); } }
    else if (o instanceof long[]) { long[] a = (long[]) o; for (int i = 0; i < a.length; i++) { if (i > 0) b.append(","); b.append(a[i]); } }
    else if (o instanceof double[]) { double[] a = (double[]) o; for (int i = 0; i < a.length; i++) { if (i > 0) b.append(","); b.append(ser(a[i])); } }
    else if (o instanceof boolean[]) { boolean[] a = (boolean[]) o; for (int i = 0; i < a.length; i++) { if (i > 0) b.append(","); b.append(a[i]); } }
    else if (o instanceof char[]) { return q(new String((char[]) o)); }
    else if (o instanceof Object[]) { Object[] a = (Object[]) o; for (int i = 0; i < a.length; i++) { if (i > 0) b.append(","); b.append(ser(a[i])); } }
    else if (o instanceof Iterable) { boolean first = true; for (Object x : (Iterable<?>) o) { if (!first) b.append(","); first = false; b.append(ser(x)); } }
    else return q(o.toString());
    return b.append("]").toString();
  }
${methods.join("\n")}
  public static void main(String[] args) {
${tests.map((_, i) => `    t${i}();`).join("\n")}
    emit("{\\"t\\":\\"done\\"}");
  }
}
`;
  return { source, stdin: "" };
}

// --------------------------------------------------------------------- C++

function cppString(s: string): string {
  let out = '"';
  for (const b of Buffer.from(s, "utf8")) {
    if (b === 0x22) out += '\\"';
    else if (b === 0x5c) out += "\\\\";
    else if (b < 0x20 || b > 0x7e) out += "\\x" + b.toString(16).padStart(2, "0") + '""';
    else out += String.fromCharCode(b);
  }
  return out + '"';
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- shape is guaranteed by the ParamType switch
function cppLiteral(type: ParamType, v: any): string {
  switch (type) {
    case "int": return String(Math.trunc(v));
    case "double": return String(Number(v));
    case "bool": return v ? "true" : "false";
    case "string": return `string(${cppString(String(v))})`;
    case "int[]": return `{${(v as number[]).join(",")}}`;
    case "int[][]": return `{${(v as number[][]).map((r) => `{${r.join(",")}}`).join(",")}}`;
    case "string[]": return `{${(v as string[]).map((x) => `string(${cppString(x)})`).join(",")}}`;
    case "string[][]": return `{${(v as string[][]).map((r) => `{${r.map((x) => `string(${cppString(x)})`).join(",")}}`).join(",")}}`;
  }
}

function buildCpp(candidate: string, problem: BankProblem, tests: BankTest[], nonce: string): BuiltSubmission {
  const sig = problem.signature;
  const fns = tests.map((t, i) => {
    const decls = sig.params.map((p, j) => `${CPP_TYPE_MAP[p.type]} a${j} = ${cppLiteral(p.type, t.args[j])};`).join(" ");
    const call = `Solution().${sig.fn}(${sig.params.map((_, j) => `a${j}`).join(", ")})`;
    return `static void __ih_t${i}() {
  ${decls}
  std::ostringstream __cap; std::streambuf* __old = std::cout.rdbuf(__cap.rdbuf());
  try {
    auto __t0 = std::chrono::steady_clock::now();
    auto __r = ${call};
    auto __t1 = std::chrono::steady_clock::now();
    std::cout.rdbuf(__old);
    double __ms = std::chrono::duration<double, std::milli>(__t1 - __t0).count();
    __ih_emit(std::string("{\\"t\\":\\"test\\",\\"i\\":${i},\\"out\\":") + __ih_ser(__r) + ",\\"ms\\":" + __ih_ser(__ms) + __ih_so(__cap.str()) + "}");
  } catch (const std::exception& e) {
    std::cout.rdbuf(__old);
    __ih_emit(std::string("{\\"t\\":\\"test\\",\\"i\\":${i},\\"kind\\":\\"runtime\\",\\"err\\":") + __ih_q(std::string("exception: ") + e.what()) + __ih_so(__cap.str()) + "}");
  } catch (...) {
    std::cout.rdbuf(__old);
    __ih_emit(std::string("{\\"t\\":\\"test\\",\\"i\\":${i},\\"kind\\":\\"runtime\\",\\"err\\":\\"unknown exception\\"}"));
  }
}`;
  });
  const source = `${candidate}

// ---- InterviewAI test harness ----
#include <bits/stdc++.h>
static const char* __IH_NONCE = ${cppString(nonce)};
static void __ih_emit(const std::string& s) { std::cout << "\\n" << __IH_NONCE << s << "\\n" << std::flush; }
static std::string __ih_q(const std::string& s) {
  std::string o = "\\"";
  for (unsigned char c : s) {
    if (c == '"') o += "\\\\\\""; else if (c == '\\\\') o += "\\\\\\\\";
    else if (c < 0x20) { char b[8]; snprintf(b, sizeof b, "\\\\u%04x", c); o += b; } else o += (char)c;
  }
  return o + "\\"";
}
static std::string __ih_so(const std::string& s) { if (s.empty()) return ""; return ",\\"so\\":" + __ih_q(s.substr(0, 1000)); }
static std::string __ih_ser(int v) { return std::to_string(v); }
static std::string __ih_ser(long v) { return std::to_string(v); }
static std::string __ih_ser(long long v) { return std::to_string(v); }
static std::string __ih_ser(unsigned v) { return std::to_string(v); }
static std::string __ih_ser(unsigned long v) { return std::to_string(v); }
static std::string __ih_ser(unsigned long long v) { return std::to_string(v); }
static std::string __ih_ser(bool v) { return v ? "true" : "false"; }
static std::string __ih_ser(char v) { return __ih_q(std::string(1, v)); }
static std::string __ih_ser(double v) { if (std::isnan(v) || std::isinf(v)) return "null"; std::ostringstream o; o << std::setprecision(12) << v; return o.str(); }
static std::string __ih_ser(const std::string& v) { return __ih_q(v); }
static std::string __ih_ser(const char* v) { return __ih_q(v ? std::string(v) : std::string()); }
template <class T> static std::string __ih_ser(const std::vector<T>& v) {
  std::string o = "[";
  for (size_t i = 0; i < v.size(); i++) { if (i) o += ","; o += __ih_ser(static_cast<const T&>(v[i])); }
  return o + "]";
}
${fns.join("\n")}
int main() {
${tests.map((_, i) => `  __ih_t${i}();`).join("\n")}
  __ih_emit("{\\"t\\":\\"done\\"}");
  return 0;
}
`;
  return { source, stdin: "" };
}

// ------------------------------------------------------------------- ENTRY

export const BENCH_LANGUAGES: HarnessLanguage[] = ["python", "javascript"];

export function buildSubmission(
  language: HarnessLanguage,
  candidate: string,
  problem: BankProblem,
  tests: BankTest[],
  opts: { nonce: string; bench: boolean; testTimeoutSec: number }
): BuiltSubmission {
  if (language === "java") return buildJava(candidate, problem, tests, opts.nonce);
  if (language === "cpp") return buildCpp(candidate, problem, tests, opts.nonce);

  const cfg: DriverConfig = {
    nonce: opts.nonce,
    fn: problem.signature.fn,
    tests: tests.map((t) => ({ args: t.args })),
    testTimeoutSec: opts.testTimeoutSec,
    captureStdout: true,
    bench: opts.bench
      ? {
          sizes: problem.bench.sizes,
          args: problem.bench.args,
          budgetSec: 3.0,
          perCallCapSec: 0.35,
          callTimeoutSec: 2.5,
          memory: language === "python",
          reference: language === "python" ? problem.reference.python : problem.reference.javascript,
        }
      : null,
  };
  return language === "python" ? buildPython(candidate, cfg) : buildJavascript(candidate, cfg);
}
