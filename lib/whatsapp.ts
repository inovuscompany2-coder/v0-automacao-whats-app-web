// WhatsApp Client
// Uses local singleton session in development

import { getWhatsAppSession, type ReceivedMessage } from "./whatsapp/session";

export interface WhatsAppStatus {
  connected: boolean;
  phone?: string | null;
  qrCode?: string | null;
  connecting: boolean;
  status: string;
}

export type { ReceivedMessage };

export const whatsappClient = {
  // Get QR Code for connection
  getQR(): { qrCode: string | null; connected: boolean; connecting: boolean; status: string } {
    const session = getWhatsAppSession();
    return session.getQR();
  },

  // Get connection status
  getStatus(): WhatsAppStatus {
    const session = getWhatsAppSession();
    return session.getStatus();
  },

  // Initiate connection
  async connect(): Promise<{ message: string }> {
    const session = getWhatsAppSession();
    return session.connect();
  },

  // Disconnect
  async disconnect(): Promise<{ message: string }> {
    const session = getWhatsAppSession();
    return session.disconnect();
  },

  // Send message
  async sendMessage(
    to: string,
    message: string
  ): Promise<{ success: boolean; message: string }> {
    const session = getWhatsAppSession();
    return session.sendMessage(to, message);
  },

  // Get received messages
  getMessages(limit: number = 50): { messages: ReceivedMessage[] } {
    const session = getWhatsAppSession();
    return { messages: session.getMessages(limit) };
  },

  // Clear messages
  clearMessages(): { message: string } {
    const session = getWhatsAppSession();
    session.clearMessages();
    return { message: "Messages cleared" };
  },
};
