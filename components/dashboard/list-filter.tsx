"use client";

import { useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import {
  Filter,
  Download,
  Copy,
  Check,
  AlertTriangle,
  Users,
  UserMinus,
  UserCheck,
} from "lucide-react";

interface ListFilterProps {
  userId: string;
}

interface FilterResult {
  originalCount: number;
  duplicatesCount: number;
  newCount: number;
  duplicateNumbers: string[];
  newNumbers: string[];
}

export function ListFilter({ userId }: ListFilterProps) {
  const [numbersInput, setNumbersInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<FilterResult | null>(null);
  const [copied, setCopied] = useState(false);
  const supabase = createClient();

  const filterList = useCallback(async () => {
    if (!numbersInput.trim()) return;

    setLoading(true);
    setResult(null);

    try {
      // Parse dos numeros
      const numbers = numbersInput
        .split(/[\n,;]+/)
        .map((n) => n.trim().replace(/\D/g, ""))
        .filter((n) => n.length >= 10 && n.length <= 13);

      const uniqueNumbers = [...new Set(numbers)];

      // Buscar numeros ja enviados
      const { data: sentMessages } = await supabase
        .from("sent_messages")
        .select("contact_number")
        .eq("user_id", userId);

      const sentNumbersSet = new Set(
        (sentMessages || []).map((m) => m.contact_number)
      );

      const duplicateNumbers = uniqueNumbers.filter((n) => sentNumbersSet.has(n));
      const newNumbers = uniqueNumbers.filter((n) => !sentNumbersSet.has(n));

      setResult({
        originalCount: uniqueNumbers.length,
        duplicatesCount: duplicateNumbers.length,
        newCount: newNumbers.length,
        duplicateNumbers,
        newNumbers,
      });
    } catch (error) {
      console.error("Erro ao filtrar lista:", error);
    } finally {
      setLoading(false);
    }
  }, [numbersInput, supabase, userId]);

  const copyToClipboard = async (numbers: string[]) => {
    const text = numbers.join("\n");
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadList = (numbers: string[], filename: string) => {
    const text = numbers.join("\n");
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filtro de Lista
          </CardTitle>
          <CardDescription>
            Cole sua lista de numeros e compare com os contatos que voce ja enviou
            mensagem. O sistema vai separar os numeros novos dos repetidos.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            placeholder="Cole aqui a lista de numeros...&#10;5519996854339&#10;5511999887766&#10;5521998765432"
            value={numbersInput}
            onChange={(e) => setNumbersInput(e.target.value)}
            rows={8}
            className="font-mono text-sm"
          />

          <Button
            onClick={filterList}
            disabled={loading || !numbersInput.trim()}
            className="w-full"
          >
            {loading ? (
              <>
                <Spinner className="mr-2 h-4 w-4" />
                Filtrando...
              </>
            ) : (
              <>
                <Filter className="mr-2 h-4 w-4" />
                Filtrar Lista
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {result && (
        <>
          {/* Estatisticas */}
          <div className="grid grid-cols-3 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-full bg-muted">
                    <Users className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div>
                    <div className="text-2xl font-bold">{result.originalCount}</div>
                    <p className="text-xs text-muted-foreground">Total na Lista</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-full bg-amber-500/10">
                    <UserMinus className="h-5 w-5 text-amber-600" />
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-amber-600">
                      {result.duplicatesCount}
                    </div>
                    <p className="text-xs text-muted-foreground">Ja Contatados</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-full bg-emerald-500/10">
                    <UserCheck className="h-5 w-5 text-emerald-600" />
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-emerald-600">
                      {result.newCount}
                    </div>
                    <p className="text-xs text-muted-foreground">Numeros Novos</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Lista de numeros novos */}
          {result.newCount > 0 && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg text-emerald-600 flex items-center gap-2">
                      <UserCheck className="h-5 w-5" />
                      Numeros Novos ({result.newCount})
                    </CardTitle>
                    <CardDescription>
                      Estes numeros nunca receberam mensagem
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyToClipboard(result.newNumbers)}
                    >
                      {copied ? (
                        <>
                          <Check className="mr-2 h-4 w-4" />
                          Copiado!
                        </>
                      ) : (
                        <>
                          <Copy className="mr-2 h-4 w-4" />
                          Copiar
                        </>
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        downloadList(result.newNumbers, "numeros_novos.txt")
                      }
                    >
                      <Download className="mr-2 h-4 w-4" />
                      Baixar
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="max-h-48 overflow-y-auto rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
                  <div className="flex flex-wrap gap-1">
                    {result.newNumbers.map((num, idx) => (
                      <Badge
                        key={idx}
                        variant="outline"
                        className="text-xs font-mono border-emerald-500/30 text-emerald-600"
                      >
                        +{num}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Lista de numeros duplicados */}
          {result.duplicatesCount > 0 && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg text-amber-600 flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5" />
                      Ja Contatados ({result.duplicatesCount})
                    </CardTitle>
                    <CardDescription>
                      Estes numeros ja receberam mensagem anteriormente
                    </CardDescription>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      downloadList(result.duplicateNumbers, "numeros_duplicados.txt")
                    }
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Baixar
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="max-h-48 overflow-y-auto rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
                  <div className="flex flex-wrap gap-1">
                    {result.duplicateNumbers.map((num, idx) => (
                      <Badge
                        key={idx}
                        variant="outline"
                        className="text-xs font-mono border-amber-500/30 text-amber-600"
                      >
                        +{num}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
