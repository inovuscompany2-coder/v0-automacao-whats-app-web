"use client";

import { useEffect, useState } from "react";
import { Spinner } from "@/components/ui/spinner";

interface QRCodeDisplayProps {
  qrCode: string | null;
  isLoading: boolean;
}

export function QRCodeDisplay({ qrCode, isLoading }: QRCodeDisplayProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="flex h-64 w-64 items-center justify-center rounded-lg border border-border bg-card">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex h-64 w-64 flex-col items-center justify-center gap-3 rounded-lg border border-border bg-card">
        <Spinner className="h-8 w-8" />
        <p className="text-sm text-muted-foreground">Gerando QR Code...</p>
      </div>
    );
  }

  if (!qrCode) {
    return (
      <div className="flex h-64 w-64 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-card">
        <p className="text-center text-sm text-muted-foreground">
          Aguardando QR Code...
        </p>
        <p className="text-center text-xs text-muted-foreground">
          Clique em &quot;Conectar&quot; para iniciar
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="overflow-hidden rounded-lg border border-border bg-white p-2">
        <img
          src={qrCode}
          alt="QR Code para conectar WhatsApp"
          className="h-60 w-60"
        />
      </div>
      <p className="text-center text-sm text-muted-foreground">
        Escaneie o QR Code com seu WhatsApp
      </p>
    </div>
  );
}
