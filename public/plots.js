const colors = ["#81d5c4", "#e4bb78", "#9bb8ee", "#edac98"];
export function plot(index, dark = false) {
  const stroke = dark ? colors[index % 4] : ["#19766c", "#9a651d", "#4265a7", "#ab5b48"][index % 4],
    grid = dark ? "#335267" : "#cbdad9";
  let shapes = "";
  if (index === 0) {
    for (let j = 1; j <= 11; j++) {
      let d = "";
      for (let i = 0; i <= 120; i++) {
        const x = (i - 60) / 20, y = 93 - Math.sin(x) * 39 / (1 + 0.013 * j * x * x) + (j - 6) * 4;
        d += (i ? " L" : "M") + (i * 3) + " " + y;
      }
      shapes += '<path d="' + d + '"/>';
    }
  }
  if (index === 1) {
    for (let j = 0; j < 10; j++) {
      let d = "";
      for (let i = 0; i <= 100; i++) {
        const x = i / 100;
        d += (i ? " L" : "M") + (20 + 290 * x + j * 3) + " " +
          (132 - j * 6 - 52 * Math.sin(Math.PI * x) * Math.exp(-j * .15));
      }
      shapes += '<path d="' + d + '"/>';
    }
  }
  if (index === 2) {
    for (let j = 0; j < 4; j++) {
      let s = 10 * 2 ** j;
      for (let x = 0; x <= 65; x += s / 2) shapes += '<path d="M' + (18 + j * 83 + x) + ' 42v75"/>';
      for (let y = 0; y < 76; y += s / 2) shapes += '<path d="M' + (18 + j * 83) + " " + (42 + y) + 'h66"/>';
    }
  }
  if (index === 3) {
    for (let j = 1; j <= 7; j++) {
      let d = "";
      for (let i = 0; i <= 100; i++) {
        const n = 1 + i * .3, y = 145 - (1 / (j * .025 + (1 - j * .025) / n)) * 7;
        d += (i ? " L" : "M") + (20 + i * 3.1) + " " + y;
      }
      shapes += '<path d="' + d + '"/>';
    }
  }
  const titles = [
    "Sine curves at different scales",
    "Diffusion of a sine mode through time",
    "Grid coarsening across four levels",
    "Parallel speedup across serial fractions",
  ];
  return '<svg class="plot" viewBox="0 0 360 168" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' +
    titles[index % 4] + '"><g fill="none" stroke="' + grid + '" stroke-width=".7">' +
    [36, 72, 108, 144].map((y) => '<path d="M0 ' + y + 'h360"/>').join("") + '</g><g fill="none" stroke="' +
    stroke + '" stroke-width="1.6">' + shapes + "</g></svg>";
}
