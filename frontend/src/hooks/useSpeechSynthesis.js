import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * useSpeechSynthesis Hook (FR-06, FR-12, Prompt 1.4)
 * Browser text-to-speech engine. Safely falls back if unsupported without crashing.
 */
export function useSpeechSynthesis() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voices, setVoices] = useState([]);

  const isSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    'SpeechSynthesisUtterance' in window;

  const activeUtteranceRef = useRef(null);

  // Load available voices on mount and voice change events
  useEffect(() => {
    if (!isSupported) return;

    const updateVoices = () => {
      try {
        const availableVoices = window.speechSynthesis.getVoices() || [];
        setVoices(availableVoices);
      } catch {
        // Safe fallback
      }
    };

    updateVoices();

    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = updateVoices;
    }

    return () => {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSupported]);

  /**
   * Speak given text in target language
   * @param {string} text - The text to read aloud
   * @param {string} langCode - Target language (e.g. 'en-IN', 'hi-IN', 'kn-IN')
   * @param {number} rate - Speech rate (default: 0.95 for clear comprehension)
   */
  const speak = useCallback(
    (text, langCode = 'en-IN', rate = 0.95) => {
      if (!isSupported || !text) {
        return false;
      }

      try {
        // Cancel any pending speech before starting new one
        window.speechSynthesis.cancel();

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = langCode;
        utterance.rate = rate; // Slightly slower for clarity

        // Attempt to find voice matching language
        if (voices.length > 0) {
          const prefix = langCode.split('-')[0].toLowerCase();
          const matchedVoice =
            voices.find((v) => v.lang.toLowerCase() === langCode.toLowerCase()) ||
            voices.find((v) => v.lang.toLowerCase().startsWith(prefix));

          if (matchedVoice) {
            utterance.voice = matchedVoice;
          }
        }

        utterance.onstart = () => {
          setIsSpeaking(true);
        };

        utterance.onend = () => {
          setIsSpeaking(false);
          activeUtteranceRef.current = null;
        };

        utterance.onerror = (e) => {
          setIsSpeaking(false);
          activeUtteranceRef.current = null;
          // Ignore manual cancellation error
          if (e.error !== 'canceled') {
            console.warn('SpeechSynthesis error:', e.error);
          }
        };

        activeUtteranceRef.current = utterance;
        window.speechSynthesis.speak(utterance);
        return true;
      } catch (err) {
        console.warn('SpeechSynthesis invocation failed:', err);
        setIsSpeaking(false);
        return false;
      }
    },
    [isSupported, voices]
  );

  /**
   * Cancel ongoing speech
   */
  const cancel = useCallback(() => {
    if (isSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Safe fallback
      }
      setIsSpeaking(false);
      activeUtteranceRef.current = null;
    }
  }, [isSupported]);

  return {
    speak,
    cancel,
    isSpeaking,
    isSupported,
    voices,
  };
}

export default useSpeechSynthesis;
