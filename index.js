const express = require("express");
const cors = require("cors");
const fs = require("fs");
const router = require("./router/routes.js");

const app = express();

// ✅ Ensure uploads folder exists (important for Render + multer)
if (!fs.existsSync("uploads")) {
  fs.mkdirSync("uploads");
}

// ✅ CORS fix
app.use(
  cors({
    origin: ["https://my-cv-froentend.vercel.app"], // add your deployed frontend later here
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
    credentials: false,
  })
);

// ✅ Handle preflight
app.options("*", cors());

app.use(express.json());

app.use("/api", router);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
