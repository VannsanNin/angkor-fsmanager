import { CheckCircle2, XCircle } from "lucide-react";

interface Props {
  kind: "success" | "error";
  message: string;
  onDismiss: () => void;
}

export default function Toast({ kind, message, onDismiss }: Props) {
  return (
    <div
      className="card"
      style={{
        position: "fixed",
        bottom: 20,
        left: "50%",
        transform: "translateX(-50%)",
        padding: "10px 14px",
        display: "flex",
        alignItems: "center",
        gap: 8,
        fontSize: 12.5,
        zIndex: 60,
        maxWidth: 480,
        boxShadow: "0 8px 24px #00000055",
        borderColor: kind === "error" ? "#f2685f44" : "#4fd48c44",
      }}
    >
      {kind === "error" ? <XCircle size={15} color="var(--danger)" /> : <CheckCircle2 size={15} color="var(--ok)" />}
      <span style={{ wordBreak: "break-word" }}>{message}</span>
      <button className="btn btn-icon" onClick={onDismiss} style={{ marginLeft: 4 }}>
        ×
      </button>
    </div>
  );
}
