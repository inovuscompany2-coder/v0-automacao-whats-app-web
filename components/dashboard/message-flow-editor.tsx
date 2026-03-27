"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Plus,
  Trash2,
  Play,
  Square,
  Check,
  X,
  Clock,
  Send,
  Users,
  MessageSquare,
  Shuffle,
  AlertCircle,
  Save,
  FolderOpen,
  AlertTriangle,
} from "lucide-react";

interface MessageVariation {
  id: string;
  content: string;
}

interface MessageStep {
  id: string;
  variations: MessageVariation[];
  delay: number;
}

interface ContactStatus {
  number: string;
  status: "pending" | "sending" | "success" | "error";
  error?: string;
  messagesSent: number;
}

interface SavedFlow {
  id: string;
  name: string;
  steps: MessageStep[];
  contact_delay: number;
}

interface DuplicateWarning {
  show: boolean;
  duplicates: string[];
  newNumbers: string[];
}

interface MessageFlowEditorProps {
  userId: string;
  sessionId: string;
  isConnected: boolean;
}

export function MessageFlowEditor({ userId, sessionId, isConnected }: MessageFlowEditorProps) {
  const supabase = createClient();

  // Lista de numeros
  const [numbersInput, setNumbersInput] = useState("");
  const [parsedNumbers, setParsedNumbers] = useState<string[]>([]);

  // Fluxo de mensagens
  const [messageSteps, setMessageSteps] = useState<MessageStep[]>([
    {
      id: crypto.randomUUID(),
      variations: [{ id: crypto.randomUUID(), content: "" }],
      delay: 0,
    },
  ]);

  // Delay entre contatos
  const [contactDelay, setContactDelay] = useState(5);

  // Estado do disparo
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [contactStatuses, setContactStatuses] = useState<ContactStatus[]>([]);
  const [currentContactIndex, setCurrentContactIndex] = useState(0);

  // Salvar/Carregar fluxos
  const [savedFlows, setSavedFlows] = useState<SavedFlow[]>([]);
  const [flowName, setFlowName] = useState("");
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [showLoadDialog, setShowLoadDialog] = useState(false);

  // Warning de duplicados
  const [duplicateWarning, setDuplicateWarning] = useState<DuplicateWarning>({
    show: false,
    duplicates: [],
    newNumbers: [],
  });

  // Disparo atual
  const [currentDispatchId, setCurrentDispatchId] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  // Carregar fluxos salvos
  useEffect(() => {
    async function loadFlows() {
      const { data } = await supabase
        .from("message_flows")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (data) {
        setSavedFlows(data.map((f) => ({
          id: f.id,
          name: f.name,
          steps: f.steps as MessageStep[],
          contact_delay: f.contact_delay,
        })));
      }
    }
    loadFlows();
  }, [supabase, userId]);

  // Verificar numeros duplicados (ja enviados)
  const checkDuplicates = useCallback(async (numbers: string[]) => {
    const { data: sentMessages } = await supabase
      .from("sent_messages")
      .select("contact_number")
      .eq("user_id", userId);

    if (sentMessages) {
      const sentNumbers = new Set(sentMessages.map((m) => m.contact_number));
      const duplicates = numbers.filter((n) => sentNumbers.has(n));
      const newNumbers = numbers.filter((n) => !sentNumbers.has(n));

      if (duplicates.length > 0) {
        setDuplicateWarning({
          show: true,
          duplicates,
          newNumbers,
        });
        return true;
      }
    }
    return false;
  }, [supabase, userId]);

  // Parse dos numeros
  const handleParseNumbers = useCallback(async () => {
    const lines = numbersInput
      .split(/[\n,;]+/)
      .map((n) => n.trim().replace(/\D/g, ""))
      .filter((n) => n.length >= 10 && n.length <= 13);

    const unique = [...new Set(lines)];
    
    // Verifica duplicados
    const hasDuplicates = await checkDuplicates(unique);
    
    if (!hasDuplicates) {
      setParsedNumbers(unique);
      setContactStatuses(
        unique.map((number) => ({
          number,
          status: "pending",
          messagesSent: 0,
        }))
      );
    }
  }, [numbersInput, checkDuplicates]);

  // Processar com ou sem duplicados
  const processNumbers = (includeAll: boolean) => {
    const numbers = includeAll
      ? [...duplicateWarning.duplicates, ...duplicateWarning.newNumbers]
      : duplicateWarning.newNumbers;

    setParsedNumbers(numbers);
    setContactStatuses(
      numbers.map((number) => ({
        number,
        status: "pending",
        messagesSent: 0,
      }))
    );
    setDuplicateWarning({ show: false, duplicates: [], newNumbers: [] });
  };

  // Adicionar nova etapa de mensagem
  const addMessageStep = () => {
    setMessageSteps([
      ...messageSteps,
      {
        id: crypto.randomUUID(),
        variations: [{ id: crypto.randomUUID(), content: "" }],
        delay: 2,
      },
    ]);
  };

  // Remover etapa
  const removeMessageStep = (stepId: string) => {
    if (messageSteps.length > 1) {
      setMessageSteps(messageSteps.filter((s) => s.id !== stepId));
    }
  };

  // Adicionar variacao
  const addVariation = (stepId: string) => {
    setMessageSteps(
      messageSteps.map((step) =>
        step.id === stepId
          ? {
              ...step,
              variations: [...step.variations, { id: crypto.randomUUID(), content: "" }],
            }
          : step
      )
    );
  };

  // Remover variacao
  const removeVariation = (stepId: string, variationId: string) => {
    setMessageSteps(
      messageSteps.map((step) =>
        step.id === stepId && step.variations.length > 1
          ? {
              ...step,
              variations: step.variations.filter((v) => v.id !== variationId),
            }
          : step
      )
    );
  };

  // Atualizar conteudo
  const updateVariation = (stepId: string, variationId: string, content: string) => {
    setMessageSteps(
      messageSteps.map((step) =>
        step.id === stepId
          ? {
              ...step,
              variations: step.variations.map((v) =>
                v.id === variationId ? { ...v, content } : v
              ),
            }
          : step
      )
    );
  };

  // Atualizar delay
  const updateStepDelay = (stepId: string, delay: number) => {
    setMessageSteps(
      messageSteps.map((step) => (step.id === stepId ? { ...step, delay } : step))
    );
  };

  // Selecionar mensagem aleatoria
  const getRandomVariation = (step: MessageStep): string => {
    const validVariations = step.variations.filter((v) => v.content.trim());
    if (validVariations.length === 0) return "";
    return validVariations[Math.floor(Math.random() * validVariations.length)].content;
  };

  // Funcao de delay
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  // Salvar fluxo
  const saveFlow = async () => {
    if (!flowName.trim()) return;

    const { data, error } = await supabase
      .from("message_flows")
      .insert({
        user_id: userId,
        name: flowName.trim(),
        steps: messageSteps,
        contact_delay: contactDelay,
      })
      .select()
      .single();

    if (!error && data) {
      setSavedFlows([
        {
          id: data.id,
          name: data.name,
          steps: data.steps as MessageStep[],
          contact_delay: data.contact_delay,
        },
        ...savedFlows,
      ]);
      setFlowName("");
      setShowSaveDialog(false);
    }
  };

  // Carregar fluxo
  const loadFlow = (flow: SavedFlow) => {
    setMessageSteps(flow.steps);
    setContactDelay(flow.contact_delay);
    setShowLoadDialog(false);
  };

  // Iniciar disparo
  const startDispatch = async () => {
    if (parsedNumbers.length === 0) {
      handleParseNumbers();
      return;
    }

    const hasValidMessages = messageSteps.some((step) =>
      step.variations.some((v) => v.content.trim())
    );
    if (!hasValidMessages) return;

    setIsRunning(true);
    setIsPaused(false);
    abortControllerRef.current = new AbortController();

    // Criar registro do disparo
    const { data: dispatch } = await supabase
      .from("dispatches")
      .insert({
        user_id: userId,
        session_id: sessionId,
        flow_id: null,
        total_contacts: parsedNumbers.length,
        status: "running",
      })
      .select()
      .single();

    if (dispatch) {
      setCurrentDispatchId(dispatch.id);
    }

    // Criar lista de contatos
    if (dispatch) {
      await supabase.from("contact_lists").insert({
        user_id: userId,
        dispatch_id: dispatch.id,
        name: `Disparo ${new Date().toLocaleDateString()}`,
        contacts: parsedNumbers,
      });
    }

    const numbersToProcess = parsedNumbers.slice(currentContactIndex);

    for (let i = 0; i < numbersToProcess.length; i++) {
      if (abortControllerRef.current?.signal.aborted) break;

      const contactIndex = currentContactIndex + i;
      const number = numbersToProcess[i];

      setContactStatuses((prev) =>
        prev.map((c, idx) => (idx === contactIndex ? { ...c, status: "sending" } : c))
      );
      setCurrentContactIndex(contactIndex);

      try {
        let messagesSent = 0;
        const sentMessagesContent: string[] = [];

        for (let stepIndex = 0; stepIndex < messageSteps.length; stepIndex++) {
          if (abortControllerRef.current?.signal.aborted) break;

          const step = messageSteps[stepIndex];
          const message = getRandomVariation(step);

          if (!message) continue;

          if (stepIndex > 0 && step.delay > 0) {
            await sleep(step.delay * 1000);
          }

          if (abortControllerRef.current?.signal.aborted) break;

          const response = await fetch("/api/whatsapp/send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ 
              sessionId,
              to: number, 
              message 
            }),
          });

          if (!response.ok) throw new Error("Falha ao enviar");

          messagesSent++;
          sentMessagesContent.push(message);

          setContactStatuses((prev) =>
            prev.map((c, idx) => (idx === contactIndex ? { ...c, messagesSent } : c))
          );
        }

        // Salvar mensagem enviada no banco
        await supabase.from("sent_messages").insert({
          user_id: userId,
          session_id: sessionId,
          dispatch_id: dispatch?.id,
          contact_number: number,
          messages_content: sentMessagesContent,
          status: "sent",
        });

        setContactStatuses((prev) =>
          prev.map((c, idx) =>
            idx === contactIndex ? { ...c, status: "success", messagesSent } : c
          )
        );
      } catch (error) {
        // Salvar erro no banco
        await supabase.from("sent_messages").insert({
          user_id: userId,
          session_id: sessionId,
          dispatch_id: dispatch?.id,
          contact_number: number,
          messages_content: [],
          status: "error",
        });

        setContactStatuses((prev) =>
          prev.map((c, idx) =>
            idx === contactIndex
              ? {
                  ...c,
                  status: "error",
                  error: error instanceof Error ? error.message : "Erro",
                }
              : c
          )
        );
      }

      if (i < numbersToProcess.length - 1 && !abortControllerRef.current?.signal.aborted) {
        await sleep(contactDelay * 1000);
      }
    }

    // Atualizar status do disparo
    if (dispatch) {
      const finalStats = contactStatuses.reduce(
        (acc, c) => {
          if (c.status === "success") acc.success++;
          if (c.status === "error") acc.error++;
          return acc;
        },
        { success: 0, error: 0 }
      );

      await supabase
        .from("dispatches")
        .update({
          status: "completed",
          sent_count: finalStats.success,
          error_count: finalStats.error,
          completed_at: new Date().toISOString(),
        })
        .eq("id", dispatch.id);
    }

    setIsRunning(false);
    setCurrentContactIndex(0);
    setCurrentDispatchId(null);
  };

  // Parar disparo
  const stopDispatch = async () => {
    abortControllerRef.current?.abort();
    setIsRunning(false);
    setIsPaused(true);

    if (currentDispatchId) {
      await supabase
        .from("dispatches")
        .update({ status: "paused" })
        .eq("id", currentDispatchId);
    }
  };

  // Reiniciar
  const resetDispatch = () => {
    setContactStatuses(
      parsedNumbers.map((number) => ({
        number,
        status: "pending",
        messagesSent: 0,
      }))
    );
    setCurrentContactIndex(0);
    setIsPaused(false);
    setCurrentDispatchId(null);
  };

  // Estatisticas
  const stats = {
    total: contactStatuses.length,
    success: contactStatuses.filter((c) => c.status === "success").length,
    error: contactStatuses.filter((c) => c.status === "error").length,
    pending: contactStatuses.filter((c) => c.status === "pending").length,
    sending: contactStatuses.filter((c) => c.status === "sending").length,
  };

  const progressPercent =
    stats.total > 0 ? Math.round(((stats.success + stats.error) / stats.total) * 100) : 0;

  return (
    <>
      {/* Dialog de duplicados */}
      <Dialog open={duplicateWarning.show} onOpenChange={(open) => !open && setDuplicateWarning({ show: false, duplicates: [], newNumbers: [] })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Contatos Duplicados Encontrados
            </DialogTitle>
            <DialogDescription>
              {duplicateWarning.duplicates.length} numero(s) ja receberam mensagens anteriormente.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
              <p className="text-sm font-medium text-amber-600 mb-2">
                Numeros duplicados:
              </p>
              <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                {duplicateWarning.duplicates.map((num) => (
                  <Badge key={num} variant="outline" className="text-xs font-mono">
                    +{num}
                  </Badge>
                ))}
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              <strong>{duplicateWarning.newNumbers.length}</strong> numero(s) novo(s) serao processados.
            </p>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => processNumbers(false)}>
              Apenas Novos ({duplicateWarning.newNumbers.length})
            </Button>
            <Button onClick={() => processNumbers(true)}>
              Incluir Todos ({duplicateWarning.duplicates.length + duplicateWarning.newNumbers.length})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de salvar fluxo */}
      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Salvar Fluxo de Mensagens</DialogTitle>
            <DialogDescription>
              Salve este fluxo para reutilizar em futuros disparos.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="flowName">Nome do Fluxo</Label>
              <Input
                id="flowName"
                placeholder="Ex: Promocao Black Friday"
                value={flowName}
                onChange={(e) => setFlowName(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSaveDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={saveFlow} disabled={!flowName.trim()}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de carregar fluxo */}
      <Dialog open={showLoadDialog} onOpenChange={setShowLoadDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Carregar Fluxo de Mensagens</DialogTitle>
            <DialogDescription>
              Selecione um fluxo salvo para carregar.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {savedFlows.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                Nenhum fluxo salvo ainda.
              </p>
            ) : (
              savedFlows.map((flow) => (
                <button
                  key={flow.id}
                  onClick={() => loadFlow(flow)}
                  className="w-full p-3 rounded-lg border border-border hover:bg-muted/50 text-left transition-colors"
                >
                  <p className="font-medium">{flow.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {flow.steps.length} mensagem(ns) - Delay: {flow.contact_delay}s
                  </p>
                </button>
              ))
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowLoadDialog(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Aviso se nao estiver conectado */}
      {!isConnected && (
        <div className="mb-6 flex items-center gap-2 p-4 bg-amber-500/10 text-amber-600 rounded-lg">
          <AlertCircle className="h-5 w-5 flex-shrink-0" />
          <p className="text-sm">
            Seu WhatsApp nao esta conectado. Conecte-o antes de iniciar o disparo.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Coluna Esquerda: Configuracao */}
        <div className="space-y-6">
          {/* Lista de Numeros */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Users className="h-5 w-5" />
                Lista de Numeros
              </CardTitle>
              <CardDescription>
                Cole os numeros separados por virgula, ponto e virgula ou nova linha
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                placeholder="5519996854339&#10;5511999887766&#10;5521998765432"
                value={numbersInput}
                onChange={(e) => setNumbersInput(e.target.value)}
                disabled={isRunning}
                rows={5}
                className="font-mono text-sm"
              />

              <div className="flex items-center justify-between">
                <Button
                  onClick={handleParseNumbers}
                  variant="secondary"
                  size="sm"
                  disabled={isRunning || !numbersInput.trim()}
                >
                  Processar Numeros
                </Button>

                {parsedNumbers.length > 0 && (
                  <Badge variant="secondary" className="text-sm">
                    {parsedNumbers.length} numero(s)
                  </Badge>
                )}
              </div>

              {parsedNumbers.length > 0 && (
                <div className="max-h-32 overflow-y-auto rounded-lg border border-border bg-muted/30 p-2">
                  <div className="flex flex-wrap gap-1">
                    {parsedNumbers.map((num, idx) => (
                      <Badge key={idx} variant="outline" className="text-xs font-mono">
                        +{num}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Delay entre Contatos */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Clock className="h-5 w-5" />
                Delay entre Contatos
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-4">
                <Input
                  type="number"
                  min={1}
                  max={120}
                  value={contactDelay}
                  onChange={(e) => setContactDelay(Number(e.target.value) || 5)}
                  disabled={isRunning}
                  className="w-24"
                />
                <span className="text-sm text-muted-foreground">segundos</span>
              </div>
            </CardContent>
          </Card>

          {/* Fluxo de Mensagens */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <MessageSquare className="h-5 w-5" />
                  Fluxo de Mensagens
                </CardTitle>
                <div className="flex gap-2">
                  <Button
                    onClick={() => setShowLoadDialog(true)}
                    variant="outline"
                    size="sm"
                    disabled={isRunning}
                  >
                    <FolderOpen className="mr-1.5 h-4 w-4" />
                    Carregar
                  </Button>
                  <Button
                    onClick={() => setShowSaveDialog(true)}
                    variant="outline"
                    size="sm"
                    disabled={isRunning}
                  >
                    <Save className="mr-1.5 h-4 w-4" />
                    Salvar
                  </Button>
                </div>
              </div>
              <CardDescription>
                Configure mensagens em sequencia com variacoes aleatorias
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {messageSteps.map((step, stepIndex) => (
                <div
                  key={step.id}
                  className="rounded-lg border border-border bg-muted/20 p-4"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge className="bg-emerald-600 text-white">
                        Mensagem {stepIndex + 1}
                      </Badge>
                      {step.variations.length > 1 && (
                        <Badge variant="outline" className="gap-1">
                          <Shuffle className="h-3 w-3" />
                          {step.variations.length} variacoes
                        </Badge>
                      )}
                    </div>

                    {messageSteps.length > 1 && (
                      <Button
                        onClick={() => removeMessageStep(step.id)}
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        disabled={isRunning}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  {stepIndex > 0 && (
                    <div className="mb-4 flex items-center gap-2">
                      <Label className="text-xs text-muted-foreground">Aguardar</Label>
                      <Input
                        type="number"
                        min={0}
                        max={60}
                        value={step.delay}
                        onChange={(e) => updateStepDelay(step.id, Number(e.target.value) || 0)}
                        disabled={isRunning}
                        className="w-16 h-8 text-sm"
                      />
                      <span className="text-xs text-muted-foreground">segundos</span>
                    </div>
                  )}

                  <div className="space-y-3">
                    {step.variations.map((variation, varIndex) => (
                      <div key={variation.id} className="flex gap-2">
                        <div className="flex-1">
                          <Label className="text-xs text-muted-foreground mb-1 block">
                            Variacao {varIndex + 1}
                          </Label>
                          <Textarea
                            placeholder={`Digite a variacao ${varIndex + 1}...`}
                            value={variation.content}
                            onChange={(e) => updateVariation(step.id, variation.id, e.target.value)}
                            disabled={isRunning}
                            rows={2}
                            className="text-sm"
                          />
                        </div>
                        {step.variations.length > 1 && (
                          <Button
                            onClick={() => removeVariation(step.id, variation.id)}
                            variant="ghost"
                            size="icon"
                            className="mt-6 h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                            disabled={isRunning}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>

                  <Button
                    onClick={() => addVariation(step.id)}
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    disabled={isRunning}
                  >
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                    Adicionar Variacao
                  </Button>
                </div>
              ))}

              <Button
                onClick={addMessageStep}
                variant="secondary"
                className="w-full"
                disabled={isRunning}
              >
                <Plus className="mr-2 h-4 w-4" />
                Adicionar Mensagem ao Fluxo
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Coluna Direita: Controle e Status */}
        <div className="space-y-6">
          {/* Controle do Disparo */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Send className="h-5 w-5" />
                Controle do Disparo
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-3">
                {!isRunning ? (
                  <Button
                    onClick={startDispatch}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                    size="lg"
                    disabled={
                      !isConnected ||
                      parsedNumbers.length === 0 ||
                      !messageSteps.some((s) => s.variations.some((v) => v.content.trim()))
                    }
                  >
                    <Play className="mr-2 h-5 w-5" />
                    {isPaused ? "Continuar" : "Iniciar"} Disparo
                  </Button>
                ) : (
                  <Button
                    onClick={stopDispatch}
                    variant="destructive"
                    className="flex-1"
                    size="lg"
                  >
                    <Square className="mr-2 h-5 w-5" />
                    Parar Disparo
                  </Button>
                )}

                {(isPaused || stats.success + stats.error > 0) && !isRunning && (
                  <Button onClick={resetDispatch} variant="outline" size="lg">
                    Reiniciar
                  </Button>
                )}
              </div>

              {stats.total > 0 && (
                <>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Progresso</span>
                      <span className="font-medium">
                        {stats.success + stats.error} / {stats.total}
                      </span>
                    </div>
                    <Progress value={progressPercent} className="h-2" />
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    <div className="rounded-lg bg-muted/50 p-3 text-center">
                      <div className="text-xl font-bold">{stats.total}</div>
                      <div className="text-xs text-muted-foreground">Total</div>
                    </div>
                    <div className="rounded-lg bg-emerald-500/10 p-3 text-center">
                      <div className="text-xl font-bold text-emerald-600">{stats.success}</div>
                      <div className="text-xs text-emerald-600">Enviados</div>
                    </div>
                    <div className="rounded-lg bg-destructive/10 p-3 text-center">
                      <div className="text-xl font-bold text-destructive">{stats.error}</div>
                      <div className="text-xs text-destructive">Erros</div>
                    </div>
                    <div className="rounded-lg bg-amber-500/10 p-3 text-center">
                      <div className="text-xl font-bold text-amber-600">{stats.pending}</div>
                      <div className="text-xs text-amber-600">Pendentes</div>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Status dos Contatos */}
          {contactStatuses.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Users className="h-5 w-5" />
                  Status dos Contatos
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="max-h-96 overflow-y-auto space-y-2">
                  {contactStatuses.map((contact, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-lg border border-border p-3"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm">+{contact.number}</span>
                        {contact.messagesSent > 0 && (
                          <Badge variant="outline" className="text-xs">
                            {contact.messagesSent} msg
                          </Badge>
                        )}
                      </div>
                      <div>
                        {contact.status === "pending" && (
                          <Badge variant="secondary">Pendente</Badge>
                        )}
                        {contact.status === "sending" && (
                          <Badge className="bg-blue-500/10 text-blue-600">Enviando...</Badge>
                        )}
                        {contact.status === "success" && (
                          <Badge className="bg-emerald-500/10 text-emerald-600">
                            <Check className="mr-1 h-3 w-3" />
                            Enviado
                          </Badge>
                        )}
                        {contact.status === "error" && (
                          <Badge variant="destructive">
                            <X className="mr-1 h-3 w-3" />
                            Erro
                          </Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
