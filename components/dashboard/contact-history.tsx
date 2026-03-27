"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Search,
  MessageCircle,
  Check,
  X,
  Clock,
  RefreshCw,
  Eye,
  MessageSquareReply,
} from "lucide-react";

interface SentMessage {
  id: string;
  contact_number: string;
  messages_content: string[];
  status: string;
  has_replied: boolean;
  created_at: string;
  dispatch_id: string | null;
}

interface Dispatch {
  id: string;
  total_contacts: number;
  sent_count: number;
  error_count: number;
  status: string;
  created_at: string;
}

interface ContactHistoryProps {
  userId: string;
  sessionId?: string;
}

export function ContactHistory({ userId, sessionId }: ContactHistoryProps) {
  const [messages, setMessages] = useState<SentMessage[]>([]);
  const [dispatches, setDispatches] = useState<Dispatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterReply, setFilterReply] = useState<string>("all");
  const [selectedDispatch, setSelectedDispatch] = useState<string>("all");
  const [selectedMessage, setSelectedMessage] = useState<SentMessage | null>(null);
  const supabase = createClient();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      // Buscar disparos
      const { data: dispatchData } = await supabase
        .from("dispatches")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      setDispatches(dispatchData || []);

      // Buscar mensagens
      let query = supabase
        .from("sent_messages")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (sessionId) {
        query = query.eq("session_id", sessionId);
      }

      const { data: messageData } = await query;
      setMessages(messageData || []);
    } catch (error) {
      console.error("Erro ao buscar historico:", error);
    } finally {
      setLoading(false);
    }
  }, [supabase, userId, sessionId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Marcar como respondido
  const toggleReplied = async (messageId: string, currentValue: boolean) => {
    await supabase
      .from("sent_messages")
      .update({ has_replied: !currentValue })
      .eq("id", messageId);

    setMessages(
      messages.map((m) =>
        m.id === messageId ? { ...m, has_replied: !currentValue } : m
      )
    );
  };

  // Filtrar mensagens
  const filteredMessages = messages.filter((msg) => {
    const matchesSearch = msg.contact_number.includes(searchTerm.replace(/\D/g, ""));
    const matchesStatus =
      filterStatus === "all" || msg.status === filterStatus;
    const matchesReply =
      filterReply === "all" ||
      (filterReply === "replied" && msg.has_replied) ||
      (filterReply === "not_replied" && !msg.has_replied);
    const matchesDispatch =
      selectedDispatch === "all" || msg.dispatch_id === selectedDispatch;

    return matchesSearch && matchesStatus && matchesReply && matchesDispatch;
  });

  // Estatisticas
  const stats = {
    total: messages.length,
    sent: messages.filter((m) => m.status === "sent").length,
    error: messages.filter((m) => m.status === "error").length,
    replied: messages.filter((m) => m.has_replied).length,
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Spinner className="h-8 w-8" />
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      {/* Dialog de detalhes */}
      <Dialog open={!!selectedMessage} onOpenChange={() => setSelectedMessage(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Detalhes da Mensagem</DialogTitle>
            <DialogDescription>
              Contato: +{selectedMessage?.contact_number}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Badge
                variant={selectedMessage?.status === "sent" ? "default" : "destructive"}
              >
                {selectedMessage?.status === "sent" ? "Enviado" : "Erro"}
              </Badge>
              {selectedMessage?.has_replied && (
                <Badge className="bg-emerald-500/10 text-emerald-600">
                  <MessageSquareReply className="mr-1 h-3 w-3" />
                  Respondeu
                </Badge>
              )}
            </div>

            <div>
              <p className="text-sm font-medium mb-2">Mensagens enviadas:</p>
              <div className="space-y-2">
                {selectedMessage?.messages_content.map((msg, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg bg-muted p-3 text-sm whitespace-pre-wrap"
                  >
                    {msg}
                  </div>
                ))}
              </div>
            </div>

            <div className="text-xs text-muted-foreground">
              Enviado em:{" "}
              {selectedMessage?.created_at &&
                new Date(selectedMessage.created_at).toLocaleString()}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <div className="space-y-6">
        {/* Estatisticas */}
        <div className="grid grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{stats.total}</div>
              <p className="text-xs text-muted-foreground">Total de Contatos</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-emerald-600">{stats.sent}</div>
              <p className="text-xs text-muted-foreground">Mensagens Enviadas</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-destructive">{stats.error}</div>
              <p className="text-xs text-muted-foreground">Erros</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-blue-600">{stats.replied}</div>
              <p className="text-xs text-muted-foreground">Respostas</p>
            </CardContent>
          </Card>
        </div>

        {/* Filtros */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Historico de Contatos</CardTitle>
              <Button onClick={fetchData} variant="outline" size="sm">
                <RefreshCw className="mr-2 h-4 w-4" />
                Atualizar
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4 mb-6">
              <div className="flex-1 min-w-[200px]">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar por numero..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>

              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos Status</SelectItem>
                  <SelectItem value="sent">Enviados</SelectItem>
                  <SelectItem value="error">Erros</SelectItem>
                </SelectContent>
              </Select>

              <Select value={filterReply} onValueChange={setFilterReply}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Respostas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas</SelectItem>
                  <SelectItem value="replied">Responderam</SelectItem>
                  <SelectItem value="not_replied">Nao Responderam</SelectItem>
                </SelectContent>
              </Select>

              <Select value={selectedDispatch} onValueChange={setSelectedDispatch}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="Disparo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos Disparos</SelectItem>
                  {dispatches.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {new Date(d.created_at).toLocaleDateString()} ({d.total_contacts})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Tabela */}
            <div className="rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Numero</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Respondeu</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead className="text-right">Acoes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredMessages.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8">
                        <MessageCircle className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
                        <p className="text-muted-foreground">
                          Nenhum contato encontrado
                        </p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredMessages.map((msg) => (
                      <TableRow key={msg.id}>
                        <TableCell className="font-mono">+{msg.contact_number}</TableCell>
                        <TableCell>
                          {msg.status === "sent" ? (
                            <Badge className="bg-emerald-500/10 text-emerald-600">
                              <Check className="mr-1 h-3 w-3" />
                              Enviado
                            </Badge>
                          ) : (
                            <Badge variant="destructive">
                              <X className="mr-1 h-3 w-3" />
                              Erro
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleReplied(msg.id, msg.has_replied)}
                            className={
                              msg.has_replied
                                ? "text-emerald-600 hover:text-emerald-700"
                                : "text-muted-foreground"
                            }
                          >
                            {msg.has_replied ? (
                              <>
                                <MessageSquareReply className="mr-1 h-4 w-4" />
                                Sim
                              </>
                            ) : (
                              <>
                                <Clock className="mr-1 h-4 w-4" />
                                Nao
                              </>
                            )}
                          </Button>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {new Date(msg.created_at).toLocaleString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedMessage(msg)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {filteredMessages.length > 0 && (
              <p className="text-xs text-muted-foreground mt-4">
                Mostrando {filteredMessages.length} de {messages.length} contatos
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
