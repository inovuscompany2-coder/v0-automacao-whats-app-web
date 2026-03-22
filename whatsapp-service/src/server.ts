import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import { whatsappService } from "./whatsapp.js";

const app = express();
const PORT = process.env.PORT || 3001;
const API_TOKEN = process.env.WHATSAPP_API_TOKEN || "your-secret-token";

// Middleware
app.use(cors());
app.use(express.json());

// Rate limiting simple
const rateLimitMap = new Map<string, number[]>();
const RATE_LIMIT_WINDOW = 60000; // 1 minute
const RATE_LIMIT_MAX = 60; // 60 requests per minute

function rateLimit(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const timestamps = rateLimitMap.get(ip) || [];
  
  // Filter timestamps within window
  const recentTimestamps = timestamps.filter(t => now - t < RATE_LIMIT_WINDOW);
  
  if (recentTimestamps.length >= RATE_LIMIT_MAX) {
    res.status(429).json({ error: "Too many requests" });
    return;
  }
  
  recentTimestamps.push(now);
  rateLimitMap.set(ip, recentTimestamps);
  next();
}

// Auth middleware
function authenticate(req: Request, res: Response, next: NextFunction): void {
  const token = req.headers.authorization?.replace("Bearer ", "");
  
  if (token !== API_TOKEN) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  
  next();
}

app.use(rateLimit);
app.use(authenticate);

// Routes

// Health check (no auth required for this one)
app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Get QR Code
app.get("/qr", (_req: Request, res: Response) => {
  const status = whatsappService.getStatus();
  const qrCode = whatsappService.getQRCode();
  
  if (status.connected) {
    res.json({ 
      qrCode: null, 
      message: "Already connected",
      connected: true 
    });
    return;
  }
  
  res.json({ 
    qrCode, 
    connected: false,
    connecting: status.connecting 
  });
});

// Get connection status
app.get("/status", (_req: Request, res: Response) => {
  const status = whatsappService.getStatus();
  res.json(status);
});

// Connect WhatsApp
app.post("/connect", async (_req: Request, res: Response) => {
  try {
    await whatsappService.connect();
    res.json({ message: "Connection initiated" });
  } catch (error) {
    res.status(500).json({ 
      error: "Failed to initiate connection",
      details: error instanceof Error ? error.message : "Unknown error"
    });
  }
});

// Disconnect WhatsApp
app.post("/disconnect", async (_req: Request, res: Response) => {
  try {
    await whatsappService.disconnect();
    res.json({ message: "Disconnected successfully" });
  } catch (error) {
    res.status(500).json({ 
      error: "Failed to disconnect",
      details: error instanceof Error ? error.message : "Unknown error"
    });
  }
});

// Send message
app.post("/send", async (req: Request, res: Response) => {
  const { to, message } = req.body;
  
  if (!to || !message) {
    res.status(400).json({ error: "Missing 'to' or 'message' in request body" });
    return;
  }
  
  try {
    await whatsappService.sendMessage(to, message);
    res.json({ success: true, message: "Message sent" });
  } catch (error) {
    res.status(500).json({ 
      error: "Failed to send message",
      details: error instanceof Error ? error.message : "Unknown error"
    });
  }
});

// Get received messages
app.get("/messages", (req: Request, res: Response) => {
  const limit = parseInt(req.query.limit as string) || 50;
  const messages = whatsappService.getMessages(limit);
  res.json({ messages });
});

// Clear messages
app.delete("/messages", (_req: Request, res: Response) => {
  whatsappService.clearMessages();
  res.json({ message: "Messages cleared" });
});

// Start server
app.listen(PORT, () => {
  console.log(`[Server] WhatsApp Service running on port ${PORT}`);
  console.log(`[Server] API Token: ${API_TOKEN.substring(0, 4)}...`);
  
  // Auto-connect on startup if session exists
  whatsappService.connect().catch(err => {
    console.error("[Server] Initial connection failed:", err);
  });
});

// Graceful shutdown
process.on("SIGINT", async () => {
  console.log("[Server] Shutting down...");
  process.exit(0);
});

process.on("SIGTERM", async () => {
  console.log("[Server] Shutting down...");
  process.exit(0);
});
