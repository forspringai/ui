// A variable set from script is defined: the css that reads it has no unknown var.
export function paint(el: HTMLElement) {
  el.style.setProperty("--acme-js", "tomato");
}
