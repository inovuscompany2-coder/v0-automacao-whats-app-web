// WhatsApp Session Singleton
// Runs Baileys directly inside Next.js dev server
// Only works in development mode while the server is running

import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  WASocket,
  BinaryInfo,
  proto,
} from "@whiskeysockets/baileys";
import { Boom } from "@hapi/boom";
import pino from "pino";
import QRCode from "qrcode";
import fs from "fs";
import path from "path";

// Connection status type
export type ConnectionStatus = "disconnected" | "connecting" | "qr" | "connected";

// Message type
export interface ReceivedMessage {
  id: string;
  from: string;
  message: string;
  timestamp: number;
  pushName?: string;
}

// Global state (survives hot reload in dev)
declare global {
  // eslint-disable-next-line no-var
  var whatsappSession: WhatsAppSession | undefined;
}

class WhatsAppSession {
  private socket: WASocket | null = null;
  private connectionStatus: ConnectionStatus = "disconnected";
  private qrCodeBase64: string | null = null;
  private connectedPhone: string | null = null;
  private messages: ReceivedMessage[] = [];
  private authDir: string;
  private logger: pino.Logger;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  constructor() {
    this.authDir = path.join(process.cwd(), ".tmp", "whatsapp-auth");
    this.logger = pino({ level: "silent" });
    this.ensureAuthDir();
  }

  private ensureAuthDir() {
    if (!fs.existsSync(this.authDir)) {
      fs.mkdirSync(this.authDir, { recursive: true });
    }
  }

  // Get current status
  getStatus() {
    return {
      status: this.connectionStatus,
      connected: this.connectionStatus === "connected",
      connecting: this.connectionStatus === "connecting" || this.connectionStatus === "qr",
      phone: this.connectedPhone,
      qrCode: this.qrCodeBase64,
    };
  }

  // Get QR code
  getQR() {
    return {
      qrCode: this.qrCodeBase64,
      connected: this.connectionStatus === "connected",
      connecting: this.connectionStatus === "connecting" || this.connectionStatus === "qr",
      status: this.connectionStatus,
    };
  }

  // Start connection
  async connect(): Promise<{ message: string; status: ConnectionStatus }> {
    if (this.connectionStatus === "connected") {
      return { message: "Already connected", status: this.connectionStatus };
    }

    if (this.connectionStatus === "connecting" || this.connectionStatus === "qr") {
      return { message: "Connection in progress", status: this.connectionStatus };
    }

    this.connectionStatus = "connecting";

    try {
      await this.initializeSocket();
      return { message: "Connection initiated", status: this.connectionStatus };
    } catch (error) {
      this.connectionStatus = "disconnected";
      throw error;
    }
  }

