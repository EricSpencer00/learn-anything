import { modelTools } from "./model-tools.js";
import { textTools } from "./text-tools.js";
// Each tool owns one lesson draft and can be used with any course.
function node(tag, text) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  return el;
}
function field(parent, label, input) {
  const el = node("label",label);
  el.append(input);
  parent.append(el);
  input.setAttribute("aria-label",label);
}
function fractions(parent, data, save) {
  parent.append(node("p","Keep both wholes the same size. Change the number of pieces and the number shaded to compare the fractions."));
  const bars = [], result = node("output");
  function draw() {
    const values = [];
    for (const bar of bars) {
      const count = Number(bar.total.value), filled = Number(bar.filled.value);
      if (!Number.isInteger(count) || count < 1 || count > 20 || !bar.filled.value || !Number.isInteger(filled) || filled < 0 || filled > count) {
        bar.view.replaceChildren(); result.textContent = "Use 1–20 equal pieces and shade between zero and the total."; return;
      }
      values.push([filled,count]);
      bar.view.replaceChildren();
      for (let i=0;i<count;i++) bar.view.append(node("span"));
      Array.from(bar.view.children).forEach((part,i) => part.classList.toggle("shaded",i<filled));
    }
    const [[a,b],[c,d]] = values;
    const sign = a*d === b*c ? "=" : a*d < b*c ? "<" : ">";
    result.textContent = a+"/"+b+" "+sign+" "+c+"/"+d;
  }
  ["First","Second"].forEach((name,i) => {
    const group = node("fieldset"); group.append(node("legend",name+" whole"));
    const inputs = {};
    for (const [key,label,initial] of [["filled","Shaded",i+1],["total","Pieces",(i+1)*2]]) {
      const input = node("input"); input.type = "number"; input.min = key==="total" ? 1 : 0; input.max = 20;
      input.value = data[name+key] ?? initial;
      input.oninput = () => {data[name+key]=input.value; save(data); draw();};
      field(group,name+" "+label.toLowerCase(),input); inputs[key]=input;
    }
    const view=node("div"); view.className="fraction-strip"; group.append(view); parent.append(group);
    bars.push({...inputs,view});
  });
  parent.append(result); draw();
}
function inheritance(parent,data,save) {
  parent.append(node("p","Model one pea-plant trait with complete dominance. Y represents yellow seeds and y represents green seeds. Each parent contributes one allele."));
  const table=node("table"), result=node("output"), picks=[];
  function draw() {
    const [a,b]=picks.map(x=>x.value); table.replaceChildren();
    const header=table.createTHead().insertRow();
    for (const t of ["Alleles",...b]) header.append(node("th",t));
    let yellow=0;
    const body=table.createTBody();
    for (const allele of a) {
      const row=body.insertRow(); row.append(node("th",allele));
      for (const other of b) {
        const child=[allele,other].sort().join("");
        row.insertCell().textContent=child; if(child.includes("Y")) yellow++;
      }
    }
    result.textContent="Expected yellow: "+yellow*25+"%. Expected green: "+(4-yellow)*25+"%.";
  }
  for (const label of ["Parent 1","Parent 2"]) {
    const input=node("select");
    for (const g of ["YY","Yy","yy"]) input.add(new Option(g,g));
    input.value=data[label] ?? "Yy"; input.onchange=()=>{data[label]=input.value;save(data);draw();};
    field(parent,label,input); picks.push(input);
  }
  parent.append(table,result,node("p","These probabilities describe each offspring. A group of four can have a different mix.")); draw();
}
function statistics(parent,data,save) {
  const input=node("textarea"), result=node("output");
  input.maxLength=1600; input.value=data.values ?? "2, 3, 3, 4, 18";
  field(parent,"Observations, separated by spaces or commas",input);
  function draw() {
    const values=input.value.trim().split(/[\s,]+/).filter(Boolean).map(Number).sort((a,b)=>a-b);
    if (!values.length || !values.every(Number.isFinite)) {result.textContent="Enter finite numbers to summarize the sample.";return;}
    const n=values.length, mid=Math.floor(n/2), mean=values.reduce((sum,v)=>sum+v/n,0);
    const median=n%2 ? values[mid] : values[mid-1]/2+values[mid]/2;
    result.textContent="Count "+n+" · Mean "+Number(mean.toPrecision(6))+" · Median "+median+" · Minimum "+values[0]+" · Maximum "+values[n-1];
  }
  input.oninput=()=>{data.values=input.value;save(data);draw();};
  parent.append(result); draw();
}
function palette(parent,data,save) {
  parent.append(node("p","Mix red, green, and blue light. Try matching yellow before checking the channel values."));
  const sample=node("div"), out=node("output"), sliders=[];
  sample.className="color-sample";
  function draw() {
    const hex="#"+sliders.map(s=>Number(s.value).toString(16).padStart(2,"0")).join("");
    sample.style.backgroundColor=hex; out.textContent=hex.toUpperCase()+" · RGB "+sliders.map(s=>s.value).join(", ");
  }
  for (const name of ["Red","Green","Blue"]) {
    const input=node("input"); input.type="range"; input.max=255; input.value=data[name] ?? 96;
    input.oninput=()=>{data[name]=input.value;save(data);draw();}; field(parent,name,input); sliders.push(input);
  }
  parent.append(sample,out); draw();
}
function rhythm(parent,data,save) {
  parent.append(node("p","Compose one bar of 4/4. Each button marks an eighth-note pulse. Read the result aloud, clapping on each hit."));
  const steps=[...(data.steps ?? [true,false,true,false,true,false,true,false])], out=node("output"), grid=node("div");
  grid.className="rhythm-grid";
  function display() {
    Array.from(grid.children).forEach((button,i)=>button.setAttribute("aria-pressed",String(steps[i])));
    out.textContent=steps.map(on=>on?"hit":"rest").join(" · ");
  }
  ["1","1 and","2","2 and","3","3 and","4","4 and"].forEach((beat,i)=>{
    const button=node("button",beat); button.onclick=()=>{steps[i]=!steps[i];save({steps});display();}; grid.append(button);
  });
  parent.append(grid,out); display();
}
export const learningTools = {
  ...modelTools, ...textTools,
  fractions:{group:"Mathematics",label:"Fraction strips",mount:fractions}, inheritance:{group:"Life science",label:"Punnett square",mount:inheritance},
  statistics:{group:"Mathematics",label:"Data summary",mount:statistics}, palette:{group:"Visual arts",label:"RGB color mixer",mount:palette},
  rhythm:{group:"Music",label:"Rhythm grid",mount:rhythm}
};
