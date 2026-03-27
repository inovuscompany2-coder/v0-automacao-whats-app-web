"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Spinner } from "@/components/ui/spinner";
import { QRCodeDisplay } from "./qr-code-display";
import { ConnectionStatus } from "./connection-status";
import { MessageSender } from "./message-sender";
import { MessagesList } from "./messages-list";
import { Power, PowerOff, MessageSquare, Inbox } from "lucide-react";

interface Status {
  connected: boolean;
  connecting: boolean;
  phone?: string;
  qrCode?: string;
}

export function WhatsAppConnect() {
  const [status, setStatus] = useState<Status>({
    connected: false,
    connecting: false,
  });
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/whatsapp/status");
      const data = await response.json();
      setStatus(data);
      setError(null);
    } catch {
      setError("Serviço indisponível");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchQR = useCallback(async () => {
    if (status.connected) return;

    try {
      const response = await fetch("/api/whatsapp/qr");
      const data = await response.json();
      if (data.qrCode) {
        setQrCode(data.qrCode);
      }
    } catch {
      // Silent fail for QR fetch
    }
  }, [status.connected]);

  useEffect(() => {
    fetchStatus();
    const statusInterval = setInterval(fetchStatus, 2000);
    return () => clearInterval(statusInterval);
  }, [fetchStatus]);

  useEffect(() => {
    if (!status.connected && status.connecting) {
      const qrInterval = setInterval(fetchQR, 1500);
      return () => clearInterval(qrInterval);
    } else if (status.connected) {
      setQrCode(null);
    }
  }, [status.connected, status.connecting, fetchQR]);

  const handleConnect = async () => {
    setActionLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/whatsapp/connect", {
        method: "POST",
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Falha ao conectar");
      }

      // Start polling for QR
      setTimeout(fetchQR, 500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro desconhecido");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDisconnect = async () => {
    setActionLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/whatsapp/disconnect", {
        method: "POST",
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Falha ao desconectar");
      }

      setQrCode(null);
      setStatus({ connected: false, connecting: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro desconhecido");
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center gap-4 py-12">
            <Spinner className="h-8 w-8" />
            <p className="text-muted-foreground">Carregando...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              WhatsApp Automation
            </h1>
            <p className="text-sm text-muted-foreground">
              Conecte seu WhatsApp para enviar e receber mensagens
            </p>
          </div>
          <ConnectionStatus
            connected={status.connected}
            connecting={status.connecting}
            phone={status.phone}
          />
        </div>

        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4">
            <p className="text-sm font-medium text-destructive">{error}</p>
            {error === "Serviço indisponível" && (
              <p className="mt-2 text-sm text-muted-foreground">
                Configure a variável <code className="rounded bg-muted px-1.5 py-0.5 text-xs">WHATSAPP_SERVICE_URL</code> nas Vars 
                apontando para o serviço WhatsApp (ex: https://seu-servico.onrender.com)
              </p>
            )}
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          {/* Connection Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Conexão</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-6">
              {!status.connected ? (
                <>
                  <QRCodeDisplay
                    qrCode={qrCode}
                    isLoading={status.connecting && !qrCode}
                  />
                  <Button
                    onClick={handleConnect}
                    disabled={actionLoading || status.connecting}
                    className="w-full"
                    size="lg"
                  >
                    {actionLoading ? (
                      <>
                        <Spinner className="mr-2 h-4 w-4" />
                        Iniciando...
                      </>
                    ) : status.connecting ? (
                      <>
                        <Spinner className="mr-2 h-4 w-4" />
                        Aguardando scan...
                      </>
                    ) : (
                      <>
                        <Power className="mr-2 h-4 w-4" />
                        Conectar WhatsApp
                      </>
                    )}
                  </Button>
                </>
              ) : (
                <div className="flex w-full flex-col items-center gap-6">
                  <div className="flex h-32 w-32 items-center justify-center rounded-full bg-emerald-500/10">
                    <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/20">
                      <svg
                        viewBox="0 0 24 24"
                        className="h-10 w-10 text-emerald-500"
                        fill="currentColor"
                      >
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                      </svg>
                    </div>
                  </div>
                  <div className="text-center">
                    <p className="font-medium text-foreground">
                      WhatsApp Conectado
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Sessão ativa e pronta para uso
                    </p>
                  </div>
                  <Button
                    onClick={handleDisconnect}
                    disabled={actionLoading}
                    variant="destructive"
                    className="w-full"
                    size="lg"
                  >
                    {actionLoading ? (
                      <>
                        <Spinner className="mr-2 h-4 w-4" />
                        Desconectando...
                      </>
                    ) : (
                      <>
                        <PowerOff className="mr-2 h-4 w-4" />
                        Desconectar
                      </>
                    )}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Actions Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Ações</CardTitle>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="send" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="send" className="gap-2">
                    <MessageSquare className="h-4 w-4" />
                    Enviar
                  </TabsTrigger>
                  <TabsTrigger value="inbox" className="gap-2">
                    <Inbox className="h-4 w-4" />
                    Recebidas
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="send" className="mt-4">
                  <MessageSender disabled={!status.connected} />
                </TabsContent>
                <TabsContent value="inbox" className="mt-4">
                  <MessagesList disabled={!status.connected} />
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>

        {/* Info Card */}
        <Card className="border-dashed border-emerald-500/30 bg-emerald-500/5">
          <CardContent className="py-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="flex-1 space-y-2">
                <h3 className="font-medium text-foreground">
                  Arquitetura
                </h3>
                <p className="text-sm text-muted-foreground">
                  Este frontend se comunica com o serviço WhatsApp via API REST.
                  A pasta <code className="rounded bg-muted px-1.5 py-0.5 text-xs">whatsapp-service/</code> usa{" "}
                  <strong>whatsapp-web.js</strong> + Puppeteer e deve rodar em servidor persistente.
                </p>
              </div>
              <div className="flex-1 space-y-2">
                <h3 className="font-medium text-foreground">
                  Deploy
                </h3>
                <ol className="list-inside list-decimal space-y-1 text-sm text-muted-foreground">
                  <li>Deploy <code className="rounded bg-muted px-1.5 py-0.5 text-xs">whatsapp-service/</code> no Railway/Render</li>
                  <li>Use o Dockerfile incluso para build</li>
                  <li>Configure <code className="rounded bg-muted px-1.5 py-0.5 text-xs">WHATSAPP_SERVICE_URL</code> nas Vars</li>
                  <li>O frontend funciona na Vercel normalmente</li>
                </ol>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
