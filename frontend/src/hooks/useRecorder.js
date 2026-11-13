import { useCallback, useEffect, useRef, useState } from "react";

const MIMES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/ogg"];

export function useRecorder(maxSeconds = 30) {
  const supported = typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && !!window.MediaRecorder;
  const [state, setState] = useState(supported ? "idle" : "unsupported");
  const [blob, setBlob] = useState(null);
  const [url, setUrl] = useState(null);
  const [seconds, setSeconds] = useState(0);
  const rec = useRef(null);
  const stream = useRef(null);
  const timer = useRef(null);

  const stop = useCallback(() => {
    if (rec.current && rec.current.state === "recording") rec.current.stop();
  }, []);

  const start = useCallback(async () => {
    if (!supported) { setState("unsupported"); return; }
    setState("requesting");
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = s;
      const mime = MIMES.find((m) => window.MediaRecorder.isTypeSupported?.(m)) || "";
      const r = new MediaRecorder(s, mime ? { mimeType: mime } : undefined);
      const chunks = [];
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        const b = new Blob(chunks, { type: (r.mimeType || mime || "audio/webm").split(";")[0] });
        setBlob(b);
        setUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(b); });
        s.getTracks().forEach((t) => t.stop());
        clearInterval(timer.current);
        setState("idle");
      };
      r.start();
      rec.current = r;
      setSeconds(0);
      clearInterval(timer.current);
      timer.current = setInterval(() => setSeconds((x) => {
        if (x + 1 >= maxSeconds) stop();
        return x + 1;
      }), 1000);
      setState("recording");
    } catch (e) {
      setState(e?.name === "NotAllowedError" || e?.name === "SecurityError" ? "denied" : "error");
    }
  }, [supported, maxSeconds, stop]);

  const clear = useCallback(() => {
    setUrl((old) => { if (old) URL.revokeObjectURL(old); return null; });
    setBlob(null);
    setSeconds(0);
  }, []);

  useEffect(() => () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    clearInterval(timer.current);
  }, []);

  return { state, blob, url, seconds, start, stop, clear, supported };
}
