import { NextResponse } from "next/server";
import { whatsappClient } from "@/lib/whatsapp";

export async function POST() {
  try {
    const result = await whatsappClient.disconnect();
    return NextResponse.json(result);
  } catch (error) {
    console.error("[API] Error disconnecting:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to disconnect" },
      { status: 500 }
    );
  }
}