  // Initialize socket
  private async initializeSocket() {
    const { state, saveCreds } = await useMultiFileAuthState(this.authDir);
    const { version } = await fetchLatestBaileysVersion();

    this.socket = makeWASocket({
      version,
      logger: this.logger,
      printQRInTerminal: false,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, this.logger),
      },
      generateHighQualityLinkPreview: true,
    });

    // Handle connection updates
    this.socket.ev.on("connection.update", async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        this.connectionStatus = "qr";
        try {
          this.qrCodeBase64 = await QRCode.toDataURL(qr);
        } catch (err) {
          console.error("[WhatsApp] Error generating QR:", err);
        }
      }

      if (connection === "close") {
        const statusCode = (lastDisconnect?.error as Boom)?.output?.statusCode;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

        console.log("[WhatsApp] Connection closed, statusCode:", statusCode);

        if (statusCode === DisconnectReason.loggedOut) {
          // Logged out - clear auth and reset
          this.clearAuth();
          this.connectionStatus = "disconnected";
          this.qrCodeBase64 = null;
          this.connectedPhone = null;
        } else if (shouldReconnect && this.reconnectAttempts < this.maxReconnectAttempts) {
          // Try to reconnect
          this.reconnectAttempts++;
          console.log(`[WhatsApp] Reconnecting... attempt ${this.reconnectAttempts}`);
          setTimeout(() => this.initializeSocket(), 3000);
        } else {
          this.connectionStatus = "disconnected";
        }
      }

      if (connection === "connecting") {
        this.connectionStatus = "connecting";
      }

      if (connection === "open") {
        this.connectionStatus = "connected";
        this.qrCodeBase64 = null;
        this.reconnectAttempts = 0;

        // Get connected phone number
        const user = this.socket?.user;
        if (user?.id) {
          this.connectedPhone = user.id.split(":")[0].replace("@s.whatsapp.net", "");
        }

        console.log("[WhatsApp] Connected successfully!");
      }
    });

    // Save credentials on update
    this.socket.ev.on("creds.update", saveCreds);

    // Handle incoming messages
    this.socket.ev.on("messages.upsert", (m) => {
      for (const msg of m.messages) {
        if (!msg.key.fromMe && msg.message) {
          const messageContent = this.extractMessageContent(msg.message);
          if (messageContent) {
            const receivedMessage: ReceivedMessage = {
              id: msg.key.id || Date.now().toString(),
              from: msg.key.remoteJid || "unknown",
              message: messageContent,
              timestamp: msg.messageTimestamp
                ? typeof msg.messageTimestamp === "number"
                  ? msg.messageTimestamp * 1000
                  : Number(msg.messageTimestamp) * 1000
                : Date.now(),
              pushName: msg.pushName || undefined,
            };

            this.messages.unshift(receivedMessage);
            // Keep only last 100 messages
            if (this.messages.length > 100) {
              this.messages = this.messages.slice(0, 100);
            }

            console.log("[WhatsApp] New message from:", receivedMessage.from);
          }
        }
      }
    });
  }

  // Extract message content
  private extractMessageContent(message: proto.IMessage): string | null {
    if (message.conversation) return message.conversation;
    if (message.extendedTextMessage?.text) return message.extendedTextMessage.text;
    if (message.imageMessage?.caption) return `[Image] ${message.imageMessage.caption}`;
    if (message.imageMessage) return "[Image]";
    if (message.videoMessage?.caption) return `[Video] ${message.videoMessage.caption}`;
    if (message.videoMessage) return "[Video]";
    if (message.audioMessage) return "[Audio]";
    if (message.documentMessage?.fileName)
      return `[Document] ${message.documentMessage.fileName}`;
    if (message.stickerMessage) return "[Sticker]";
    if (message.contactMessage?.displayName)
      return `[Contact] ${message.contactMessage.displayName}`;
    if (message.locationMessage) return "[Location]";
    return null;
  }

  // Send message
  async sendMessage(to: string, message: string): Promise<{ success: boolean; message: string }> {
    if (!this.socket || this.connectionStatus !== "connected") {
      throw new Error("WhatsApp not connected");
    }

    // Format phone number
    let jid = to.replace(/[^0-9]/g, "");
    if (!jid.includes("@")) {
      jid = `${jid}@s.whatsapp.net`;
    }

    try {
      await this.socket.sendMessage(jid, { text: message });
      return { success: true, message: "Message sent successfully" };
    } catch (error) {
      console.error("[WhatsApp] Error sending message:", error);
      throw new Error("Failed to send message");
    }
  }

  // Get messages
  getMessages(limit: number = 50): ReceivedMessage[] {
    return this.messages.slice(0, limit);
  }

  // Clear messages
  clearMessages() {
    this.messages = [];
  }

  // Disconnect
  async disconnect(): Promise<{ message: string }> {
    if (this.socket) {
      this.socket.ev.removeAllListeners("connection.update");
      this.socket.ev.removeAllListeners("creds.update");
      this.socket.ev.removeAllListeners("messages.upsert");
      await this.socket.logout();
      this.socket = null;
    }

    this.clearAuth();
    this.connectionStatus = "disconnected";
    this.qrCodeBase64 = null;
    this.connectedPhone = null;
    this.messages = [];

    return { message: "Disconnected successfully" };
  }

  // Clear auth files
  private clearAuth() {
    try {
      if (fs.existsSync(this.authDir)) {
        fs.rmSync(this.authDir, { recursive: true, force: true });
        this.ensureAuthDir();
      }
    } catch (error) {
      console.error("[WhatsApp] Error clearing auth:", error);
    }
  }
}

// Singleton accessor
export function getWhatsAppSession(): WhatsAppSession {
  if (!global.whatsappSession) {
    global.whatsappSession = new WhatsAppSession();
  }
  return global.whatsappSession;
}
