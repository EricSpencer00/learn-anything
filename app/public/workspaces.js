import { learningTools } from "./learning-tools.js";
export const workspaceNames = {writing: "Writing desk", evidence: "Evidence notebook", latex: "LaTeX editor", logic: "Logic board", ...Object.fromEntries(Object.entries(learningTools).map(([key,tool]) => [key,tool.label]))};
const gates = {
  AND: (a, b) => a && b, OR: (a, b) => a || b, XOR: (a, b) => a !== b,
  NAND: (a, b) => !(a && b), NOR: (a, b) => !(a || b), NOT: a => !a,
};
function element(tag, text) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  return e;
}
function select(label, values, current, update) {
  const field = element("label", label), menu = element("select");
  menu.setAttribute("aria-label", label);
  for (const [value, text] of values) menu.add(new Option(text, value));
  menu.value = current;
  menu.onchange = () => update(menu.value);
  field.append(menu);
  return field;
}
function draftField(parent, label, value, save) {
  const field = element("label", label), input = element("textarea");
  input.value = value || "";
  input.maxLength = 6000;
  input.oninput = () => save(input.value);
  field.append(input);
  parent.append(field);
  return input;
}
function schematic(nodes, output) {
  const ns = "http://www.w3.org/2000/svg";
  function shape(tag, attributes, text) {
    const e = document.createElementNS(ns, tag);
    for (const [k,v] of Object.entries(attributes)) e.setAttribute(k,v);
    if (text) e.textContent = text;
    return e;
  }
  const width = 230 + nodes.length * 110;
  const svg = shape("svg", {width,height:140,role:"img","aria-label":"Circuit connections to output " + output});
  const ports = {A:[40,35],B:[40,105]};
  function wire(from,x,y) {
    const [sx,sy] = ports[from];
    svg.append(shape("path",{d:"M"+sx+" "+sy+" C"+(sx+30)+" "+sy+" "+(x-30)+" "+y+" "+x+" "+y,fill:"none",stroke:"#28796a","stroke-width":2}));
  }
  for (const [name,[x,y]] of Object.entries(ports)) svg.append(shape("text",{x:x-18,y:y+5},name));
  nodes.forEach((gate,index) => {
    const x = 90 + 110*index, y = index%2 ? 83 : 30, name = "G"+(index+1);
    wire(gate.a,x,y+10);
    if (gate.type !== "NOT") wire(gate.b,x,y+27);
    svg.append(shape("rect",{x,y,width:69,height:36,rx:6,fill:"#e5f1ef",stroke:"#28796a"}),
      shape("text",{x:x+34,y:y+23,"text-anchor":"middle"},gate.type),
      shape("text",{x:x+34,y:y-6,"text-anchor":"middle","font-size":12},name));
    ports[name] = [x+69,y+18];
  });
  wire(output,width-69,65);
  svg.append(shape("text",{x:width-66,y:70},"Output"));
  const view = element("div"); view.className = "truth-scroll"; view.append(svg); return view;
}
function board(parent, saved, target, save) {
  const nodes = (saved?.nodes || []).map(n => ({...n}));
  let output = saved?.output || "A";
  function redraw() {
    parent.replaceChildren();
    const wires = ["A", "B"];
    const options = values => values.map(v => [v, v]);
    const persist = () => { save({nodes, output}); redraw(); };
    for (const [index, node] of nodes.entries()) {
      const row = element("fieldset"), name = "G" + (index + 1);
      row.append(element("legend", name));
      row.append(select("Gate", options(Object.keys(gates)), node.type, v => { node.type = v; persist(); }));
      for (const [key, label] of [["a","Input 1"],["b","Input 2"]]) {
        if (key === "b" && node.type === "NOT") continue;
        row.append(select(label, options(wires), node[key], v => { node[key] = v; persist(); }));
      }
      wires.push(name);
      parent.append(row);
    }
    const add = element("button", "Add gate"), undo = element("button", "Remove last gate");
    add.disabled = nodes.length >= 16;
    add.onclick = () => { nodes.push({type:"AND", a:output, b:"B"}); output = "G" + nodes.length; persist(); };
    undo.disabled = !nodes.length;
    undo.onclick = () => { const removed = "G" + nodes.length; nodes.pop(); if (output === removed) output = nodes.length ? "G" + nodes.length : "A"; persist(); };
    parent.append(add, undo, select("Board output", options(wires), output, v => { output = v; persist(); }));
    parent.append(schematic(nodes,output));
    const table = element("table");
    table.append(element("caption", "Truth table"));
    const header = table.createTHead().insertRow();
    for (const key of [...wires, "Output", ...(target ? ["Target"] : [])]) header.append(element("th", key));
    const body = table.createTBody();
    let matches = 0;
    for (let i = 0; i < 4; i++) {
      const values = {A: Boolean(i & 2), B: Boolean(i & 1)};
      nodes.forEach((n,j) => { values["G" + (j+1)] = gates[n.type](values[n.a], values[n.b]); });
      const actual = Number(values[output]);
      if (target && actual === Number(target[i])) matches++;
      const row = body.insertRow();
      for (const value of [...wires.map(k => Number(values[k])), actual, ...(target ? [target[i]] : [])]) row.insertCell().textContent = value;
    }
    const scroll = element("div"); scroll.className = "truth-scroll"; scroll.append(table); parent.append(scroll);
    if (target) parent.append(element("p", matches + " of 4 input combinations match the target."));
  }
  redraw();
}
export function mountWorkspace(parent, lesson, record, save) {
  const data = {...record};
  const write = (key,value) => { data[key] = value; save({...data}); };
  const panel = element("div"); panel.className = "panel workbench";
  const stage = element("div");
  function show(mode) {
    stage.replaceChildren();
    stage.append(element("h3",workspaceNames[mode]));
    if (Object.hasOwn(learningTools,mode)) {
      learningTools[mode].mount(stage, {...data[mode]}, value => write(mode,value));
    } else if (mode === "logic") {
      stage.append(element("p","Connect A, B, or an earlier gate to each input. The table shows every signal for all four input combinations."));
      const canvas = element("div"); stage.append(canvas);
      board(canvas, data.logic, lesson.logicTarget, value => write("logic", value));
    } else if (mode === "latex") {
      const preview = element("div"); preview.className = "formula-preview";
      const render = source => {
        if (!source.trim()) { preview.textContent = "Your typeset equation appears here."; return; }
        try { window.katex.render(source, preview, {output:"mathml", displayMode:true, trust:false, maxExpand:300, maxSize:10}); }
        catch (e) { preview.textContent = e.message; }
      };
      const input = draftField(stage, "Equation source", data.latex, value => {write("latex",value); render(value);});
      input.placeholder = "\\frac{a}{b}"; input.spellcheck = false;
      stage.append(preview); render(input.value);
    } else if (mode === "evidence") {
      for (const [k,label] of [["source","Source or citation"],["evidence","Quotation or observation"],["interpretation","Interpretation and limits"]])
        draftField(stage,label,data[k],v => write(k,v));
    } else {
      draftField(stage,"Your draft",data.writing,v => write("writing",v));
    }
  }
  const mode = Object.hasOwn(workspaceNames,data.mode) ? data.mode : lesson.workspace || "writing";
  const picker = select("Workspace", [], mode, v => { write("mode",v); show(v); });
  const menu = picker.querySelector("select"), groups = new Map();
  for (const [id,label] of Object.entries(workspaceNames)) {
    const group = learningTools[id]?.group || "General";
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push([id,label]);
  }
  for (const group of [...groups.keys()].sort()) {
    const options = element("optgroup"); options.label = group;
    for (const [id,label] of groups.get(group).sort((a,b)=>a[1].localeCompare(b[1]))) options.append(new Option(label,id));
    menu.append(options);
  }
  menu.value = mode;
  panel.append(picker,element("p",lesson.question),stage);
  parent.replaceChildren(panel); show(mode);
}
