const express = require("express");
const app = express();

app.get("/", (req, res) => {
  res.send("EMPS Backend is running!");
});

app.listen(3000);
