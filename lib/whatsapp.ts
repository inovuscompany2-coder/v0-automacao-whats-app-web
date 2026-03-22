// WhatsApp Service Client
// This client communicates with the WhatsApp service running on a separate server

const WHATSAPP_SERVICE_URL = process.env.WHATSAPP_SERVICE_URL || "http://localhost:3001";
const WHATSAPP_API_TOKEN = process.env.WHATSAPP_API_TOKEN || "your-secret-token";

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

async function fetchFromService<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${WHATSAPP_SERVICE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${WHATSAPP_API_TOKEN}`,
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: "Unknown error" }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  return response.json();
}

export const whatsappClient = {
  // Get QR Code for connection
  async getQR(): Promise<{ qrCode: string | null; connected: boolean; connecting: boolean }> {
    return fetchFromService("/qr");
  },

  // Get connection status
  async getStatus(): Promise<WhatsAppStatus> {
    return fetchFromService("/status");
  },

  // Initiate connection
  async connect(): Promise<{ message: string }> {
    return fetchFromService("/connect", { method: "POST" });
  },

  // Disconnect
  async disconnect(): Promise<{ message: string }> {
    return fetchFromService("/disconnect", { method: "POST" });
  },

  // Send message
  async sendMessage(
    to: string,
    message: string
  ): Promise<{ success: boolean; message: string }> {
    return fetchFromService("/send", {
      method: "POST",
      body: JSON.stringify({ to, message }),
    });
  },

  // Get received messages
  async getMessages(limit: number = 50): Promise<{ messages: ReceivedMessage[] }> {
    return fetchFromService(`/messages?limit=${limit}`);
  },

  // Clear messages
  async clearMessages(): Promise<{ message: string }> {
    return fetchFromService("/messages", { method: "DELETE" });
  },
};
