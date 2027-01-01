/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type React from "react";
import { useState, useRef, useEffect } from "react";
import { Send, RefreshCw, Bot, User, BookOpen, Gavel } from "lucide-react";
import Button from "@/shared/ui/Button";
import MessageContent from "./AdvisorMessage";
import { supabase } from "../../shared/api/lib/supabase";

interface Message {
  role: "user" | "model";
  content: string;
}

const SUGGESTED_PROMPTS = [
  "Quiero revisar un caso antes de resolver: ¿qué debo verificar?",
  "¿Qué debe contener una resolución fundada en convivencia escolar?",
  "¿Qué actuaciones y respaldos permiten acreditar el debido proceso según la ley y el Reglamento Interno aplicables?",
  "Describo un caso y dime qué garantías faltan por respaldar",
];

export default function AiAdvisor() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "model",
      content:
        "Hola. Soy su **Revisor de Debido Proceso**: audito que el expediente esté completo y fundado antes de resolver. No decido culpabilidad ni aplico sanciones; la decisión final siempre es suya. Cuénteme el caso o consulte la normativa...",
    },
  ]);
  const [inputMessage, setInputMessage] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom only when new messages are added (not on initial mount)
  useEffect(() => {
    if (messages.length <= 1) {
      return; // skip initial greeting mount
    }
    scrollContainerRef.current?.scrollTo({
      top: scrollContainerRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || isLoading) {
      return;
    }

    const userMsg = textToSend.trim();
    setInputMessage("");

    // Add user message to state using functional update
    setMessages((prev) => [
      ...prev,
      { role: "user", content: userMsg } as Message,
    ]);
    setIsLoading(true);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setMessages((prev) => [
          ...prev,
          {
            role: "model",
            content:
              "**Sesión requerida:** Su sesión ha expirado o no está autenticado. Por favor, cierre sesión e inicie sesión nuevamente para actualizar sus credenciales.",
          },
        ]);
        return;
      }
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      };
      const historyForApi = messagesRef.current
        .slice(1)
        .concat([{ role: "user", content: userMsg }])
        .map((m) => ({ role: m.role, content: m.content }));
      const response = await fetch("/api/advisor-chat", {
        method: "POST",
        headers,
        body: JSON.stringify({
          message: userMsg,
          history: historyForApi,
        }),
      });

      const contentType = response.headers.get("content-type") || "";
      if (response.status === 401) {
        setMessages((prev) => [
          ...prev,
          {
            role: "model",
            content:
              "**Sesión inválida:** Su token de sesión no es válido. Por favor, cierre sesión e inicie sesión nuevamente.",
          },
        ]);
        return;
      }
      if (!response.ok || !contentType.includes("application/json")) {
        const body = await response.text().catch(() => "");
        const hint =
          body.includes("page") || contentType.includes("text/html")
            ? "No se pudo conectar con el servidor de IA (el backend no está respondiendo). Asegúrate de ejecutar `npm run dev`, que levanta el servidor Express con los endpoints /api."
            : `El servidor respondió con estado ${response.status}.`;
        setMessages((prev) => [
          ...prev,
          {
            role: "model",
            content: `**Error de conexión con el asistente:** ${hint}`,
          },
        ]);
        return;
      }

      const data = await response.json();
      if (data.success) {
        setMessages((prev) => [
          ...prev,
          { role: "model", content: data.reply },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { role: "model", content: `**Error de Consultoría:** ${data.error}` },
        ]);
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      setMessages((prev) => [
        ...prev,
        {
          role: "model",
          content: `**Error al comunicar con el asistente:** ${message}`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendMessage(inputMessage);
  };

  return (
    <section
      className="flex h-[clamp(520px,72vh,760px)] min-h-0 animate-slide-up flex-col overflow-hidden rounded-xl border border-neutral-200/80 bg-white shadow-sm transition-colors"
      aria-label="Asesor legal de convivencia"
    >
      {/* Advisor header */}
      <div className="flex items-center justify-between border-neutral-200/60 border-b bg-white px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-3 text-left">
          <div className="flex items-center justify-center rounded-lg border border-brand-500/20 bg-linear-to-br from-brand-600 to-brand-800 p-2 font-bold text-white shadow-sm">
            <Gavel className="h-4 w-4 text-brand-100" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-sans font-semibold text-neutral-900 text-xs">
              Revisor de Debido Proceso
            </h3>
            <p className="mt-0.25 font-medium text-11px text-neutral-600">
              Revisa el expediente • No sanciona
            </p>
          </div>
        </div>
        <div
          className={`rounded-full border px-2.5 py-1 font-semibold text-11px ${
            isLoading
              ? "border-grave-200 bg-grave-50 text-grave-700"
              : "border-leve-200 bg-leve-50 text-neutral-800"
          }`}
          aria-live="polite"
        >
          {isLoading ? "Analizando normativa" : "Listo para consultar"}
        </div>
      </div>

      {/* Discussion Pane */}
      <div
        ref={scrollContainerRef}
        role="log"
        aria-label="Historial de conversación"
        aria-live="polite"
        className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-neutral-50 p-4 sm:p-5"
      >
        {messages.map((m, _idx) => {
          const isModel = m.role === "model";
          const messageKey = `msg-${m.role}-${m.content.length}-${m.content.charCodeAt(0) || 0}`;
          return (
            <div
              key={messageKey}
              className={`flex ${isModel ? "justify-start" : "justify-end"} animate-fade-in text-left`}
            >
              <div
                className={`flex max-w-[88%] items-start gap-2.5 ${isModel ? "flex-row" : "flex-row-reverse"}`}
              >
                {/* Avatars */}
                <div
                  className={`shrink-0 rounded-lg p-1.5 ${isModel ? "bg-neutral-900 text-white" : "bg-brand-600 text-white"}`}
                >
                  {isModel ? (
                    <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <User className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </div>

                <div
                  className={`rounded-xl border p-3 ${
                    isModel
                      ? "rounded-tl-none border-neutral-200 bg-white text-neutral-800 shadow-xs"
                      : "rounded-tr-none border-brand-100 bg-brand-50/70 text-neutral-900 shadow-xs"
                  }`}
                >
                  <span className="mb-1 block font-semibold text-11px text-neutral-700 uppercase">
                    {isModel ? "Revisor" : "Usted"}
                  </span>
                  <MessageContent text={m.content} />
                </div>
              </div>
            </div>
          );
        })}

        {/* Loading bubble */}
        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            aria-label="El asesor está respondiendo"
            className="flex justify-start text-left"
          >
            <div className="flex max-w-[70%] items-center gap-2.5">
              <div className="shrink-0 rounded-lg bg-neutral-900 p-1.5 text-white">
                <Bot className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <div className="flex items-center gap-2 rounded-xl rounded-tl-none border border-neutral-200 bg-white p-3 text-neutral-700 text-xs">
                <RefreshCw
                  className="h-3 w-3 animate-spin text-brand-600"
                  aria-hidden="true"
                />
                <span className="font-medium text-11px text-neutral-700">
                  Analizando normativa vigente...
                </span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggested prompts */}
      {messages.length === 1 && !isLoading && (
        <div className="border-neutral-100 border-t bg-white px-4 py-3 text-left">
          <span className="mb-2.5 block flex items-center gap-1.5 font-semibold text-neutral-700 text-xs">
            <BookOpen className="h-3 w-3 text-neutral-600" aria-hidden="true" />
            Consultas sugeridas
          </span>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {SUGGESTED_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => handleSendMessage(p)}
                className="min-h-11 rounded-lg border border-neutral-200 bg-neutral-50 p-2 text-left font-medium text-11px text-neutral-700 leading-normal transition-colors hover:border-brand-200/60 hover:bg-brand-50/40 hover:shadow-xs sm:p-2.5"
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <div className="border-neutral-200 border-t bg-white p-3 sm:p-4">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <div className="flex flex-1 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3.5 transition-colors hover:border-neutral-300 has-focus:border-brand-400 has-focus:ring-2 has-focus:ring-brand-500/30">
            <input
              type="text"
              required
              spellCheck={true}
              disabled={isLoading}
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder="Escriba su consulta legal..."
              className="min-h-11 flex-1 bg-transparent py-2.5 font-medium text-neutral-800 text-xs placeholder-neutral-500 focus:outline-none"
              aria-label="Mensaje para el asesor legal"
            />
          </div>
          <Button
            type="submit"
            variant="custom"
            disabled={isLoading || !inputMessage.trim()}
            className="min-h-11 shrink-0 rounded-lg bg-neutral-900 px-4 py-2.5 text-xs text-white hover:scale-[1.02] hover:bg-neutral-800 active:scale-95 disabled:bg-neutral-300 disabled:opacity-50"
          >
            <span className="hidden sm:inline">Enviar</span>
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </form>
        <div className="mt-2 text-left font-mono text-xs text-neutral-600">
          Revisa el procedimiento, no decide ni sanciona. Consulte siempre el
          RIE de su sostenedor y la normativa vigente.
        </div>
      </div>
    </section>
  );
}
