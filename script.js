const $ = s => document.querySelector(s);

let expr = '', last = null, mem = 0, deg = true, err = '', tape = [];

try {
  tape = JSON.parse(localStorage.getItem('tc') || '[]');
} catch(e) {}

const save = () => {
  try {
    localStorage.setItem('tc', JSON.stringify(tape));
  } catch(e) {}
};

const esc = s => String(s).replace(/[&<>"]/g, c =>
  '&#' + c.charCodeAt(0) + ';'
);

const show = e => e.replace(/sqrt\(/g, '√(');

const raw = v => {
  const s = String(+(+v).toPrecision(12));
  return s.includes('e')
    ? s.replace(/e\+?(-?\d+)/, '×10^($1)')
    : s;
};

const disp = v => {
  const a = Math.abs(v);
  if (v !== 0 && (a >= 1e15 || a < 1e-7))
    return (+v).toExponential(6).replace(/\.?0+e/, 'e');

  return (+v).toLocaleString('en-IN', {
    maximumFractionDigits: 10
  });
};

const open = e =>
  Math.max(0, (e.match(/\(/g) || []).length -
  (e.match(/\)/g) || []).length);

function fact(x) {
  if (x < 0 || !Number.isInteger(x))
    throw Error('Math error');

  if (x > 170) return Infinity;

  let r = 1;
  for (let i = 2; i <= x; i++) r *= i;
  return r;
}

function evaluate(src) {
  const R = x => deg ? x * Math.PI / 180 : x;
  const D = x => deg ? x * 180 / Math.PI : x;

  const C = {
    pi: Math.PI,
    'π': Math.PI,
    e: Math.E,
    ans: last || 0
  };

  const F = {
    sin: x => Math.sin(R(x)),
    cos: x => Math.cos(R(x)),
    tan: x => {
      if (deg && Math.abs(x % 180) === 90)
        throw Error('Math error');
      return Math.tan(R(x));
    },
    asin: x => D(Math.asin(x)),
    acos: x => D(Math.acos(x)),
    atan: x => D(Math.atan(x)),
    ln: Math.log,
    log: Math.log10,
    sqrt: Math.sqrt,
    cbrt: Math.cbrt,
    abs: Math.abs,
    exp: Math.exp
  };

  const s = src.replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/√/g, 'sqrt');

  const t = [];
  const re = /\s*(?:(\d+\.?\d*|\.\d+)|([a-zπ]+)|(.))/gy;
  let m;

  while (m = re.exec(s)) {
    if (m[1] !== undefined)
      t.push({ n: parseFloat(m[1]) });
    else if (m[2])
      t.push({ id: m[2] });
    else
      t.push({ op: m[3] });
  }

  let i = 0;
  const isOp = o => t[i] && t[i].op === o;

  function ex() {
    let v = term();

    while (isOp('+') || isOp('-')) {
      const o = t[i++].op;
      const r = term();
      v = o === '+' ? v + r : v - r;
    }
    return v;
  }

  function term() {
    let v = un();

    for (;;) {
      if (isOp('*') || isOp('/')) {
        const o = t[i++].op;
        const r = un();
        v = o === '*' ? v * r : v / r;
      }
      else if (t[i] &&
        (t[i].n !== undefined || t[i].id || isOp('('))) {
        v *= un();
      }
      else break;
    }
    return v;
  }

  function un() {
    if (isOp('-')) {
      i++;
      return -un();
    }
    if (isOp('+')) {
      i++;
      return un();
    }
    return pw();
  }

  function pw() {
    const b = po();
    if (isOp('^')) {
      i++;
      return Math.pow(b, un());
    }
    return b;
  }

  function po() {
    let v = pr();

    while (isOp('!') || isOp('%'))
      v = t[i++].op === '!' ? fact(v) : v / 100;

    return v;
  }

  function pr() {
    const k = t[i++];

    if (!k) throw Error('Adhura expression');

    if (k.n !== undefined) return k.n;

    if (k.op === '(') {
      const v = ex();
      if (isOp(')')) i++;
      return v;
    }

    if (k.id) {
      if (k.id in C) return C[k.id];

      const f = F[k.id];

      if (!f || !isOp('('))
        throw Error('Galat expression');

      i++;
      const v = ex();
      if (isOp(')')) i++;

      return f(v);
    }

    throw Error('Galat expression');
  }

  let v = ex();

  if (i < t.length)
    throw Error('Galat expression');

  if (!isFinite(v) || isNaN(v))
    throw Error('Math error');

  return Math.abs(v) < 1e-12 ? 0 : +v.toPrecision(12);
}

function cur() {
  if (!expr) return last;

  try {
    const e = expr.replace(/[+−×÷^(]+$/, '');
    if (!e) return null;
    return evaluate(e + ')'.repeat(open(e)));
  } catch(x) {
    return null;
  }
}

function paint() {
  $('#expr').textContent = show(expr).slice(-34) || ' ';

  const v = cur();
  const r = $('#res');

  const txt = err || (
    v === null ? (expr ? '…' : '0') : disp(v)
  );

  r.textContent = txt;
  r.className = err ? 'err' : '';

  r.style.fontSize = err ? '' :
    txt.length > 13 ? '30px' :
    txt.length > 9 ? '40px' : '';

  $('#mf').hidden = mem === 0;
  $('#dg').textContent = deg ? 'DEG' : 'RAD';

  document.querySelector('[data-v=":deg"]').textContent =
    deg ? 'DEG' : 'RAD';
}

function renderTape(newest) {
  const ol = $('#roll');

  ol.innerHTML = tape.length
    ? tape.map((t, i) =>
      `<li${newest && i === tape.length - 1 ? ' class="new"' : ''}>
        <button class="ex" data-e="${i}">${esc(show(t.e))}</button>
        <button class="rs" data-r="${i}">= ${esc(t.d)}</button>
      </li>`
    ).join('')
    : '<li class="empty">Pehli calculation yahan print hogi.</li>';

  ol.scrollTop = ol.scrollHeight;

  $('#tot').textContent = disp(
    +tape.reduce((a, t) => a + t.v, 0).toPrecision(12)
  );
}

function put(s) {
  const isOp = /^[+−×÷^%!]/.test(s);

  if (isOp && !expr) {
    if (last === null) {
      if (s !== '−') return;
    } else {
      expr = raw(last);
    }
  }

  if (/^[+−×÷^]$/.test(s) &&
    /[+−×÷^]$/.test(expr) &&
    !(s === '−' && /[×÷^]$/.test(expr))) {
    expr = expr.slice(0, -1) + s;
    return;
  }

  if (s === '.') {
    if (/\.\d*$/.test(expr)) return;
    if (!/\d$/.test(expr)) s = '0.';
  }

  if (expr.length < 90) expr += s;
}

function putNum(s) {
  expr = expr.replace(/[\d.]+$/, '') + s;
}

function equals() {
  if (!expr) return;

  const full = expr + ')'.repeat(open(expr));

  try {
    const v = evaluate(full);

    tape.push({
      e: full,
      v,
      d: disp(v)
    });

    if (tape.length > 200) tape.shift();

    last = v;
    expr = '';

    save();
    renderTape(true);
  } catch(x) {
    err = x.message;
  }
}

function wrapCur(f) {
  const e = expr || (last !== null ? raw(last) : '');
  if (e) expr = f(e);
}

const ACTS = {
  ':ac': () => {
    if (expr) expr = '';
    else last = null;
  },

  ':bk': () => {
    const m = expr.match(
      /(?:a?sin|a?cos|a?tan|ln|log|sqrt|cbrt|abs|exp)\($/
    );

    expr = m
      ? expr.slice(0, -m[0].length)
      : expr.slice(0, -1);
  },

  ':eq': equals,

  ':neg': () => wrapCur(e =>
    /^−\(.*\)$/.test(e) ? e.slice(2, -1) : '−(' + e + ')'
  ),

  ':inv': () => wrapCur(e => '1÷(' + e + ')'),

  ':mc': () => { mem = 0; },

  ':mr': () => {
    if (mem !== 0) putNum(raw(mem));
  },

  ':m+': () => {
    const v = cur();
    if (v !== null) mem = +(mem + v).toPrecision(12);
  },

  ':m-': () => {
    const v = cur();
    if (v !== null) mem = +(mem - v).toPrecision(12);
  },

  ':deg': () => { deg = !deg; }
};

function act(v) {
  err = '';

  if (v[0] === ':')
    ACTS[v]();
  else
    put(v);

  paint();
}

const mk = (host, list) => {
  $(host).innerHTML = list.map(([l, v, c]) =>
    `<button class="k ${c || 'num'}" data-v="${v || l}">${l}</button>`
  ).join('');
};

mk('#mem', [
  ['MC', ':mc', 'fn'],
  ['MR', ':mr', 'fn'],
  ['M+', ':m+', 'fn'],
  ['M−', ':m-', 'fn'],
  ['DEG', ':deg', 'fn']
]);

mk('#sci', [
  ['sin', 'sin(', 'fn'],
  ['cos', 'cos(', 'fn'],
  ['tan', 'tan(', 'fn'],
  ['ln', 'ln(', 'fn'],
  ['log', 'log(', 'fn'],
  ['sin⁻¹', 'asin(', 'fn'],
  ['cos⁻¹', 'acos(', 'fn'],
  ['tan⁻¹', 'atan(', 'fn'],
  ['√', 'sqrt(', 'fn'],
  ['xʸ', '^', 'fn'],
  ['π', 'π', 'fn'],
  ['e', 'e', 'fn'],
  ['x!', '!', 'fn'],
  ['%', '%', 'fn'],
  ['x²', '^2', 'fn'],
  ['1/x', ':inv', 'fn'],
  ['|x|', 'abs(', 'fn'],
  ['10ˣ', '10^', 'fn'],
  ['eˣ', 'exp(', 'fn'],
  ['±', ':neg', 'fn']
]);

mk('#main', [
  ['AC', ':ac', 'fn'],
  ['(', '(', 'fn'],
  [')', ')', 'fn'],
  ['÷', '÷', 'op'],
  ['7'],
  ['8'],
  ['9'],
  ['×', '×', 'op'],
  ['4'],
  ['5'],
  ['6'],
  ['−', '−', 'op'],
  ['1'],
  ['2'],
  ['3'],
  ['+', '+', 'op'],
  ['0'],
  ['.'],
  ['⌫', ':bk', 'fn'],
  ['=', ':eq', 'eq']
]);

document.addEventListener('click', e => {
  const b = e.target.closest('[data-v]');
  if (b) return act(b.dataset.v);

  const x = e.target.closest('[data-e],[data-r]');

  if (x) {
    err = '';
    const t = tape[x.dataset.e ?? x.dataset.r];

    if (x.dataset.e !== undefined)
      expr = t.e;
    else
      putNum(raw(t.v));

    paint();
  }
});

$('#sc').onclick = e => {
  const on = e.target.getAttribute('aria-pressed') !== 'true';

  e.target.setAttribute('aria-pressed', on);
  $('#sci').hidden = !on;
};

$('#tear').onclick = () => {
  if (!tape.length) return;

  $('#tape').classList.add('tear');

  setTimeout(() => {
    tape = [];
    save();
    renderTape();
    $('#tape').classList.remove('tear');
  }, 320);
};

$('#copy').onclick = async e => {
  const txt = tape.map(t =>
    show(t.e) + ' = ' + t.d
  ).join('\n') + '\nTotal = ' + $('#tot').textContent;

  try {
    await navigator.clipboard.writeText(txt);
    e.target.textContent = 'Copied';
  } catch(x) {
    e.target.textContent = 'Copy nahi hua';
  }

  setTimeout(() => e.target.textContent = 'Copy', 1500);
};

const KM = {
  '*': '×',
  '/': '÷',
  '-': '−'
};

addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  const k = e.key;

  if (/^[0-9.()+\-*\/^%!]$/.test(k)) {
    e.preventDefault();
    act(KM[k] || k);
  }
  else if (k === 'Enter' || k === '=') {
    e.preventDefault();
    act(':eq');
  }
  else if (k === 'Backspace') {
    act(':bk');
  }
  else if (k === 'Escape') {
    act(':ac');
  }
});

renderTape();
paint();