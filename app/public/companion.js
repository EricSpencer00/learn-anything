const mathNamespace = 'http://www.w3.org/1998/Math/MathML';
const symbols = new Map(Object.entries({
  Delta: 'Δ', alpha: 'α', beta: 'β', gamma: 'γ', kappa: 'κ', omega: 'ω', pi: 'π', theta: 'θ',
  angle: '∠', approx: '≈', cdot: '⋅', le: '≤', ne: '≠', sum: '∑', times: '×', '|': '‖',
  '{': '{', '}': '}', ',': ',', '%': '%',
}));
const functionNames = new Set(['cos', 'sin', 'max', 'min']);
const stretchy = new Set(['left', 'right', 'bigl', 'bigr']);

function mathNode(document, name, value) {
  const node = document.createElementNS(mathNamespace, name);
  if (typeof value === 'string') node.textContent = value;
  else if (value) node.append(...value);
  return node;
}

// The companions use a small TeX subset. Build native MathML without interpreting
// HTML, macro definitions, links, or styles from mathematical input.
function formula(document, expression, display) {
  const tokens = expression.match(/[0-9]+(?:\.[0-9]+)?|\\(?:[A-Za-z]+|.)|[^\s]/gu) || [];
  let index = 0;
  const make = (name, value) => mathNode(document, name, value);
  const row = (nodes) => nodes.length === 1 ? nodes[0] : make('mrow', nodes);

  function consumeGroup(depth) {
    if (tokens[index++] !== '{') throw new Error('expected group');
    const content = sequence(depth + 1);
    if (tokens[index++] !== '}') throw new Error('unclosed group');
    return row(content);
  }

  function operatorName() {
    if (tokens[index++] !== '{') throw new Error('expected operator name');
    const name = [];
    while (index < tokens.length && tokens[index] !== '}') name.push(tokens[index++]);
    if (tokens[index++] !== '}') throw new Error('unclosed operator name');
    return name.join('');
  }

  function matrix(depth) {
    if (operatorName() !== 'bmatrix') throw new Error('unsupported matrix');
    const rows = [];
    let cells = [];
    while (index < tokens.length) {
      cells.push(make('mtd', [row(sequence(depth + 1, true))]));
      const next = tokens[index++];
      if (next === '&') continue;
      rows.push(make('mtr', cells));
      if (next === '\\end' && operatorName() === 'bmatrix') {
        const left = make('mo', '[');
        const right = make('mo', ']');
        left.setAttribute('stretchy', 'true');
        right.setAttribute('stretchy', 'true');
        return make('mrow', [left, make('mtable', rows), right]);
      }
      if (next !== '\\\\') throw new Error('unclosed matrix');
      cells = [];
    }
    throw new Error('unclosed matrix');
  }

  function atom(depth) {
    if (depth > 40) throw new Error('formula nested too deeply');
    if (tokens[index] === '{') return consumeGroup(depth);
    const token = tokens[index++];
    if (!token) throw new Error('missing expression');
    if (/^[0-9]/.test(token)) return make('mn', token);
    if (/^\p{L}$/u.test(token)) return make('mi', token);
    if (!token.startsWith('\\')) return make('mo', token === '-' ? '−' : token);

    const command = token.slice(1);
    if (command === 'frac') return make('mfrac', [atom(depth + 1), atom(depth + 1)]);
    if (command === 'sqrt') return make('msqrt', [atom(depth + 1)]);
    if (command === 'widehat') {
      const accent = make('mover', [atom(depth + 1), make('mo', '^')]);
      accent.setAttribute('accent', 'true');
      return accent;
    }
    if (command === 'operatorname') return make('mo', operatorName());
    if (command === 'begin') return matrix(depth);
    if (stretchy.has(command)) {
      const delimiter = atom(depth + 1);
      delimiter.setAttribute('stretchy', 'true');
      return delimiter;
    }
    if (functionNames.has(command)) return make('mo', command);
    if (!symbols.has(command)) throw new Error('unsupported command');
    const glyph = symbols.get(command);
    return make(/^\p{L}$/u.test(glyph) ? 'mi' : 'mo', glyph);
  }

  function sequence(depth, inMatrix = false) {
    const nodes = [];
    while (index < tokens.length && tokens[index] !== '}') {
      if (inMatrix && ['&', '\\\\', '\\end'].includes(tokens[index])) break;
      const base = atom(depth);
      let subscript;
      let superscript;
      while (tokens[index] === '_' || tokens[index] === '^') {
        const script = tokens[index++];
        if (script === '_') subscript = atom(depth + 1);
        else superscript = atom(depth + 1);
      }
      if (subscript && superscript) nodes.push(make('msubsup', [base, subscript, superscript]));
      else if (subscript) nodes.push(make('msub', [base, subscript]));
      else if (superscript) nodes.push(make('msup', [base, superscript]));
      else nodes.push(base);
    }
    return nodes;
  }

  try {
    const body = row(sequence(0));
    if (index !== tokens.length) throw new Error('unmatched group');
    const math = make('math', [body]);
    if (display) math.setAttribute('display', 'block');
    return math;
  } catch {
    const fallback = document.createElement('code');
    fallback.className = 'companion-math-source';
    fallback.textContent = expression;
    return fallback;
  }
}

