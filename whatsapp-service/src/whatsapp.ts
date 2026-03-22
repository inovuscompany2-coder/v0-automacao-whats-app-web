import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  WASocket,
  proto,
  WAMessage,
} from "@whiskeysockets/baileys";
import { Boom } from "@hapi/boom";
import * as QRCode from "qrcode";
import pino from "pino";
import * as path from "path";
import * as fs from "fs";

const logger = pino({ level: "silent" });

export interface WhatsAppStatus {
  connected: boolean;
  phone?: string;
  qrCode?: string;
  connecting: boolean;
}

export interface ReceivedMessage {
  id: string;
  from: string;
  message: string;
  timestamp: number;
  pushName?: string;
}

class WhatsAppService {
  private socket: WASocket | null = null;
  private status: WhatsAppStatus = {
    connected: false,
    connecting: false,
  };
  private qrCode: string | null = null;
  private messages: ReceivedMessage[] = [];
  private sessionPath: string;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  constructor() {
    this.sessionPath = path.join(process.cwd(), "session");
    this.ensureSessionDir();
  }

  private ensureSessionDir() {
    if (!fs.existsSync(this.sessionPath)) {
      fs.mkdirSync(this.sessionPath, { recursive: true });
    }
  }

  async connect(): Promise<void> {
    if (this.status.connecting || this.status.connected) {
      console.log("[WhatsApp] Already connected or connecting");
      return;
    }

    this.status.connecting = true;
    console.log("[WhatsApp] Starting connection...");

    try {
      const { state, saveCreds } = await useMultiFileAuthState(this.sessionPath);

      this.socket = makeWASocket({
        auth: state,
        printQRInTerminal: true,
        logger,
        browser: ["WhatsApp Automation", "Chrome", "1.0.0"],
        connectTimeoutMs: 60000,
        defaultQueryTimeoutMs: 60000,
      });

      // Handle connection updates
      this.socket.ev.on("connection.update", async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          console.log("[WhatsApp] QR Code received");
          this.qrCode = await QRCode.toDataURL(qr);
          this.status.qrCode = this.qrCode;
        }

        if (connection === "close") {
          const shouldReconnect =
            (lastDisconnect?.error as Boom)?.output?.statusCode !==
            DisconnectReason.loggedOut;

          console.log(
            "[WhatsApp] Connection closed, reconnecting:",
            shouldReconnect
          );

          this.status.connected = false;
          this.status.connecting = false;
          this.status.phone = undefined;
          this.qrCode = null;
          this.status.qrCode = undefined;

          if (shouldReconnect && this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            console.log(
              `[WhatsApp] Reconnecting... Attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts}`
            );
            setTimeout(() => this.connect(), 3000);
          } else if (!shouldReconnect) {
            console.log("[WhatsApp] Logged out, clearing session");
            this.clearSession();
          }
        } else if (connection === "open") {
          console.log("[WhatsApp] Connected successfully!");
          this.status.connected = true;
          this.status.connecting = false;
          this.qrCode = null;
          this.status.qrCode = undefined;
          this.reconnectAttempts = 0;

          // Get connected phone number
          const user = this.socket?.user;
          if (user) {
            this.status.phone = user.id.split(":")[0];
            console.log("[WhatsApp] Phone:", this.status.phone);
          }
        }
      });

      // Save credentials on update
      this.socket.ev.on("creds.update", saveCreds);

      // Handle incoming messages
      this.socket.ev.on("messages.upsert", (m) => {
        for (const msg of m.messages) {
          if (!msg.key.fromMe && msg.message) {
            const messageContent = this.extractMessageContent(msg);
            if (messageContent) {
              const receivedMsg: ReceivedMessage = {
                id: msg.key.id || Date.now().toString(),
                from: msg.key.remoteJid || "",
                message: messageContent,
                timestamp: msg.messageTimestamp as number,
                pushName: msg.pushName,
              };
              this.messages.push(receivedMsg);
              // Keep only last 100 messages
              if (this.messages.length > 100) {
                this.messages = this.messages.slice(-100);
              }
              console.log(
                `[WhatsApp] Message from ${receivedMsg.pushName || receivedMsg.from}: ${receivedMsg.message}`
              );
            }
          }
        }
      });
    } catch (error) {
      console.error("[WhatsApp] Connection error:", error);
      this.status.connecting = false;
      throw error;
    }
  }

  private extractMessageContent(msg: WAMessage): string | null {
    const message = msg.message;
    if (!message) return null;

    if (message.conversation) return message.conversation;
    if (message.extendedTextMessage?.text) return message.extendedTextMessage.text;
    if (message.imageMessage?.caption) return `[Imagem] ${message.imageMessage.caption}`;
    if (message.videoMessage?.caption) return `[Vídeo] ${message.videoMessage.caption}`;
    if (message.documentMessage?.fileName)
      return `[Documento] ${message.documentMessage.fileName}`;
    if (message.audioMessage) return "[Áudio]";
    if (message.stickerMessage) return "[Sticker]";
    if (message.contactMessage?.displayName)
      return `[Contato] ${message.contactMessage.displayName}`;
    if (message.locationMessage) return "[Localização]";

    return null;
  }

  async disconnect(): Promise<void> {
    if (this.socket) {
      console.log("[WhatsApp] Disconnecting...");
      await this.socket.logout();
      this.socket = null;
      this.status = {
        connected: false,
        connecting: false,
      };
      this.qrCode = null;
      this.clearSession();
    }
  }

  private clearSession(): void {
    try {
      if (fs.existsSync(this.sessionPath)) {
        fs.rmSync(this.sessionPath, { recursive: true, force: true });
        this.ensureSessionDir();
      }
    } catch (error) {
      console.error("[WhatsApp] Error clearing session:", error);
    }
  }

  getStatus(): WhatsAppStatus {
    return { ...this.status };
  }

  getQRCode(): string | null {
    return this.qrCode;
  }

  async sendMessage(to: string, message: string): Promise<boolean> {
    if (!this.socket || !this.status.connected) {
      throw new Error("WhatsApp não conectado");
    }

    try {
      // Format phone number
      let jid = to.replace(/\D/g, "");
      if (!jid.includes("@")) {
        jid = `${jid}@s.whatsapp.net`;
      }

      await this.socket.sendMessage(jid, { text: message });
      console.log(`[WhatsApp] Message sent to ${to}`);
      return true;
    } catch (error) {
      console.error("[WhatsApp] Error sending message:", error);
      throw error;
    }
  }

  getMessages(limit: number = 50): ReceivedMessage[] {
    return this.messages.slice(-limit);
  }

  clearMessages(): void {
    this.messages = [];
  }
}

export const whatsappService = new WhatsAppService();
