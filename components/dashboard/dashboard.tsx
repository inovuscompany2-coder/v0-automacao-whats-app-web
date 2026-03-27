"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { WhatsAppConnection } from "./whatsapp-connection";
import { MessageFlowEditor } from "./message-flow-editor";
import { ContactHistory } from "./contact-history";
import { ListFilter } from "./list-filter";
import {
  MessageSquare,
  History,
  Filter,
  LogOut,
  User,
  Plus,
  Phone,
  Power,
} from "lucide-react";

interface DashboardProps {
  userId: string;
  userEmail: string;
}

interface WhatsAppSession {
  id: string;
  phone_number: string | null;
  session_name: string;
  is_connected: boolean;
  last_connected_at: string | null;
}

export function Dashboard({ userId, userEmail }: DashboardProps) {
  const [sessions, setSessions] = useState<WhatsAppSession[]>([]);
  const [activeSession, setActiveSession] = useState<WhatsAppSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [showConnection, setShowConnection] = useState(false);
  const [activeTab, setActiveTab] = useState("disparo");
  const router = useRouter();
  const supabase = createClient();

  const fetchSessions = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("whatsapp_sessions")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setSessions(data || []);

      // Se tiver sessao conectada, seleciona ela
      const connectedSession = data?.find((s) => s.is_connected);
      if (connectedSession) {
        setActiveSession(connectedSession);
      } else if (data && data.length > 0) {
        setActiveSession(data[0]);
      }
    } catch (error) {
      console.error("Erro ao buscar sessoes:", error);
    } finally {
      setLoading(false);
    }
  }, [supabase, userId]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/auth/login");
    router.refresh();
  };

  const handleSessionConnected = (session: WhatsAppSession) => {
    setActiveSession(session);
    setShowConnection(false);
    fetchSessions();
  };

  // Se nao tiver nenhuma sessao ou quiser conectar nova
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Spinner className="h-8 w-8" />
          <p className="text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  // Se nao tem sessao ou quer conectar nova
  if (sessions.length === 0 || showConnection) {
    return (
      <div className="min-h-screen bg-background">
        {/* Header */}
        <header className="border-b border-border bg-background">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
            <h1 className="text-lg font-semibold">WhatsApp Automation</h1>
            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground">{userEmail}</span>
              <Button onClick={handleLogout} variant="ghost" size="sm">
                <LogOut className="mr-2 h-4 w-4" />
                Sair
              </Button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-8">
          {sessions.length > 0 && (
            <Button
              onClick={() => setShowConnection(false)}
              variant="outline"
              className="mb-4"
            >
              Voltar
            </Button>
          )}
          <WhatsAppConnection
            userId={userId}
            onConnected={handleSessionConnected}
          />
        </main>
      </div>
    );
  }

  // Dashboard principal
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
          <div className="flex items-center gap-4">
            <h1 className="text-lg font-semibold">WhatsApp Automation</h1>

            {/* Seletor de Sessao */}
            {sessions.length > 0 && (
              <div className="flex items-center gap-2">
                <select
                  value={activeSession?.id || ""}
                  onChange={(e) => {
                    const session = sessions.find((s) => s.id === e.target.value);
                    setActiveSession(session || null);
                  }}
                  className="h-8 rounded-md border border-border bg-background px-2 text-sm"
                >
                  {sessions.map((session) => (
                    <option key={session.id} value={session.id}>
                      {session.session_name}{" "}
                      {session.phone_number ? `(${session.phone_number})` : ""}
                    </option>
                  ))}
                </select>

                {activeSession?.is_connected ? (
                  <Badge className="bg-emerald-500/10 text-emerald-600">
                    <div className="mr-1.5 h-2 w-2 rounded-full bg-emerald-500" />
                    Conectado
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="text-muted-foreground">
                    Desconectado
                  </Badge>
                )}

                <Button
                  onClick={() => setShowConnection(true)}
                  variant="outline"
                  size="sm"
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  Nova Conexao
                </Button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">{userEmail}</span>
            </div>
            <Button onClick={handleLogout} variant="ghost" size="sm">
              <LogOut className="mr-2 h-4 w-4" />
              Sair
            </Button>
          </div>
        </div>
      </header>

      {/* Conteudo Principal */}
      <main className="mx-auto max-w-7xl px-4 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="disparo" className="gap-2">
              <MessageSquare className="h-4 w-4" />
              Disparo
            </TabsTrigger>
            <TabsTrigger value="historico" className="gap-2">
              <History className="h-4 w-4" />
              Historico
            </TabsTrigger>
            <TabsTrigger value="filtro" className="gap-2">
              <Filter className="h-4 w-4" />
              Filtro de Lista
            </TabsTrigger>
          </TabsList>

          <TabsContent value="disparo">
            {activeSession ? (
              <MessageFlowEditor
                userId={userId}
                sessionId={activeSession.id}
                isConnected={activeSession.is_connected}
              />
            ) : (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Phone className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">
                    Selecione ou conecte um WhatsApp para comecar
                  </p>
                  <Button
                    onClick={() => setShowConnection(true)}
                    className="mt-4"
                  >
                    <Power className="mr-2 h-4 w-4" />
                    Conectar WhatsApp
                  </Button>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="historico">
            <ContactHistory userId={userId} sessionId={activeSession?.id} />
          </TabsContent>

          <TabsContent value="filtro">
            <ListFilter userId={userId} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
