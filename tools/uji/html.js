// Parser HTML kecil + pencocok selector sederhana, untuk menguji plugin
// Kouhi di Node tanpa aplikasi.
//
// Yang didukung: tag, #id, .kelas, [atribut], gabungan (mis. a.chapter[href]),
// keturunan (spasi), dan daftar selector dipisah koma (mis. "h1, .title").

const VOID = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta",
  "param", "source", "track", "wbr",
]);

const RAW = new Set(["script", "style", "textarea", "title"]);

function parse(html) {
  const root = { tag: "#root", attrs: {}, children: [], parent: null };
  let node = root;
  let i = 0;
  const lower = html.toLowerCase();
  while (i < html.length) {
    const lt = html.indexOf("<", i);
    if (lt < 0) {
      addText(node, html.slice(i));
      break;
    }
    if (lt > i) addText(node, html.slice(i, lt));

    if (html.startsWith("<!--", lt)) {
      const end = html.indexOf("-->", lt + 4);
      i = end < 0 ? html.length : end + 3;
      continue;
    }
    if (html.startsWith("<!", lt) || html.startsWith("<?", lt)) {
      const end = html.indexOf(">", lt);
      i = end < 0 ? html.length : end + 1;
      continue;
    }
    if (html[lt + 1] === "/") {
      const end = html.indexOf(">", lt);
      const name = html.slice(lt + 2, end).trim().toLowerCase();
      let p = node;
      while (p && p.tag !== name) p = p.parent;
      if (p && p.parent) node = p.parent;
      i = end < 0 ? html.length : end + 1;
      continue;
    }

    // buka tag
    let j = lt + 1;
    let name = "";
    while (j < html.length && /[a-zA-Z0-9:_-]/.test(html[j])) name += html[j++];
    name = name.toLowerCase();
    const attrs = {};
    let selfClose = false;
    while (j < html.length) {
      while (j < html.length && /\s/.test(html[j])) j++;
      if (html[j] === ">") { j++; break; }
      if (html[j] === "/" && html[j + 1] === ">") { selfClose = true; j += 2; break; }
      let key = "";
      while (j < html.length && !/[\s=>]/.test(html[j])) key += html[j++];
      key = key.toLowerCase();
      while (j < html.length && /\s/.test(html[j])) j++;
      let val = "";
      if (html[j] === "=") {
        j++;
        while (j < html.length && /\s/.test(html[j])) j++;
        const q = html[j];
        if (q === '"' || q === "'") {
          const end = html.indexOf(q, j + 1);
          val = html.slice(j + 1, end < 0 ? html.length : end);
          j = end < 0 ? html.length : end + 1;
        } else {
          while (j < html.length && !/[\s>]/.test(html[j])) val += html[j++];
        }
      }
      if (key) attrs[key] = val;
    }

    const el = { tag: name, attrs, children: [], parent: node, text: "" };
    node.children.push(el);
    i = j;

    if (RAW.has(name)) {
      const close = lower.indexOf("</" + name, i);
      const end = close < 0 ? html.length : close;
      el.text = html.slice(i, end);
      const gt = html.indexOf(">", end);
      i = gt < 0 ? html.length : gt + 1;
      continue;
    }
    if (!selfClose && !VOID.has(name)) node = el;
  }
  return root;
}

function addText(node, text) {
  if (!text) return;
  node.children.push({ tag: "#text", text, attrs: {}, children: [], parent: node });
}

function textOf(el) {
  if (el.tag === "#text") return el.text;
  let out = el.text || "";
  for (const c of el.children) out += textOf(c);
  return out;
}

function walk(el, fn) {
  for (const c of el.children) {
    if (c.tag === "#text") continue;
    fn(c);
    walk(c, fn);
  }
}

function parts(selector) {
  return selector.trim().split(/\s+/).map((tok) => {
    const m = { tag: null, id: null, cls: [], attrs: [] };
    const re = /([a-zA-Z0-9:_-]+)?((?:[.#][a-zA-Z0-9_-]+|\[[^\]]+\])*)/g;
    const head = tok.match(re)[0];
    const tag = head.match(/^[a-zA-Z0-9:_-]+/);
    if (tag) m.tag = tag[0].toLowerCase();
    const cls = head.match(/\.[a-zA-Z0-9_-]+/g) || [];
    m.cls = cls.map((c) => c.slice(1));
    const ids = head.match(/#[a-zA-Z0-9_-]+/g) || [];
    if (ids.length) m.id = ids[ids.length - 1].slice(1);
    const at = head.match(/\[[^\]]+\]/g) || [];
    m.attrs = at.map((a) => a.slice(1, -1).split("=")[0].trim().toLowerCase());
    return m;
  });
}

function matches(el, m) {
  if (m.tag && el.tag !== m.tag) return false;
  if (m.id && el.attrs.id !== m.id) return false;
  if (m.cls.length) {
    const own = (el.attrs.class || "").split(/\s+/);
    for (const c of m.cls) if (!own.includes(c)) return false;
  }
  for (const a of m.attrs) if (!(a in el.attrs)) return false;
  return true;
}

function selectSatu(root, selector) {
  const chain = parts(selector);
  let current = [root];
  for (const m of chain) {
    const next = [];
    for (const base of current) {
      walk(base, (el) => {
        if (matches(el, m)) next.push(el);
      });
    }
    current = next;
    if (!current.length) break;
  }
  return current;
}

// Daftar selector dipisah koma: gabungkan hasil, selector pertama lebih dulu,
// tanpa elemen kembar.
function select(root, selector) {
  const grup = String(selector)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (grup.length <= 1) return selectSatu(root, grup[0] || String(selector));
  const hasil = [];
  const terlihat = new Set();
  for (const g of grup) {
    for (const el of selectSatu(root, g)) {
      if (terlihat.has(el)) continue;
      terlihat.add(el);
      hasil.push(el);
    }
  }
  return hasil;
}

function squish(s) {
  return String(s == null ? "" : s).replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

function create(html) {
  const doc = parse(html);
  return {
    selectText(_html, selector) {
      return select(doc, selector).map((el) => squish(textOf(el)));
    },
    selectAttr(_html, selector, attr) {
      return select(doc, selector).map((el) => (el.attrs[String(attr).toLowerCase()] ?? ""));
    },
    selectHtml(_html, selector) {
      return select(doc, selector).length;
    },
  };
}

module.exports = { create, select, parse, textOf };
