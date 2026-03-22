"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Send } from "lucide-react";

interface MessageSenderProps {
  disabled: boolean;
}

export function MessageSender({ disabled }: MessageSenderProps) {
  const [to, setTo] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  const handleSend = async () => {
    if (!to || !message) return;

    setSending(true);
    setResult(null);

    try {
      const response = await fetch("/api/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to, message }),
      });

      const data = await response.json();

      if (response.ok) {
        setResult({ success: true, message: "Mensagem enviada com sucesso!" });
        setMessage("");
      } else {
        setResult({ success: false, message: data.error || "Erro ao enviar" });
      }
    } catch {
      setResult({ success: false, message: "Erro de conexão" });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <FieldGroup>
        <Field>
          <FieldLabel>Número do destinatário</FieldLabel>
          <Input
            type="tel"
            placeholder="5511999999999"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            disabled={disabled || sending}
          />
          <p className="text-xs text-muted-foreground mt-1">
            Formato: código do país + DDD + número (sem espaços ou símbolos)
          </p>
        </Field>
        <Field>
          <FieldLabel>Mensagem</FieldLabel>
          <Textarea
            placeholder="Digite sua mensagem..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            disabled={disabled || sending}
            rows={3}
          />
        </Field>
      </FieldGroup>

      <Button
        onClick={handleSend}
        disabled={disabled || sending || !to || !message}
        className="w-full"
      >
        {sending ? (
          <>
            <Spinner className="mr-2 h-4 w-4" />
            Enviando...
          </>
        ) : (
          <>
            <Send className="mr-2 h-4 w-4" />
            Enviar Mensagem
          </>
        )}
      </Button>

      {result && (
        <p
          className={cn(
            "text-sm text-center",
            result.success ? "text-emerald-600" : "text-destructive"
          )}
        >
          {result.message}
        </p>
      )}
    </div>
  );
}

function cn(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}
