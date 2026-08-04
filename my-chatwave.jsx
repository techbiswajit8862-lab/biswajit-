import { useState, useEffect, useRef, useCallback } from "react";
import { Send, MessageCircle, Trash2, RefreshCw } from "lucide-react";

const POLL_MS = 3000;
const STORAGE_KEY = "my-chatwave-messages";

function timeNow() {
  const d = new Date();
  let h = d.getHours(), m = d.getMinutes();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${m.toString().padStart(2, "0")} ${ampm}`;
}

function dateLabel(ts) {
  const d = new Date(ts);
  const today = new Date();
  const isToday = d.toDateString() === today.toDateString();
  if (isToday) return "Today";
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default function MyChatWave() {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");
  const scrollRef = useRef(null);
  const pollRef = useRef(null);
  const knownCountRef = useRef(0);

  const fetchMessages = useCallback(async (isBackground) => {
    if (isBackground) setSyncing(true);
    try {
      const res = await window.storage.get(STORAGE_KEY, false);
      const list = res && res.value ? JSON.parse(res.value) : [];
      if (list.length !== knownCountRef.current) {
        setMessages(list);
        knownCountRef.current = list.length;
      }
    } catch (e) {
      setMessages([]);
      knownCountRef.current = 0;
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    fetchMessages(false);
    pollRef.current = setInterval(() => fetchMessages(true), POLL_MS);
    return () => clearInterval(pollRef.current);
  }, [fetchMessages]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  async function sendMessage() {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    setError("");
    const msg = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text,
      time: timeNow(),
      ts: Date.now(),
    };
    try {
      const res = await window.storage.get(STORAGE_KEY, false).catch(() => null);
      const existing = res && res.value ? JSON.parse(res.value) : [];
      const updated = [...existing, msg];
      const result = await window.storage.set(STORAGE_KEY, JSON.stringify(updated), false);
      if (!result) throw new Error("save failed");
      setMessages(updated);
      knownCountRef.current = updated.length;
    } catch (e) {
      setError("Message save nahi hua, dobara try karein");
    }
  }

  async function clearAll() {
    if (!window.confirm("Sab messages delete karein? Ye dono devices se hat jayenge.")) return;
    try {
      await window.storage.set(STORAGE_KEY, JSON.stringify([]), false);
      setMessages([]);
      knownCountRef.current = 0;
    } catch (e) {
      setError("Clear nahi ho paya, dobara try karein");
    }
  }

  const bg = "#0b141a";
  const panelMid = "#202c33";
  const accent = "#00a884";
  const accentSoft = "#25d366";
  const textDim = "#8696a0";
  const bubbleOut = "#005c4b";

  // group messages by day for dividers
  const grouped = [];
  let lastLabel = null;
  messages.forEach((m) => {
    const label = dateLabel(m.ts || Date.now());
    if (label !== lastLabel) {
      grouped.push({ divider: true, label, id: `div-${label}-${m.id}` });
      lastLabel = label;
    }
    grouped.push(m);
  });

  return (
    <div
      style={{
        height: "100%",
        minHeight: "600px",
        background: bg,
        display: "flex",
        flexDirection: "column",
        fontFamily: "'Segoe UI', Helvetica, Arial, sans-serif",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          padding: "12px 16px",
          background: panelMid,
          borderBottom: "1px solid #222d34",
        }}
      >
        <div
          style={{
            width: "38px",
            height: "38px",
            borderRadius: "50%",
            background: accent,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <MessageCircle size={18} color="#04211a" />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ color: "#e9edef", fontSize: "15px", fontWeight: 600 }}>
            My Notes
          </div>
          <div style={{ color: textDim, fontSize: "12px", display: "flex", alignItems: "center", gap: "5px" }}>
            {syncing ? (
              <>
                <RefreshCw size={11} className="spin" /> syncing...
              </>
            ) : (
              "synced across your devices"
            )}
          </div>
        </div>
        <button
          onClick={clearAll}
          title="Clear all messages"
          style={{
            background: "#2a3942",
            border: "none",
            borderRadius: "8px",
            padding: "8px 10px",
            color: "#f28b82",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
          }}
        >
          <Trash2 size={16} />
        </button>
      </div>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .spin { animation: spin 1s linear infinite; }
      `}</style>

      {/* Messages */}
      <div
        ref={scrollRef}
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "20px 6%",
          display: "flex",
          flexDirection: "column",
          gap: "6px",
        }}
      >
        {loading && (
          <div style={{ color: textDim, textAlign: "center", marginTop: "40px", fontSize: "13.5px" }}>
            Loading...
          </div>
        )}
        {!loading && messages.length === 0 && (
          <div style={{ color: textDim, textAlign: "center", marginTop: "40px", fontSize: "13.5px" }}>
            Koi message nahi hai abhi. Kuch likh ke bhejo — ye dono devices pe save hoga.
          </div>
        )}
        {grouped.map((m) => {
          if (m.divider) {
            return (
              <div
                key={m.id}
                style={{
                  alignSelf: "center",
                  background: panelMid,
                  color: textDim,
                  fontSize: "12px",
                  padding: "5px 12px",
                  borderRadius: "8px",
                  margin: "10px 0",
                }}
              >
                {m.label}
              </div>
            );
          }
          return (
            <div key={m.id} style={{ display: "flex", justifyContent: "flex-end" }}>
              <div
                style={{
                  maxWidth: "70%",
                  background: bubbleOut,
                  color: "#e9edef",
                  padding: "7px 10px 8px 10px",
                  borderRadius: "10px",
                  fontSize: "14px",
                  lineHeight: 1.35,
                  boxShadow: "0 1px 0.5px rgba(0,0,0,0.3)",
                }}
              >
                <div style={{ wordBreak: "break-word" }}>{m.text}</div>
                <div
                  style={{
                    textAlign: "right",
                    fontSize: "10.5px",
                    color: "rgba(255,255,255,0.55)",
                    marginTop: "3px",
                  }}
                >
                  {m.time}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {error && (
        <div style={{ color: "#f28b82", fontSize: "12px", padding: "0 16px 6px" }}>{error}</div>
      )}

      {/* Input bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "10px",
          padding: "12px 16px",
          background: panelMid,
        }}
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") sendMessage();
          }}
          placeholder="Type a message"
          style={{
            flex: 1,
            padding: "11px 16px",
            borderRadius: "22px",
            border: "none",
            outline: "none",
            background: "#2a3942",
            color: "#e9edef",
            fontSize: "14.5px",
          }}
        />
        <button
          onClick={sendMessage}
          style={{
            width: "42px",
            height: "42px",
            borderRadius: "50%",
            border: "none",
            background: accent,
            color: "#04211a",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}
