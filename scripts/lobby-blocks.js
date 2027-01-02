// data/lobby/<protocol>.json: the block names and properties of a version, in the order it numbers them, for js/lobby-names.js.
//   npm i minecraft-data, then: node scripts/lobby-blocks.js 1.13.2 1.14.4 ...
// A line is "name|property=value,value|..."; each block has as many numbers as there are ways to fill its properties in.
const mc = require("minecraft-data"), fs = require("fs"), path = require("path");
for (const v of process.argv.slice(2)) {
  const d = mc(v), list = []; let at = 0;
  for (const b of d.blocksArray.slice().sort((a, b) => a.minStateId - b.minStateId)) {
    if (b.minStateId !== at) throw new Error(`${v}: ${b.name} starts at ${b.minStateId}, not ${at}`);
    const p = (b.states || []).map(s => s.name + "=" + (s.values || ["true", "false"]).join(","));
    const n = (b.states || []).reduce((n, s) => n * s.num_values, 1); if (n !== b.maxStateId - at + 1) throw new Error(`${v}: ${b.name} has ${n} states`);
    list.push([b.name, ...p].join("|")); at += n;
  }
  const f = path.join(__dirname, "../data/lobby", d.version.version + ".json"); fs.mkdirSync(path.dirname(f), {recursive: true});
  fs.writeFileSync(f, JSON.stringify(list).replace(/","/g, '",\n"') + "\n"); console.log(v, f, list.length, "blocks", at, "states");
}
