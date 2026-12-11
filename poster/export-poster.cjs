const { chromium } = require("@playwright/test");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

(async () => {
  const posterDir = __dirname;
  const htmlPath = path.join(posterDir, "bmsp-itam-coop-poster.html");
  const pdfPath = path.join(posterDir, "bmsp-itam-coop-poster.pdf");
  const pngPath = path.join(posterDir, "bmsp-itam-coop-poster-preview.png");

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 1589, height: 2247 },
    deviceScaleFactor: 2,
  });

  await page.goto(pathToFileURL(htmlPath).href, { waitUntil: "networkidle" });
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForTimeout(500);

  // Check for any clipped/overflowing panels (both X and Y)
  const metrics = await page.evaluate(() => {
    const poster = document.querySelector(".poster");
    const panels = Array.from(document.querySelectorAll(".panel")).map((el, i) => ({
      index: i + 1,
      title: el.querySelector("h2")?.textContent?.trim(),
      overflowX: el.scrollWidth - el.clientWidth,
      overflowY: el.scrollHeight - el.clientHeight,
    }));
    return {
      posterRect: poster.getBoundingClientRect(),
      docScrollH: document.documentElement.scrollHeight,
      docScrollW: document.documentElement.scrollWidth,
      panels,
    };
  });
  console.log("Layout check:", JSON.stringify({
    posterW: Math.round(metrics.posterRect.width),
    posterH: Math.round(metrics.posterRect.height),
    docScrollW: metrics.docScrollW,
    docScrollH: metrics.docScrollH,
    panels: metrics.panels,
  }, null, 2));

  // Render high-res PNG preview (3178 x 4494 px)
  await page.screenshot({
    path: pngPath,
    clip: { x: 0, y: 0, width: 1589, height: 2247 },
  });
  console.log("Saved PNG preview:", pngPath);

  // Render print-ready ISO A0 Portrait PDF (841mm x 1189mm, scale: 2 -> exact 1589*2 = 3178px = 841mm)
  await page.pdf({
    path: pdfPath,
    width: "841mm",
    height: "1189mm",
    scale: 2,
    printBackground: true,
    margin: { top: "0mm", right: "0mm", bottom: "0mm", left: "0mm" },
    pageRanges: "1",
  });
  console.log("Saved A0 PDF:", pdfPath);

  await browser.close();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
