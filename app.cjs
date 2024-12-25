const express = require("express");
const cors = require("cors");
const path = require("path");
const app = express();

const port = 4046; // Using the first port number, but you can choose either

// Enable CORS for all routes
app.use(cors());

// Serve static files for the SDK
app.use("/sdk", express.static(path.join(__dirname, "dist-sdk")));

// Serve static files for the chatbot
app.use("/chatbot", express.static(path.join(__dirname, "dist")));

// Route for SDK files
app.get("/sdk/*", (req, res) => {
  res.sendFile(path.join(__dirname, "dist-sdk", "embed-chatbot.js"));
});

// Route for chatbot (React Router)
app.get("/chatbot/*", (req, res) => {
  res.sendFile(path.join(__dirname, "dist", "index.html"));
});

app.get("*", (req, res) => {
    res.status(404).send("Page Not Found");
  });
app.post("*", (req, res) => {
    res.status(404).send("Page Not Found");
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});