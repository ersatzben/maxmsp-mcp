autowatch = 1;

const Max = require("max-api");
const { Server } = require("socket.io");
const http = require("http");

// local/hft: listen on loopback only and refuse browser connections (any request with an Origin header)
const HOST = "127.0.0.1";
function make_server(port) {
  const httpServer = http.createServer();
  httpServer.listen(port, HOST);
  const server = new Server(httpServer, {
    allowRequest: (req, callback) => callback(null, !req.headers.origin)
  });
  return server;
}

// Configuration
var PORT = 5002;
const NAMESPACE = "/mcp";

// Create Socket.IO server
var io = make_server(PORT);

Max.outlet("port", `Server listening on port ${PORT}`);

function safe_parse_json(str) {
    try {
        return JSON.parse(str);
    } catch (e) {
        Max.post("error, Invalid JSON: " + e.message);
        Max.post("This is likely because the patcher has too much objects, select some of them and try again");
        return null;
    }
}

Max.addHandler("response", async (...msg) => {
	var str = msg.join("")
	var data = safe_parse_json(str);
	await io.of(NAMESPACE).emit("response", data);
});

Max.addHandler("port", async (msg) => {
  Max.post(`msg ${msg}`);
  if (msg > 0 && msg < 65536) {
    PORT = msg;
  }
  await io.close();
  io = make_server(PORT);
  // await Max.post(`Socket.IO MCP server listening on port ${PORT}`);
  await Max.outlet("port", `Server listening on port ${PORT}`);
});

io.of(NAMESPACE).on("connection", (socket) => {
  Max.post(`Socket.IO client connected: ${socket.id}`);

  socket.on("command", async (data) => {
	  Max.outlet("command", JSON.stringify(data));
  });

  socket.on("request", async (data) => {
    // Route requests through same outlet as commands - js handles both
	  Max.outlet("command", JSON.stringify(data));
  });

  socket.on("port", async (data) => {
    Max.post(`msg ${data}`);
    if (data > 0 && data < 65536) {
      PORT = data;
    }
    await io.close();
    io = make_server(PORT);
    // await Max.post(`Socket.IO MCP server listening on port ${PORT}`);
    await Max.outlet("port", `Server listening on port ${PORT}`);
  });
  

  socket.on("disconnect", () => {
    Max.post(`Socket.IO client disconnected: ${socket.id}`);
  });
});
