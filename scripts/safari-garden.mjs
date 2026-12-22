// The garden in space in real Safari: on an iPhone in Apple's simulator and in
// Safari of the Mac itself. Playwright's WebKit on Linux has no graphics, so this
// runs on a Mac only (.github/workflows/safari.yml): it opens the game, reads what
// the page reports, takes a picture of every look and fails when the garden does
// not start, says an error or falls back to the painted plot.
//
//   node scripts/safari-garden.mjs iphone|mac [output folder]
import { execFileSync } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [, , where = "iphone", out = "safari-pictures"] = process.argv;
const port = 8791;
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webp": "image/webp", ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".mp4": "video/mp4", ".webm": "video/webm", ".woff2": "font/woff2" };
mkdirSync(out, { recursive: true });

const element = (id, type, x, y, more = {}) => ({ id, type, x, y, placedAtTurn: 0, ...more });
const save = {
  placed: [element("p1", "mulch", 30, 56), element("p2", "herbspiral", 38, 48), element("p3", "rain", 24, 40), element("p4", "seedbank", 74, 58), element("p5", "pollinator", 58, 66), element("p6", "crop_leafy", 46, 82, { stage: 2 }), element("p7", "compost", 66, 40), element("p8", "appletree", 82, 36)],
  shares: 7, budget: 210, pool: 65, goodwill: 0, given: 3, sharedActs: 2, awarded: [], market: [], storySeen: true, introSeen: true, mode: "guided",
  journeyMoments: ["soil", "water", "food", "shelter", "challenge", "share"], gardenEffects: { rain: 1 }, discovered: ["mulch+herbspiral"],
  seenWildlife: ["worm", "winecap", "field", "oyster", "bee", "butterfly", "bird", "hedgehog", "ladybug", "beetle", "fungi", "frog", "mushroom"], muted: true, playerName: "", season: "Summer", seasonTurns: 3, storyTurn: 3, cherryPicks: 3,
  seedStock: {}, harvestEver: true, gatesPlayed: { rain: 1 }, finaleSeen: true, unlocksSeen: ["sharing", "seedbank", "kitchen", "askgarden", "seedsaved", "cycle", "firstcycle"], gardenAlbum: [],
};
const quiet = { gardenWhisper: null, gardenWhisperQueue: [], unlockCard: null, residentStory: null, pestStory: null, gardenReflection: null, gardenReflectionQueue: [], guildCard: null, guildCardQueue: [], arrivalQueue: [], returnQueue: [], inspectCritter: null, visit: null, gardenCinematic: null, gate: null };
const looks = [
  { name: "summer", state: { ...quiet, season: "Summer" } },
  { name: "autumn-evening", state: { ...quiet, season: "Autumn" }, light: 19 },
  { name: "winter-night", state: { ...quiet, season: "Winter" }, light: 23 },
  ...JSON.parse(process.env.LOOKS || "[]"),
];

const picture = name => {
  const file = path.join(out, `${where}-${name}.png`);
  try {
    if (where === "iphone") execFileSync("xcrun", ["simctl", "io", "booted", "screenshot", file], { stdio: "ignore" });
    else execFileSync("screencapture", ["-x", file], { stdio: "ignore" });
    // a small copy in the log: the pictures themselves are kept with the run
    const small = path.join(out, `${where}-${name}-small.jpg`);
    execFileSync("sips", ["-Z", "900", "-s", "format", "jpeg", "-s", "formatOptions", "45", file, "--out", small], { stdio: "ignore" });
    console.log(`PICTURE ${name} ${readFileSync(small).toString("base64")}`);
  } catch (error) { console.log(`no picture of ${name}: ${error.message}`); }
};
const reports = [];
let finish;
const finished = new Promise(resolve => { finish = resolve; });
createServer((request, response) => {
  const name = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  if (name === "/__scene") return response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ save, looks, query: process.env.QUERY || "?lang=cs" }));
  if (name === "/__report") {
    let body = "";
    request.on("data", part => { body += part; });
    request.on("end", () => {
      const { drawn, ...report } = JSON.parse(body);
      if (drawn) { writeFileSync(path.join(out, `${where}-${report.name}-drawn.jpg`), Buffer.from(drawn, "base64")); console.log(`DRAWN ${report.name} ${drawn}`); }
      reports.push(report);
      console.log(JSON.stringify(report));
      picture(report.name);
      response.writeHead(204).end();
      if (report.last) finish();
    });
    return;
  }
  if (name.startsWith("/api/")) return response.writeHead(503).end("{}");
  const file = name === "/__probe" ? path.join(root, "scripts/safari-probe.html") : path.join(root, name === "/" ? "index.html" : name);
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) return response.writeHead(404).end();
  const size = statSync(file).size, range = /bytes=(\d+)-(\d*)/.exec(request.headers.range || "");
  const from = range ? Number(range[1]) : 0, to = range && range[2] ? Number(range[2]) : size - 1;
  response.writeHead(range ? 206 : 200, { "Content-Type": types[path.extname(file)] || "application/octet-stream", "Content-Length": to - from + 1, "Accept-Ranges": "bytes", ...(range ? { "Content-Range": `bytes ${from}-${to}/${size}` } : {}) });
  createReadStream(file, { start: from, end: to }).pipe(response);
}).listen(port);

const url = `http://localhost:${port}/__probe`;
if (where === "iphone") {
  const devices = JSON.parse(execFileSync("xcrun", ["simctl", "list", "devices", "available", "-j"])).devices;
  const phones = Object.entries(devices).filter(([system]) => /iOS/.test(system)).flatMap(([system, list]) => list.filter(device => /^iPhone \d+$/.test(device.name)).map(device => ({ ...device, system })));
  const phone = phones[phones.length - 1];
  if (!phone) throw new Error("no iPhone in this simulator");
  console.log(`${phone.name}, ${phone.system}`);
  execFileSync("xcrun", ["simctl", "boot", phone.udid]);
  execFileSync("xcrun", ["simctl", "bootstatus", phone.udid], { stdio: "ignore" });
  execFileSync("xcrun", ["simctl", "openurl", "booted", url]);
} else execFileSync("open", ["-a", "Safari", url]);

const late = setTimeout(() => { console.log("no answer in eight minutes"); picture("late"); finish(); }, 480000);
await finished;
clearTimeout(late);
writeFileSync(path.join(out, `${where}.json`), JSON.stringify(reports, null, 2));
const seen = reports.filter(report => report.inSpace);
const wrong = reports.flatMap(report => [...(report.errors || []).filter(text => !/KHR_parallel_shader_compile/.test(text)), ...(report.error ? [report.error] : [])]);
const good = seen.length === looks.length && !wrong.length;
console.log(good ? "PASS  the garden in space lives in Safari" : `FAIL  ${seen.length} of ${looks.length} looks${wrong.length ? ": " + [...new Set(wrong)].join("; ") : ""}`);
process.exit(good ? 0 : 1);
