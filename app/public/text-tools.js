function element(tag,text) {
  const e=document.createElement(tag);
  if(text!==undefined) e.textContent=text;
  return e;
}
function editor(parent,title,initial,update) {
  const label=element("label",title), input=element("textarea");
  input.maxLength=2000; input.value=initial; input.oninput=()=>update(input.value);
  label.append(input); parent.append(label);
}
function timeline(parent,data,save) {
  parent.append(element("p","Enter one event per line as year | event. Negative years represent BCE."));
  const result=element("div"), initial="1969 | Moon landing\n1903 | Wright brothers’ powered flight";
  function draw(text) {
    result.replaceChildren();
    const events=[], errors=[];
    text.split("\n").forEach((line,i)=>{
      if(!line.trim()) return;
      const match=line.match(/^\s*(-?\d{1,6})\s*\|\s*(.+?)\s*$/);
      if(!match || !Number(match[1])) errors.push(i+1);
      else events.push([Number(match[1]),match[2]]);
    });
    const list=element("ol");
    for(const [year,event] of events.sort((a,b)=>a[0]-b[0])) list.append(element("li",(year<0?-year+" BCE":year+" CE")+" — "+event));
    result.append(list);
    if(errors.length) result.append(element("p","Check the year and event on lines "+errors.join(", ")+". Use 1 BCE or 1 CE across the era boundary (no year zero)."));
  }
  editor(parent,"Events",data.text??initial,v=>{save({text:v});draw(v);});
  parent.append(result); draw(data.text??initial);
}
function concordance(parent,data,save) {
  const result=element("div");
  parent.append(element("p","Find each occurrence of a word in a passage and compare the five words on either side."));
  function draw() {
    result.replaceChildren();
    const words=(data.text??"We tell stories and stories shape us.").match(/[\p{L}\p{M}\p{N}]+(?:[’'-][\p{L}\p{M}\p{N}]+)*/gu)||[];
    const target=(data.word??"stories").trim().toLowerCase(), list=element("ol");
    words.forEach((word,i)=>{
      if(word.toLowerCase()!==target) return;
      const li=element("li"); li.append(words.slice(Math.max(0,i-5),i).join(" ")+" ",element("mark",word)," "+words.slice(i+1,i+6).join(" "));list.append(li);
    });
    result.append(element("p",list.children.length+" matching occurrences."),list);
  }
  editor(parent,"Passage",data.text??"We tell stories and stories shape us.",v=>{data.text=v;save(data);draw();});
  editor(parent,"Word to find",data.word??"stories",v=>{data.word=v;save(data);draw();});
  parent.append(result);draw();
}
function recall(parent,data,save) {
  const initial="bonjour | hello\nmerci | thank you";
  parent.append(element("p","Enter a prompt and answer per line, separated by |. Try answering aloud before revealing the reverse."));
  const stage=element("div");
  function draw() {
    stage.replaceChildren();
    const cards=(data.text??initial).split("\n").map(s=>s.split("|").map(x=>x.trim())).filter(x=>x.length===2&&x.every(Boolean));
    if(!cards.length){ stage.append(element("p","Add a prompt | answer pair."));return; }
    const index=(data.index||0)%cards.length, [front,back]=cards[index];
    const flip=element("button",data.flipped?"Hide answer":"Reveal answer"), next=element("button","Next card");
    flip.onclick=()=>{data.flipped=!data.flipped;save(data);draw();};
    next.onclick=()=>{data.index=(index+1)%cards.length;data.flipped=false;save(data);draw();};
    stage.append(element("p","Card "+(index+1)+" of "+cards.length),element("h4",front),flip,next);
    if(data.flipped) stage.append(element("p",back));
  }
  editor(parent,"Card pairs",data.text??initial,v=>{Object.assign(data,{text:v,index:0,flipped:false});save(data);draw();});
  parent.append(stage);draw();
}
function outline(parent,data,save) {
  parent.append(element("p","Build an argument, then read it as a whole and check whether the evidence supports the claim."));
  const preview=element("blockquote"), labels=["Claim","Evidence","How the evidence supports the claim","Strongest objection","Reply"];
  function draw(){preview.replaceChildren(...labels.filter(k=>data[k]?.trim()).map(k=>element("p",data[k])));}
  for(const label of labels) editor(parent,label,data[label]??"",v=>{data[label]=v;save(data);draw();});
  parent.append(preview);draw();
}
export const textTools = {
  timeline:{label:"Historical timeline",group:"Humanities",mount:timeline},
  concordance:{label:"Word concordance",group:"Humanities",mount:concordance},
  recall:{label:"Vocabulary flashcards",group:"Languages",mount:recall},
  argument:{label:"Argument builder",group:"Humanities",mount:outline}
};
