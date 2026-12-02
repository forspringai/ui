// Declarations in a <style> block and in a style attribute define variables; so do @property, a quoted key and setProperty.
export const page = `<style>:root { --acme-from-style: 4px; }</style><p style="--acme-from-attr: 8px">x</p>`;
export const css = `<style>@property --acme-registered { syntax: "<length>"; inherits: false; initial-value: 0px; }</style>`;
export const inline = { "--acme-quoted": "2px" };
