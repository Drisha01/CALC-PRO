/* ─── State ─── */
const state = {
  expr: "0",
  result: null,
  history: JSON.parse(localStorage.getItem("calc_history") || "[]"),
  mode: "standard",
  justEvaluated: false,
  openBrackets: 0,
};

/* ─── DOM ─── */
const exprEl      = document.getElementById("expression");
const previewEl   = document.getElementById("result-preview");
const modeBadge   = document.getElementById("mode-badge");
const histList    = document.getElementById("history-list");
const rippleCont  = document.getElementById("ripple-container");

/* ─── Operator display ↔ real ─── */
const DISPLAY_TO_REAL = { "×": "*", "÷": "/", "−": "-" };
const REAL_TO_DISPLAY = { "*": "×", "/": "÷", "-": "−" };

function toReal(str) {
  return str.replace(/[×÷−]/g, m => DISPLAY_TO_REAL[m] || m);
}

/* ─── Render ─── */
function render() {
  exprEl.textContent = state.expr;
  // Adjust font size
  const len = state.expr.length;
  exprEl.className = len > 18 ? "expression xsmall" : len > 12 ? "expression small" : "expression";
  // Live preview
  try {
    const real = toReal(state.expr);
    if (/[+\-*/]/.test(real) && !/[+\-*/]$/.test(real.trim())) {
      const res = evaluate(real);
      previewEl.textContent = "= " + formatNum(res);
      state.result = res;
    } else {
      previewEl.textContent = "";
      state.result = null;
    }
  } catch {
    previewEl.textContent = "";
    state.result = null;
  }
}

function formatNum(n) {
  if (typeof n !== "number" || isNaN(n)) return "Error";
  if (!isFinite(n)) return n > 0 ? "∞" : "−∞";
  if (Math.abs(n) > 1e12 || (Math.abs(n) < 1e-6 && n !== 0)) {
    return n.toExponential(6).replace(/\.?0+e/, "e");
  }
  // Up to 10 significant digits
  const str = parseFloat(n.toPrecision(10)).toString();
  return str;
}

function evaluate(expr) {
  // Safe math evaluation
  const sanitized = expr.replace(/[^0-9+\-*/.()%e]/g, "");
  return Function('"use strict"; return (' + sanitized + ')')();
}

/* ─── Input handling ─── */
function appendVal(val) {
  const ops = ["+", "−", "×", "÷"];
  const isOp = ops.includes(val);

  if (state.justEvaluated && !isOp) {
    state.expr = val === "." ? "0." : val;
    state.justEvaluated = false;
  } else if (state.justEvaluated && isOp) {
    // Continue calculation from result
    state.expr = formatNum(state.result) + val;
    state.justEvaluated = false;
  } else {
    if (state.expr === "0" && !isOp && val !== ".") {
      state.expr = val;
    } else if (isOp && ops.includes(state.expr.slice(-1))) {
      // Replace last operator
      state.expr = state.expr.slice(0, -1) + val;
    } else {
      state.expr += val;
    }
  }
  render();
}

function doAction(action) {
  switch (action) {
    case "clear":
      state.expr = "0";
      state.result = null;
      state.justEvaluated = false;
      state.openBrackets = 0;
      render();
      break;
    case "del":
      if (state.justEvaluated) { state.expr = "0"; state.justEvaluated = false; }
      else if (state.expr.length <= 1) state.expr = "0";
      else state.expr = state.expr.slice(0, -1);
      render();
      break;
    case "percent": {
      try {
        const val = evaluate(toReal(state.expr));
        state.expr = formatNum(val / 100);
        state.justEvaluated = true;
      } catch { shake(); }
      render();
      break;
    }
    case "sign": {
      try {
        const val = evaluate(toReal(state.expr));
        state.expr = formatNum(-val);
        state.justEvaluated = true;
      } catch { shake(); }
      render();
      break;
    }
    case "equal":
      doEqual();
      break;
    case "sin":  sciFunc("sin"); break;
    case "cos":  sciFunc("cos"); break;
    case "tan":  sciFunc("tan"); break;
    case "sqrt": sciFunc("sqrt"); break;
    case "log":  sciFunc("log"); break;
    case "ln":   sciFunc("ln"); break;
    case "pow2": sciFunc("pow2"); break;
    case "pow3": sciFunc("pow3"); break;
    case "pi":
      appendDisplayVal("3.14159265358979");
      break;
    case "e":
      appendDisplayVal("2.71828182845905");
      break;
    case "inv":  sciFunc("inv"); break;
    case "abs":  sciFunc("abs"); break;
    case "bracket-open":
      state.openBrackets++;
      if (state.expr === "0") state.expr = "(";
      else state.expr += "(";
      render();
      break;
    case "bracket-close":
      if (state.openBrackets > 0) {
        state.openBrackets--;
        state.expr += ")";
        render();
      }
      break;
  }
}

function appendDisplayVal(val) {
  if (state.expr === "0") state.expr = val;
  else state.expr += val;
  render();
}

function sciFunc(fn) {
  try {
    const val = evaluate(toReal(state.expr));
    let res;
    switch (fn) {
      case "sin":  res = Math.sin(val * Math.PI / 180); break;
      case "cos":  res = Math.cos(val * Math.PI / 180); break;
      case "tan":  res = Math.tan(val * Math.PI / 180); break;
      case "sqrt": res = Math.sqrt(val); break;
      case "log":  res = Math.log10(val); break;
      case "ln":   res = Math.log(val); break;
      case "pow2": res = Math.pow(val, 2); break;
      case "pow3": res = Math.pow(val, 3); break;
      case "inv":  res = 1 / val; break;
      case "abs":  res = Math.abs(val); break;
      default: return;
    }
    const label = `${fn}(${formatNum(val)})`;
    addHistory(label, res);
    state.expr = formatNum(res);
    state.justEvaluated = true;
    render();
  } catch { shake(); }
}

