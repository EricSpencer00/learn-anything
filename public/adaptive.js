const loaders = {
  cs450: () => import("./drill-cs450.js"),
  cs555: () => import("./drill-cs555.js"),
  cs556: () => import("./drill-cs556.js"),
  cs598: () => import("./drill-cs598.js"),
};
export function advance(prior, correct, now = Date.now()) {
  const streak = correct ? (prior.streak || 0) + 1 : 0;
  const days = [1, 1, 3, 7, 14, 30][Math.min(streak, 5)];
  return {
    streak,
    attempts: (prior.attempts || 0) + 1,
    correct: (prior.correct || 0) + (correct ? 1 : 0),
    due: now + days * 86400000,
  };
}
export async function mountDrill(container, course, module, record, save) {
  if (!loaders[course.id]) return;
  const { generate } = await loaders[course.id]();
  if (!container.isConnected) return;
  let seed = record.seed ?? crypto.getRandomValues(new Uint32Array(1))[0];
  let stats = record.stats || {}, done = record.done || false, entered = record.entered || "";
  const title = document.createElement("h2"),
    question = document.createElement("p"),
    label = document.createElement("label"),
    input = document.createElement("input"),
    check = document.createElement("button"),
    next = document.createElement("button"),
    out = document.createElement("p");
  function view() {
    const item = generate(module.id, seed);
    if (!item) return;
    container.classList.add("panel");
    title.textContent = "Retrieval practice";
    question.textContent = item.prompt;
    label.textContent = "Numeric answer";
    input.id = "drill-value";
    label.htmlFor = input.id;
    input.inputMode = "decimal";
    input.value = entered;
    input.disabled = done;
    check.textContent = "Check answer";
    check.disabled = done;
    next.textContent = "Try a new variant";
    next.className = "secondary";
    next.hidden = !done;
    out.setAttribute("aria-live", "polite");
    const update = () => save({ seed, done, entered, stats });
    function feedback() {
      const n = Number(entered);
      const correct =
        Math.abs(n - item.expected) <= (item.expected === 0 ? 1e-12 : 1e-4 * Math.abs(item.expected));
      out.textContent = (correct ? "Correct. " : "Try another variant. ") + item.explanation + " · " +
        stats.correct + " of " + stats.attempts + " correct.";
      return correct;
    }
    check.onclick = () => {
      if (!input.value.trim() || !Number.isFinite(Number(input.value))) {
        out.textContent = "Enter a finite numeric answer.";
        return;
      }
      entered = input.value;
      const correct = Math.abs(Number(entered) - item.expected) <=
        (item.expected === 0 ? 1e-12 : 1e-4 * Math.abs(item.expected));
      stats = advance(stats, correct);
      done = true;
      update();
      view();
    };
    input.oninput = () => {
      entered = input.value;
      update();
    };
    input.onkeydown = (e) => {
      if (e.key === "Enter") check.click();
    };
    next.onclick = () => {
      seed = (seed + 1) >>> 0;
      done = false;
      entered = "";
      update();
      view();
      input.focus();
    };
    if (done) feedback();
    else out.textContent = "Use at least five significant digits for a non-exact answer.";
    container.replaceChildren(title, question, label, input, check, next, out);
  }
  view();
}
