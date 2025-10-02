// SPDX-License-Identifier: Apache-2.0
// Copyright 2025 Interaktiv GmbH

import express from "express";

const app = express();
const PORT = 4001;

app.use(express.json());

app.get("/", (_req, res) => {
  res.json({ tool: "sample-tool", status: "running" });
});

app.get("/api/data", (_req, res) => {
  res.json({
    data: [
      { id: 1, name: "Item 1" },
      { id: 2, name: "Item 2" }
    ],
    timestamp: new Date().toISOString()
  });
});

app.post("/api/action", (req, res) => {
  res.json({
    received: req.body,
    processed: true,
    timestamp: new Date().toISOString()
  });
});

app.listen(PORT, () => {
  console.log(`Sample tool running on http://localhost:${PORT}`);
});
