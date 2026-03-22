import express from "express";
import cors from "cors";
import { whatsappService } from "./whatsapp.js";

const app = express();
const PORT = process.env.PORT || 3001;
const API_TOKEN = process.env.WHATSAPP_API_TOKEN || "";

// Middleware
app.use(cors());
app.use(express.json());

// Auth middleware
const authMiddleware = (
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) => {
  if (API_TOKEN) {
    const authHeader = req.headers.authorization;
    if (!authHeader || authHeader !== `Bearer ${API_TOKEN}`) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
  }
  next();
};

app.use(authMiddleware);

// Routes
app.get("/status", (req, res) => {
  try {
    const status = whatsappService.getStatus();
    res.json(status);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

app.get("/qr", (req, res) => {
  try {
    const qr = whatsappService.getQR();
    res.json(qr);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

app.post("/connect", async (req, res) => {
  try {
    const result = await whatsappService.connect();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

app.post("/disconnect", async (req, res) => {
  try {
    const result = await whatsappService.disconnect();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

app.post("/send", async (req, res) => {
  try {
    const { to, message } = req.body;
    if (!to || !message) {
      res.status(400).json({ error: "Missing 'to' or 'message'" });
      return;
    }
    const result = await whatsappService.sendMessage(to, message);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

app.get("/messages", (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const result = whatsappService.getMessages(limit);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.listen(PORT, () => {
  console.log(`[Server] WhatsApp Service running on port ${PORT}`);
});