function inline(parent, source, depth = 0) {
  const document = parent.ownerDocument;
  if (depth > 20) {
    parent.append(source);
    return;
  }
  const tokens = /`([^`\n]+)`|\$([^$\n]+)\$|\*\*([^*]+)\*\*|\*([^*\n]+)\*|\[([^\]\n]+)\]\(([^\s)]+)\)/g;
  let previous = 0;
  for (const match of source.matchAll(tokens)) {
    const [, code, expression, strong, emphasis, label, href] = match;
    parent.append(source.slice(previous, match.index));
    previous = match.index + match[0].length;
    if (expression !== undefined) {
      parent.append(formula(document, expression, false));
    } else if (label !== undefined) {
      let url;
      try { url = new URL(href); } catch { /* Preserve malformed links as text. */ }
      if (url?.protocol === 'https:' && !url.username && !url.password) {
        const anchor = document.createElement('a');
        anchor.href = url.href;
        anchor.rel = 'noreferrer';
        anchor.textContent = label;
        parent.append(anchor);
      } else {
        parent.append(match[0]);
      }
    } else {
      const node = document.createElement(code !== undefined ? 'code' : strong !== undefined ? 'strong' : 'em');
      if (code !== undefined) node.textContent = code;
      else inline(node, strong ?? emphasis, depth + 1);
      parent.append(node);
    }
  }
  parent.append(source.slice(previous));
}

const headingPattern = /^(#{1,6}) +(.+)$/;
const listPattern = /^(\d+[.)]|[-+*]) +(.*)$/;
const solutionLabel = /^\*\*Worked solutions?\.?\*\*\s*(.*)$/i;
const mathFence = /^\$\$(.*?)\s*$/;
const codeFence = /^(`{3,}|~{3,})/;
const mastery = /^\*\*Mastery check\.\*\*/i;
const reference = /^(?:Course reference\s+)?\[[^\]]+\]\(https:\/\/[^)]+\)\s*$/;

