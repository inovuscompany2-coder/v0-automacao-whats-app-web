"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { RefreshCw, Trash2 } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";

interface Message {
  id: string;
  from: string;
  message: string;
  timestamp: number;
  pushName?: string;
}

interface MessagesListProps {
  disabled: boolean;
}

export function MessagesList({ disabled }: MessagesListProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchMessages = async () => {
    if (disabled) return;
    
    setLoading(true);
    try {
      const response = await fetch("/api/whatsapp/messages?limit=50");
      const data = await response.json();
      if (data.messages) {
        setMessages(data.messages.reverse());
      }
    } catch (error) {
      console.error("Error fetching messages:", error);
    } finally {
      setLoading(false);
    }
  };

  const clearMessages = async () => {
    try {
      await fetch("/api/whatsapp/messages", { method: "DELETE" });
      setMessages([]);
    } catch (error) {
      console.error("Error clearing messages:", error);
    }
  };

  useEffect(() => {
    if (!disabled) {
      fetchMessages();
      const interval = setInterval(fetchMessages, 5000);
      return () => clearInterval(interval);
    }
  }, [disabled]);

  const formatPhone = (jid: string) => {
    const phone = jid.split("@")[0];
    return phone.replace(/(\d{2})(\d{2})(\d{5})(\d{4})/, "+$1 ($2) $3-$4");
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp * 1000);
    return date.toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (disabled) {
    return (
      <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-border">
        <p className="text-sm text-muted-foreground">
          Conecte o WhatsApp para ver as mensagens
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-foreground">
          Mensagens Recebidas
        </h3>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchMessages}
            disabled={loading}
          >
            {loading ? (
              <Spinner className="h-4 w-4" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={clearMessages}
            disabled={messages.length === 0}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <ScrollArea className="h-64 rounded-lg border border-border">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center p-4">
            <p className="text-sm text-muted-foreground">
              Nenhuma mensagem recebida
            </p>
          </div>
        ) : (
          <div className="space-y-2 p-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className="rounded-lg border border-border bg-card p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-foreground truncate">
                      {msg.pushName || formatPhone(msg.from)}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {formatPhone(msg.from)}
                    </p>
                  </div>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {formatTime(msg.timestamp)}
                  </span>
                </div>
                <p className="mt-2 text-sm text-foreground break-words">
                  {msg.message}
                </p>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
