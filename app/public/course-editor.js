import { workspaceNames } from "./workspaces.js";
import { validateDraft } from "./workshop.js";

const slug = (value) => value.toLowerCase().normalize("NFKD")
  .replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const lines = (value) => value.split("\n").map((line) => line.trim()).filter(Boolean);

function element(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

function field(parent, label, { multiline = false, type = "text", optional = false, value = "" } = {}) {
  const wrapper = element("label", label);
  const input = element(multiline ? "textarea" : "input");
  if (multiline) input.rows = 2;
  else input.type = type;
  input.value = value;
  input.required = !optional;
  wrapper.append(input);
  parent.append(wrapper);
  return input;
}

export function downloadCourse(course) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(course, null, 2) + "\n"],
    { type: "application/json" }));
  const anchor = element("a");
  anchor.href = url;
  const name = typeof course?.id === "string" ? slug(course.id).slice(0, 96) : "";
  anchor.download = (name || "saved-course") + ".json";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function mountCourseEditor(parent, preview, report) {
  const form = element("form");
  const header = element("fieldset");
  header.append(element("legend", "Course details"));
  const title = field(header, "Course title");
  const id = field(header, "Course ID (optional; defaults to title)", { optional: true });
  id.pattern = "[a-z0-9]+(-[a-z0-9]+)*";
  const subject = field(header, "Subject");
  const summary = field(header, "Course summary", { multiline: true });
  const sourceTitle = field(header, "Reference title");
  const sourceUrl = field(header, "Reference URL (HTTPS)", { type: "url" });
  const lessonList = element("div");
  const lessons = [];

  function addLesson() {
    if (lessons.length >= 30) return;
    const box = element("fieldset");
    const legend = element("legend");
    box.append(legend);
    const lesson = {
      box, legend,
      title: field(box, "Lesson title"),
      minutes: field(box, "Minutes", { type: "number", value: "15" }),
      objectives: field(box, "Learning goals (one per line)", { multiline: true }),
      reading: field(box, "Explanation", { multiline: true }),
      example: field(box, "Worked example", { multiline: true }),
      question: field(box, "Practice question", { multiline: true }),
      answer: field(box, "Answer and reasoning", { multiline: true }),
      teach: field(box, "Teach-back prompt", { multiline: true }),
      rubric: field(box, "What a good answer includes (one per line)", { multiline: true }),
    };
    lesson.minutes.min = "1";
    lesson.minutes.max = "600";
    const workspace = element("select");
    const label = element("label", "Lesson workspace");
    workspace.setAttribute("aria-label", "Lesson workspace");
    workspace.add(new Option("Default workspace", ""));
    for (const [value, name] of Object.entries(workspaceNames)) workspace.add(new Option(name, value));
    label.append(workspace);
    box.append(label);
    lesson.workspace = workspace;
    const remove = element("button", "Remove lesson");
    remove.type = "button";
    remove.onclick = () => {
      if (lessons.length <= 1) return;
      lessons.splice(lessons.indexOf(lesson), 1);
      box.remove();
      numberLessons();
      add.focus();
    };
    lesson.remove = remove;
    box.append(remove);
    lessons.push(lesson);
    lessonList.append(box);
    numberLessons();
    return lesson;
  }

  function numberLessons() {
    lessons.forEach((lesson, index) => {
      lesson.legend.textContent = "Lesson " + (index + 1);
      lesson.remove.disabled = lessons.length === 1;
    });
    add.disabled = lessons.length >= 30;
  }

  function build() {
    const value = (input) => input.value.trim();
    const reference = { title: value(sourceTitle), url: value(sourceUrl) };
    if (!value(subject)) throw Error("Enter a subject for the course.");
    return validateDraft({
      id: value(id) || slug(value(title)),
      title: value(title),
      code: "Self study",
      subject: value(subject),
      summary: value(summary),
      sources: [reference],
      modules: lessons.map((lesson, index) => ({
        id: "lesson-" + (index + 1),
        title: value(lesson.title),
        minutes: Number(lesson.minutes.value),
        objectives: lines(lesson.objectives.value),
        reading: value(lesson.reading),
        example: value(lesson.example),
        question: value(lesson.question),
        answer: value(lesson.answer),
        teach: value(lesson.teach),
        rubric: lines(lesson.rubric.value),
        source: reference.title,
        ...(lesson.workspace.value && { workspace: lesson.workspace.value }),
      })),
    });
  }

  const action = (label, fn) => {
    const button = element("button", label);
    button.type = "button";
    button.onclick = fn;
    return button;
  };
  const add = action("Add lesson", () => addLesson()?.title.focus());
  const download = action("Download course JSON", () => {
    if (!form.reportValidity()) return;
    try { downloadCourse(build()); } catch (e) { report(e.message); }
  });
  const study = element("button", "Save and study");
  const actions = element("div");
  actions.className = "actions";
  actions.append(add, download, study);
  form.onsubmit = (event) => {
    event.preventDefault();
    try { preview(build()); } catch (e) { report(e.message); }
  };
  form.append(header, lessonList, actions);
  parent.append(form);
  addLesson();
}
