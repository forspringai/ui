// A page that carries its CSS in a template literal: the rules in it are read, with the host file's line numbers.
const color = "tomato";
export const page = (n: number) => `<!doctype html>
<style>
  .bar-panel ul a {
    padding: 9px 16px;
  }
  .acme-card { color: ${color}; }
  .strip { color: tomato; }
</style>
<p>${n}</p>`;

export const second = `<style>.bar-panel { padding: 0 !important }</style>`;