export function renderCompanion(container, text) {
  const document = container.ownerDocument;
  const content = document.createElement('div');
  content.className = 'companion-content';
  const lines = text.split(/\r?\n/);
  let index = 0;
  let headingLevel = 0;
  let solutionsLevel = 0;
  let solution;

  const element = (parent, name, value) => {
    const node = document.createElement(name);
    if (value !== undefined) inline(node, value);
    parent.append(node);
    return node;
  };

  function disclosure(label) {
    const details = element(content, 'details');
    details.className = 'companion-solution';
    element(details, 'summary', label);
    return element(details, 'div');
  }

  function tableCells(line) {
    return line.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim());
  }

  function startsTable(at) {
    return lines[at]?.trimStart().startsWith('|')
      && lines[at + 1]?.trimStart().startsWith('|')
      && tableCells(lines[at + 1]).every(cell => /^:?-{3,}:?$/.test(cell));
  }

  const target = () => solution?.body ?? content;

  function paragraphBoundary(value, at) {
    return !value || headingPattern.test(value) || listPattern.test(value) || codeFence.test(value)
      || mathFence.test(value) || solutionLabel.test(value) || startsTable(at);
  }

  while (index < lines.length) {
    const line = lines[index++].trim();
    if (!line) continue;
    const heading = line.match(headingPattern);
    const workedLine = line.match(solutionLabel);
    const equation = line.match(mathFence);
    const code = line.match(codeFence);
    const listItem = line.match(listPattern);

    if (heading) {
      const level = heading[1].length;
      const title = heading[2];
      if (solutionsLevel && level <= solutionsLevel) solutionsLevel = 0;
      if (solution && level <= solution.level) solution = undefined;
      if (/^worked solutions$/i.test(title)) {
        solutionsLevel = level;
        element(content, `h${level}`, title);
      } else if (/^worked solution$/i.test(title)) {
        solution = { level: headingLevel, body: disclosure(title) };
      } else if (solutionsLevel && level === solutionsLevel + 1) {
        solution = { level, body: disclosure(`Solution ${title}`) };
      } else {
        element(target(), `h${level}`, title);
        headingLevel = level;
      }
    } else if (workedLine) {
      solution = { level: headingLevel, body: disclosure('Worked solution') };
      if (workedLine[1]) element(target(), 'p', workedLine[1]);
    } else if (mastery.test(line)) {
      solution = undefined;
      const [prompt, answer] = line.split(/\*\*Check your reasoning\.\*\*/i);
      element(content, 'p', prompt.trim());
      if (answer?.trim()) element(disclosure('Check your reasoning'), 'p', answer.trim());
    } else if (equation) {
      const wrapper = element(target(), 'div');
      wrapper.className = 'companion-math';
      const body = [];
      if (equation[1].endsWith('$$')) {
        body.push(equation[1].slice(0, -2));
      } else {
        body.push(equation[1]);
        while (index < lines.length && lines[index].trim() !== '$$') body.push(lines[index++]);
        if (index < lines.length) index++;
      }
      wrapper.append(formula(document, body.join('\n').trim(), true));
    } else if (code) {
      const body = [];
      while (index < lines.length && !lines[index].trim().startsWith(code[1])) body.push(lines[index++]);
      if (index < lines.length) index++;
      const pre = element(target(), 'pre');
      element(pre, 'code').textContent = body.join('\n');
    } else if (listItem) {
      const ordered = /^\d/.test(listItem[1]);
      const list = element(target(), ordered ? 'ol' : 'ul');
      const start = Number.parseInt(listItem[1], 10);
      if (ordered && start > 1) list.start = start;
      let item = listItem;
      while (item) {
        const body = [item[2]];
        while (index < lines.length && /^\s+\S/.test(lines[index]) && !listPattern.test(lines[index].trim())) {
          body.push(lines[index++].trim());
        }
        element(list, 'li', body.join(' '));
        const next = lines[index]?.trim().match(listPattern);
        item = next && /^\d/.test(next[1]) === ordered ? next : null;
        if (item) index++;
      }
    } else if (startsTable(index - 1)) {
      const columns = tableCells(line);
      const alignment = tableCells(lines[index++]).map(cell => {
        if (cell.startsWith(':') && cell.endsWith(':')) return 'center';
        return cell.endsWith(':') ? 'right' : 'left';
      });
      const wrapper = element(target(), 'div');
      wrapper.className = 'companion-table';
      wrapper.tabIndex = 0;
      wrapper.setAttribute('role', 'region');
      wrapper.setAttribute('aria-label', 'Scrollable table');
      const table = element(wrapper, 'table');
      const headers = element(element(table, 'thead'), 'tr');
      columns.forEach((column, i) => {
        const header = element(headers, 'th', column);
        header.scope = 'col';
        header.setAttribute('data-align', alignment[i]);
      });
      const body = element(table, 'tbody');
      while (index < lines.length && lines[index].trimStart().startsWith('|')) {
        const row = element(body, 'tr');
        const cells = tableCells(lines[index++]);
        columns.forEach((_, i) => element(row, 'td', cells[i] ?? '').setAttribute('data-align', alignment[i]));
      }
    } else {
      if (reference.test(line)) solution = undefined;
      const body = [line];
      while (index < lines.length && !paragraphBoundary(lines[index].trim(), index)
        && !mastery.test(lines[index].trim()) && !reference.test(lines[index].trim())) {
        body.push(lines[index++].trim());
      }
      element(target(), 'p', body.join(' '));
    }
  }
  container.replaceChildren(content);
}
