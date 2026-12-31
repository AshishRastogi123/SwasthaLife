import { useCallback, useEffect, useRef, useState } from "react";

export default function useSpeechSynthesis() {
  const utteranceRef = useRef(null);
  const [status, setStatus] = useState("idle");
  const [rate, setRate] = useState(1);

  const stop = useCallback(() => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    utteranceRef.current = null;
    setStatus("idle");
  }, []);

  const speak = (text, language) => {
    if (!("speechSynthesis" in window)) {
      setStatus("unsupported");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === "hi" ? "hi-IN" : "en-IN";
    utterance.rate = rate;
    utterance.onstart = () => setStatus("playing");
    utterance.onend = () => setStatus("idle");
    utterance.onerror = () => setStatus("idle");
    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  const pause = () => {
    if ("speechSynthesis" in window) window.speechSynthesis.pause();
    setStatus("paused");
  };

  const resume = () => {
    if ("speechSynthesis" in window) window.speechSynthesis.resume();
    setStatus("playing");
  };

  useEffect(() => stop, [stop]);

  return { status, rate, setRate, speak, pause, resume, stop };
}
