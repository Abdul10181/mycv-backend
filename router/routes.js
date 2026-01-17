const express = require("express");
const multer = require("multer");
const datasetController = require("../controller/datasetController.js");

const router = express.Router();
const upload = multer({ dest: "uploads/" });

// Upload CSV
router.post("/upload", upload.single("file"), datasetController.uploadCSV);

// Get all rows
router.get("/dataset/:id/table", datasetController.getTable);

// Get stats
router.get("/dataset/:id/column/:col/stats", datasetController.getColumnStats);

// Get histogram
router.get("/dataset/:id/column/:col/hist", datasetController.getColumnHist);

module.exports = router;