function doEqual() {
  if (state.justEvaluated) return;
  const original = state.expr;
  try {
    const val = evaluate(toReal(state.expr));
    if (isNaN(val) || !isFinite(val)) { shake(); return; }
    const res = formatNum(val);
    addHistory(original, val);
    state.expr = res;
    state.result = val;
    state.justEvaluated = true;
    state.openBrackets = 0;
    // Flash accent
    exprEl.style.color = "var(--accent)";
    setTimeout(() => { exprEl.style.color = ""; }, 300);
    render();
  } catch { shake(); }
}

/* ─── History ─── */
function addHistory(expr, result) {
  const item = { expr, result, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) };
  state.history.unshift(item);
  if (state.history.length > 50) state.history.pop();
  localStorage.setItem("calc_history", JSON.stringify(state.history));
  renderHistory();
}

function renderHistory() {
  if (state.history.length === 0) {
    histList.innerHTML = '<div class="no-history">No calculations yet.</div>';
    return;
  }
  histList.innerHTML = state.history.map((item, i) => `
    <div class="hist-item" data-index="${i}">
      <div class="hist-expr">${item.expr} <span style="color:var(--text-muted);font-size:10px;margin-left:6px">${item.time}</span></div>
      <div class="hist-result">= ${formatNum(item.result)}</div>
    </div>
  `).join("");
  // Click to restore
  histList.querySelectorAll(".hist-item").forEach(el => {
    el.addEventListener("click", () => {
      const item = state.history[parseInt(el.dataset.index)];
      state.expr = formatNum(item.result);
      state.justEvaluated = true;
      switchMode("standard");
      render();
    });
  });
}

document.getElementById("clear-hist").addEventListener("click", () => {
  state.history = [];
  localStorage.removeItem("calc_history");
  renderHistory();
});

/* ─── Mode switching ─── */
function switchMode(mode) {
  state.mode = mode;
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.dataset.mode === mode));
  document.getElementById("keypad-standard").classList.toggle("hidden", mode !== "standard");
  document.getElementById("keypad-scientific").classList.toggle("hidden", mode !== "scientific");
  document.getElementById("keypad-history").classList.toggle("hidden", mode !== "history");
  modeBadge.textContent = mode.toUpperCase();
  if (mode === "history") renderHistory();
}
document.querySelectorAll(".tab").forEach(tab => {
  tab.addEventListener("click", () => switchMode(tab.dataset.mode));
});

/* ─── Key listeners ─── */
document.getElementById("calculator").addEventListener("click", e => {
  const key = e.target.closest(".key");
  if (!key) return;
  const action = key.dataset.action;
  const val    = key.dataset.val;
  if (action) doAction(action);
  else if (val !== undefined) appendVal(val);
  spawnRipple(e);
  keyPulse(key);
});

/* ─── Copy button ─── */
document.getElementById("copy-btn").addEventListener("click", () => {
  navigator.clipboard.writeText(state.expr).then(() => showToast("Copied!")).catch(() => {});
});

/* ─── Ripple ─── */
function spawnRipple(e) {
  const r = document.createElement("div");
  r.className = "ripple";
  const size = 40;
  r.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - size/2}px;top:${e.clientY - size/2}px`;
  rippleCont.appendChild(r);
  setTimeout(() => r.remove(), 500);
}

/* ─── Key pulse ─── */
function keyPulse(el) {
  el.style.transition = "transform 0.08s, box-shadow 0.08s";
  el.style.transform = "scale(0.93)";
  el.style.boxShadow = "0 0 14px rgba(0,245,196,0.18)";
  setTimeout(() => {
    el.style.transform = "";
    el.style.boxShadow = "";
    el.style.transition = "";
  }, 120);
}

/* ─── Shake ─── */
function shake() {
  const calc = document.getElementById("calculator");
  calc.classList.remove("shake");
  void calc.offsetWidth;
  calc.classList.add("shake");
  setTimeout(() => calc.classList.remove("shake"), 350);
}

/* ─── Toast ─── */
function showToast(msg) {
  const existing = document.querySelector(".toast");
  if (existing) existing.remove();
  const t = document.createElement("div");
  t.className = "toast"; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2000);
}

/* ─── Keyboard support ─── */
document.addEventListener("keydown", e => {
  if (e.key >= "0" && e.key <= "9") appendVal(e.key);
  else if (e.key === ".") appendVal(".");
  else if (e.key === "+") appendVal("+");
  else if (e.key === "-") appendVal("−");
  else if (e.key === "*") appendVal("×");
  else if (e.key === "/") { e.preventDefault(); appendVal("÷"); }
  else if (e.key === "%" ) doAction("percent");
  else if (e.key === "Enter" || e.key === "=") doAction("equal");
  else if (e.key === "Backspace") doAction("del");
  else if (e.key === "Escape") doAction("clear");
  else if (e.key === "(") doAction("bracket-open");
  else if (e.key === ")") doAction("bracket-close");
});

/* ─── Init ─── */
render();
renderHistory();
