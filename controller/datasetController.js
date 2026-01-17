const datasets = require("../utils/store");
const fs = require("fs");
const csv = require("csv-parser");
const { v4: uuidv4 } = require("uuid");

// Numeric stats helper
const numericStats = (values) => {
    const nums = values.filter(v => v !== "" && !isNaN(v)).map(Number);
    if (nums.length === 0) return null;

    const sorted = [...nums].sort((a, b) => a - b);
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
    const median = sorted.length % 2 === 0 ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2 : sorted[Math.floor(sorted.length / 2)];

    const freq = {};
    let maxFreq = 0, mode = [];
    nums.forEach(n => { freq[n] = (freq[n] || 0) + 1; if (freq[n] > maxFreq) maxFreq = freq[n]; });
    for (const n in freq) {
        if (freq[n] === maxFreq && maxFreq > 1) {
            mode.push(Number(n));
        }
    }
    if (mode.length === 0) mode = null;

    return { min, max, mean, median, mode, missing: values.length - nums.length };
};

// Categorical stats helper
const categoricalStats = (values) => {
    const freq = {};
    let maxFreq = 0, mode = [];
    values.forEach(v => { if (v === "") return; freq[v] = (freq[v] || 0) + 1; if (freq[v] > maxFreq) maxFreq = freq[v]; });
    for (const v in freq) if (freq[v] === maxFreq) mode.push(v);
    return { mode, missing: values.filter(v => v === "").length };
};

// Upload CSV
const uploadCSV = (req, res) => {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });
    const rows = [];
    const columnsSet = new Set();

    fs.createReadStream(req.file.path)
        .pipe(csv())
        .on("data", data => { rows.push(data); Object.keys(data).forEach(k => columnsSet.add(k)); })
        .on("end", () => {
            const columns = Array.from(columnsSet).map(col => {
                const sampleValues = rows.map(r => r[col]);
                const numericCount = sampleValues.filter(
                    v => v !== "" && !isNaN(v)
                ).length;

                const nonEmptyCount = sampleValues.filter(v => v !== "").length;

                const type = numericCount === nonEmptyCount ? "number" : "string";

                return { name: col, type };
            });
            const dataset_id = uuidv4();
            datasets.set(dataset_id, { rows, columns });
            fs.unlinkSync(req.file.path);
            res.json({ dataset_id, columns });
        })
        .on("error", err => res.status(500).json({ message: "Failed to parse CSV" }));
};

// Get all rows
const getTable = (req, res) => {
    const { id } = req.params;
    const dataset = datasets.get(id);
    if (!dataset) return res.status(404).json({ message: "Dataset not found" });
    res.json(dataset.rows);
};

// Get column stats
const getColumnStats = (req, res) => {
    const { id, col } = req.params;
    const dataset = datasets.get(id);
    if (!dataset) return res.status(404).json({ message: "Dataset not found" });
    const colInfo = dataset.columns.find(c => c.name === col);
    if (!colInfo) return res.status(404).json({ message: "Column not found" });

    const values = dataset.rows.map(r => r[col]);
    if (colInfo.type === "number") {
        const stats = numericStats(values);
        if (!stats) return res.json({ message: "No valid numeric data", missing: values.length });
        return res.json(stats);
    } else {
        return res.json(categoricalStats(values));
    }
};

// Get column histogram
const getColumnHist = (req, res) => {
  const { id, col } = req.params;
  const dataset = datasets.get(id);

  if (!dataset)
    return res.status(404).json({ message: "Dataset not found" });

  const colInfo = dataset.columns.find(c => c.name === col);
  if (!colInfo)
    return res.status(404).json({ message: "Column not found" });

  if (colInfo.type !== "number")
    return res.status(400).json({ message: "Histogram only for numeric columns" });

  const values = dataset.rows
    .map(r => r[col])
    .filter(v => v !== "" && !isNaN(v))
    .map(Number);

  if (values.length === 0)
    return res.status(400).json({ message: "No valid numeric data" });

  const min = Math.min(...values);
  const max = Math.max(...values);

  // 🔹 IMPORTANT FIX
  if (min === max) {
    return res.json([
      { binStart: min, binEnd: max, count: values.length }
    ]);
  }

  // 🔹 Dynamic bin count
  const binCount = Math.min(10, values.length);
  const binSize = (max - min) / binCount;
  const bins = Array(binCount).fill(0);

  values.forEach(v => {
    let idx = Math.floor((v - min) / binSize);
    if (idx >= binCount) idx = binCount - 1;
    bins[idx]++;
  });

  const result = bins.map((count, i) => ({
    binStart: +(min + i * binSize).toFixed(2),
    binEnd: +(min + (i + 1) * binSize).toFixed(2),
    count
  }));

  res.json(result);
};

module.exports = {
    uploadCSV,
    getTable,
    getColumnStats,
    getColumnHist
};
