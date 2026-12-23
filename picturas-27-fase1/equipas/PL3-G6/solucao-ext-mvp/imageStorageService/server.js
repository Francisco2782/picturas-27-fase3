const express = require("express");
const uploadRoutes = require("./route/upload");
const imageRoutes = require("./route/images");
const deleteRoutes = require("./route/delete");
const copyRoutes = require("./route/copy"); 

const app = express();

app.use("/upload", uploadRoutes);
app.use("/image", imageRoutes);
app.use("/delete", deleteRoutes);
app.use("/copy", copyRoutes); 
app.use("/video", require("./route/video"));

const PORT = process.env.PORT || 11000;

const server = app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});

// UC-VID-002, A7: um vídeo grande pode demorar mais do que os 5 min que o Node
// permite por omissão a cada pedido; o tempo de envio não tem limite enquanto a
// ligação estiver ativa.
server.requestTimeout = 0;
