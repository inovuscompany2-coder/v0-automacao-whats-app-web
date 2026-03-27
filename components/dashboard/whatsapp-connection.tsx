"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { QRCodeDisplay } from "@/components/whatsapp/qr-code-display";
import { Power, AlertCircle } from "lucide-react";

interface WhatsAppConnectionProps {
  userId: string;
  onConnected: (session: any) => void;
}

export function WhatsAppConnection({ userId, onConnected }: WhatsAppConnectionProps) {
  const [sessionName, setSessionName] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const supabase = createClient();

  const checkConnection = useCallback(async () => {
    if (!sessionId) return;

    try {
      const response = await fetch(`/api/whatsapp/status?sessionId=${sessionId}`);
      const data = await response.json();

      if (data.connected) {
        // Atualiza no banco
        const { data: session, error } = await supabase
          .from("whatsapp_sessions")
          .update({
            is_connected: true,
            phone_number: data.phone || null,
            last_connected_at: new Date().toISOString(),
          })
          .eq("id", sessionId)
          .select()
          .single();

        if (!error && session) {
          onConnected(session);
        }
      }
    } catch (err) {
      // Silent fail
    }
  }, [sessionId, supabase, onConnected]);

  const fetchQR = useCallback(async () => {
    if (!sessionId) return;

    try {
      const response = await fetch(`/api/whatsapp/qr?sessionId=${sessionId}`);
      const data = await response.json();
      if (data.qrCode) {
        setQrCode(data.qrCode);
      }
    } catch (err) {
      // Silent fail
    }
  }, [sessionId]);

  useEffect(() => {
    if (connecting && sessionId) {
      const statusInterval = setInterval(checkConnection, 2000);
      const qrInterval = setInterval(fetchQR, 1500);

      return () => {
        clearInterval(statusInterval);
        clearInterval(qrInterval);
      };
    }
  }, [connecting, sessionId, checkConnection, fetchQR]);

  const handleConnect = async () => {
    if (!sessionName.trim()) {
      setError("Digite um nome para identificar essa conexao");
      return;
    }

    setConnecting(true);
    setError(null);

    try {
      // Cria a sessao no banco
      const { data: session, error: dbError } = await supabase
        .from("whatsapp_sessions")
        .insert({
          user_id: userId,
          session_name: sessionName.trim(),
          is_connected: false,
        })
        .select()
        .single();

      if (dbError) throw dbError;

      setSessionId(session.id);

      // Inicia a conexao no servico
      const response = await fetch("/api/whatsapp/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: session.id }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Falha ao iniciar conexao");
      }

      // Busca QR code
      setTimeout(fetchQR, 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao conectar");
      setConnecting(false);
    }
  };

  return (
    <div className="flex items-center justify-center py-8">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Conectar WhatsApp</CardTitle>
          <CardDescription>
            Escaneie o QR Code para vincular seu WhatsApp
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {error && (
            <div className="flex items-center gap-2 p-3 bg-destructive/10 text-destructive rounded-lg text-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {!connecting ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="sessionName">Nome da Conexao</Label>
                <Input
                  id="sessionName"
                  placeholder="Ex: WhatsApp Comercial"
                  value={sessionName}
                  onChange={(e) => setSessionName(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Um nome para identificar essa conexao (ex: comercial, suporte)
                </p>
              </div>

              <Button
                onClick={handleConnect}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                size="lg"
              >
                <Power className="mr-2 h-4 w-4" />
                Iniciar Conexao
              </Button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-6">
              <QRCodeDisplay qrCode={qrCode} isLoading={!qrCode} />

              {!qrCode && (
                <p className="text-sm text-muted-foreground">
                  Aguardando QR Code...
                </p>
              )}

              {qrCode && (
                <p className="text-sm text-muted-foreground text-center">
                  Abra o WhatsApp no celular, va em{" "}
                  <strong>Aparelhos Conectados</strong> e escaneie o codigo
                </p>
              )}

              <Button
                onClick={() => {
                  setConnecting(false);
                  setQrCode(null);
                  setSessionId(null);
                }}
                variant="outline"
              >
                Cancelar
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
