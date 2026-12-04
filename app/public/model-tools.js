// Each model maps its controls to labeled quantities and an optional scaled bar chart.
const format = new Intl.NumberFormat("en", {maximumSignificantDigits: 6});
const control = (label, value, min, max, step = 1) => ({label,value,min,max,step});
export const models = {
  placevalue: ["Place-value blocks","Mathematics","Trade ten ones for one ten. Watch which part of the total changes.",
    [control("Hundreds",1,0,9),control("Tens",2,0,9),control("Ones",4,0,9)],
    (h,t,u)=>[["Hundreds contribution",100*h],["Tens contribution",10*t],["Ones contribution",u],["Total",100*h+10*t]]],
  arrays: ["Multiplication array","Mathematics","Change the rows and columns. Count the dots, then swap the two factors.",
    [control("Rows",3,1,12),control("Columns",4,1,12)],(r,c)=>[["Dots",r*c]],"dots"],
  balance: ["Equation balance","Mathematics","Find a value for x that makes ax + b equal the right side.",
    [control("Coefficient a",2,-10,10),control("Constant b",3,-15,15),control("Right side",11,-50,50),control("Value of x",0,-25,25,.5)],
    (a,b,right,x)=>[["Left side",a*x+b],["Right side",right],["Left minus right",a*x+b-right]]],
  triangles: ["Right-triangle explorer","Mathematics","Change either perpendicular leg and compare the area with the length of the hypotenuse.",
    [control("Horizontal leg",3,1,30),control("Vertical leg",4,1,30)],(a,b)=>[["Area (square units)",a*b/2],["Hypotenuse (units)",Math.hypot(a,b)]],"triangle"],
  probability: ["Two-dice distribution","Mathematics","Change the number of sides on two fair, independent dice. Compare middle sums with the extremes.",
    [control("Sides on first die",6,2,12),control("Sides on second die",6,2,12)],(a,b)=>Array.from({length:a+b-1},(_,i)=>{
      const sum=i+2, ways=Math.min(a,sum-1)-Math.max(1,sum-b)+1;
      return ["Sum "+sum+" (%)",100*ways/(a*b)];
    }),"bars"],
  slope: ["Slope and intercept","Mathematics","Predict y at x = 0, then move x one step. Compare the change in y with the slope.",
    [control("Slope",2,-8,8),control("Intercept",1,-12,12),control("x",3,-10,10)],(m,b,x)=>[["y at x",m*x+b],["y at x + 1",m*(x+1)+b],["Change in y",m]]],
  motion: ["Motion tracker","Physical science","Model straight-line motion with constant acceleration. A negative velocity means travel in the opposite direction.",
    [control("Initial velocity (m/s)",2,-20,20),control("Acceleration (m/s²)",1,-10,10),control("Elapsed time (s)",4,0,20)],(v,a,t)=>[["Displacement (m)",v*t+a*t*t/2],["Final velocity (m/s)",v+a*t]]],
  lever: ["Lever balance","Physical science","Move a load farther from the pivot and find the effort needed to balance its turning effect.",
    [control("Load (N)",12,1,100),control("Load arm (m)",2,1,10),control("Effort arm (m)",4,1,10)],(f,a,b)=>[["Load torque (N·m)",f*a],["Balancing effort (N)",f*a/b]]],
  waves: ["Wave relationships","Physical science","Hold wave speed constant and double the frequency. Predict how the wavelength and period change.",
    [control("Wave speed (m/s)",12,1,100),control("Frequency (Hz)",3,1,30)],(v,f)=>[["Wavelength (m)",v/f],["Period (s)",1/f]]],
  density: ["Density comparison","Physical science","Compare a uniform object's density with fresh water at approximately 1 g/mL.",
    [control("Mass (g)",50,1,200),control("Volume (mL)",100,1,200)],(m,v)=>[["Object density (g/mL)",m/v],["Water reference (g/mL)",1]],"bars"],
  ecology: ["Food-chain energy","Life science","Trace energy through a simplified food chain. Set the transfer efficiency for each step independently.",
    [control("Producer energy (kJ)",1000,100,10000,100),control("First transfer (%)",10,1,100),control("Second transfer (%)",10,1,100)],
    (e,a,b)=>[["Producers (kJ)",e],["Primary consumers (kJ)",e*a/100],["Secondary consumers (kJ)",e*a*b/10000]],"bars"],
  quadrat: ["Quadrat sampling","Life science","Estimate abundance from the mean count in equal-area plots. This extrapolation assumes the sampled plots represent the habitat.",
    [control("Individuals in plot A",4,0,50),control("Individuals in plot B",6,0,50),control("Individuals in plot C",8,0,50),control("Habitat size in plot areas",20,3,100)],
    (a,b,c,n)=>[["Mean per plot",(a+b+c)/3],["Estimated individuals",(a+b+c)*n/3]]],
  mapscale: ["Map scale","Geography","Set a map distance and scale denominator. Convert the represented distance to metres and kilometres.",
    [control("Map distance (cm)",4,1,50),control("Scale denominator",25000,1000,100000,1000)],(d,s)=>[["Ground distance (m)",d*s/100],["Ground distance (km)",d*s/100000]]],
  demography: ["Population ledger","Geography","Account for births, deaths, arrivals and departures over one interval.",
    [control("Starting population",1000,500,5000,50),control("Births",30,0,100),control("Deaths",10,0,100),control("Arrivals",15,0,100),control("Departures",5,0,100)],
    (p,b,d,i,e)=>[["Natural change",b-d],["Net migration",i-e],["Ending population",p+b-d+i-e]]],
  breakeven: ["Break-even planner","Economics","Adjust price, cost, and sales to find when a fictional shop covers its fixed expenses.",
    [control("Fixed expenses",60,0,500,5),control("Unit price",8,1,30),control("Unit cost",3,0,30),control("Units sold",10,0,100)],
    (f,p,c,n)=>[["Revenue",p*n],["Total cost",f+c*n],["Profit",n*(p-c)-f]]],
  tempo: ["Tempo and duration","Music","Count quarter-note beats in 4/4, then change the tempo without changing the number of bars.",
    [control("Tempo (beats/min)",120,40,240),control("Bars",4,1,32)],(b,n)=>[["Quarter-note beats",4*n],["Duration (s)",240*n/b]]],
  frames: ["Animation timing","Visual arts","Choose a frame rate and a drawing exposure. Compare the number of drawings with the playback time.",
    [control("Frame rate (fps)",24,1,60),control("Drawings",12,1,120),control("Frames per drawing",2,1,8)],(fps,n,hold)=>[["Total frames",n*hold],["Playback time (s)",n*hold/fps]]],
  pixels: ["Pixel storage","Computing","Estimate uncompressed, tightly packed pixel data, excluding headers, metadata, and row padding.",
    [control("Width (pixels)",64,8,256,8),control("Height (pixels)",64,8,256,8),control("Bits per pixel",8,1,32)],(w,h,b)=>[["Pixels",w*h],["Bytes",w*h*b/8],["KiB",w*h*b/8192]]],
};
function el(tag,text) {
  const node=document.createElement(tag);
  if(text!==undefined) node.textContent=text;
  return node;
}
function mountModel(parent, data, save, model) {
  const [, , prompt, fields, compute, visual] = model;
  parent.append(el("p",prompt));
  const result=el("div"), inputs=[];
  function render() {
    const values=inputs.map(input=>Number(input.value));
    const rows=compute(...values);
    result.replaceChildren();
    if(visual==="dots") {
      const grid=el("div"); grid.className="dot-array"; grid.style.gridTemplateColumns="repeat("+values[1]+", 1em)";
      grid.setAttribute("aria-hidden","true");
      for(let i=0;i<values[0]*values[1];i++) grid.append(el("span","●"));
      result.append(grid);
    } else if(visual==="triangle") {
      const figure=el("div"); figure.className="triangle-model";
      const scale=140/Math.max(...values);
      figure.style.width=values[0]*scale+"px"; figure.style.height=values[1]*scale+"px"; result.append(figure);
    }
    const list=el("dl");
    for(const [label,value] of rows) {
      list.append(el("dt",label),el("dd",format.format(value)));
      if(visual==="bars") {
        const bar=el("meter"); bar.min=0; bar.max=Math.max(...rows.map(row=>row[1])); bar.value=value;
        bar.setAttribute("aria-label",label); list.lastChild.append(bar);
      }
    }
    result.append(list);
  }
  for(const spec of fields) {
    const label=el("label",spec.label), input=el("input"), number=el("span");
    Object.assign(input,{type:"range",min:spec.min,max:spec.max,step:spec.step,value:data[spec.label] ?? spec.value});
    input.setAttribute("aria-label",spec.label);
    number.textContent=input.value;
    input.oninput=()=>{data[spec.label]=Number(input.value);number.textContent=input.value;save(data);render();};
    label.append(input,number); parent.append(label);inputs.push(input);
  }
  result.className="model-result"; parent.append(result);render();
}
export const modelTools=Object.fromEntries(Object.entries(models).map(([id,model])=>[id,{
  label:model[0],group:model[1],mount:(parent,data,save)=>mountModel(parent,data,save,model)
}]));
