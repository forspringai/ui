// node scripts/brand-pdf.ts <one-page.html> <out.pdf>: prints the brand guide's one-page summary (demo/brand-onepage.ts) to an
// A4 PDF with the package's own fonts, for the publish step (it goes beside the guide and into the brand pack). Run it after
// pnpm build, from the repository, so the page's relative links (../../tokens.css, ../../brand/, ../fonts/) resolve.
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

export async function printOnePage(htmlFile: string, out: string): Promise<void> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(resolve(htmlFile)).href, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({ path: out, preferCSSPageSize: true, printBackground: true });
  } finally {
    await browser.close();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [src, out] = process.argv.slice(2);
  if (!src || !out) throw new Error("usage: node scripts/brand-pdf.ts <one-page.html> <out.pdf>");
  await printOnePage(src, out);
  console.log(`printed ${out}`);
}
