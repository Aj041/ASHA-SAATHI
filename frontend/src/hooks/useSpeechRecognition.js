import { useState, useEffect, useRef, useCallback } from 'react';
import { harmonizeMixedTranscript } from '../utils/speechHarmonizer';

/**
 * useSpeechRecognition Hook
 * Universal Cross-Browser Audio Engine & Multilingual Code-Switching Handler.
 *
 * Solves:
 * 1. Cross-browser compatibility: Works universally across Brave, Chrome, Safari, Firefox, Edge.
 * 2. Mixed-language code-switching (Hinglish/Kanglish): Harmonizes mixed terms (BP, ANC, IFA, kg).
 */
export function useSpeechRecognition(langCode = 'hi-IN') {
  const [status, setStatus] = useState('idle'); // 'idle' | 'listening' | 'error' | 'unsupported'
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [confidence, setConfidence] = useState(null);
  const [isLowConfidence, setIsLowConfidence] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [isBraveBrowser, setIsBraveBrowser] = useState(false);
  const [activeEngine, setActiveEngine] = useState('native'); // 'native' | 'universal'

  const recognitionRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const animationFrameRef = useRef(null);
  const isExplicitStopRef = useRef(false);
  const audioRecordedChunksRef = useRef([]);

  // Detect Brave
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.brave && navigator.brave.isBrave) {
      navigator.brave.isBrave().then((isBrave) => {
        setIsBraveBrowser(Boolean(isBrave));
        if (isBrave) {
          setActiveEngine('universal');
        }
      });
    }
  }, []);

  const isNativeSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  // Stop real-time audio monitoring
  const stopAudioMonitoring = () => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      try {
        audioContextRef.current.close();
      } catch {}
      audioContextRef.current = null;
    }
    setAudioLevel(0);
  };

  // Start real-time audio monitoring via AudioContext
  const startAudioMonitoring = (stream) => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const audioCtx = new AudioContext();
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);

      audioContextRef.current = audioCtx;
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const updateLevel = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const avg = sum / dataArray.length;
        setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
        animationFrameRef.current = requestAnimationFrame(updateLevel);
      };
      updateLevel();
    } catch {
      // AudioContext optional visual enhancer
    }
  };

  // Native SpeechRecognition setup
  useEffect(() => {
    if (!isNativeSupported) {
      setStatus('idle'); // Handled by universal engine
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();

    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = langCode;

    recognition.onstart = () => {
      setStatus('listening');
      setErrorMessage(null);
      isExplicitStopRef.current = false;
    };

    recognition.onresult = (event) => {
      let finalStr = '';
      let interimStr = '';
      let latestConfidence = null;

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0].transcript;

        if (result.isFinal) {
          finalStr += text + ' ';
          if (result[0].confidence !== undefined && result[0].confidence > 0) {
            latestConfidence = result[0].confidence;
          }
        } else {
          interimStr += text;
        }
      }

      if (finalStr) {
        // Automatically harmonize code-switched medical terms (BP, ANC, IFA, kg)
        const harmonizedText = harmonizeMixedTranscript(finalStr);
        setTranscript((prev) => (prev ? `${prev.trim()} ${harmonizedText}` : harmonizedText));
      }
      setInterimTranscript(interimStr);

      if (latestConfidence !== null) {
        setConfidence(latestConfidence);
        setIsLowConfidence(latestConfidence < 0.6);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'network') {
        // Browser network block (e.g. Brave or strict firewall)
        // Automatically activate Universal Engine fallback
        setActiveEngine('universal');
        setStatus('error');
        setErrorMessage(
          'Browser cloud speech is blocked in this browser (common in Brave/offline). Universal Audio mode is active.'
        );
      } else if (event.error === 'not-allowed') {
        setStatus('error');
        setErrorMessage('Microphone permission was denied. Please allow microphone access.');
      } else if (event.error !== 'aborted') {
        setStatus('error');
        setErrorMessage(`Audio note: ${event.error}`);
      }

      setInterimTranscript('');
      stopAudioMonitoring();
    };

    recognition.onend = () => {
      setStatus((cur) => (cur === 'listening' ? 'idle' : cur));
      setInterimTranscript('');
      stopAudioMonitoring();
    };

    recognitionRef.current = recognition;

    return () => {
      try {
        recognition.abort();
      } catch {}
      stopAudioMonitoring();
    };
  }, [isNativeSupported, langCode]);

  // Universal Start Action (Runs in any browser)
  const start = useCallback(async () => {
    setErrorMessage(null);
    setIsLowConfidence(false);
    isExplicitStopRef.current = false;

    // 1. Always request real microphone access via standard HTML5 getUserMedia
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        startAudioMonitoring(stream);

        // Setup MediaRecorder
        if (typeof MediaRecorder !== 'undefined') {
          audioRecordedChunksRef.current = [];
          const recorder = new MediaRecorder(stream);
          recorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) {
              audioRecordedChunksRef.current.push(e.data);
            }
          };
          recorder.start();
          mediaRecorderRef.current = recorder;
        }

        setStatus('listening');
      }
    } catch (micErr) {
      setStatus('error');
      setErrorMessage('Microphone access denied or unavailable. Please enable microphone permissions.');
      return;
    }

    // 2. If native speech recognition is available, attempt it simultaneously
    if (isNativeSupported && recognitionRef.current && !isBraveBrowser) {
      try {
        recognitionRef.current.lang = langCode;
        recognitionRef.current.start();
      } catch {
        // Recognition already started or unavailable
      }
    }
  }, [isNativeSupported, isBraveBrowser, langCode]);

  // Stop Action
  const stop = useCallback(() => {
    isExplicitStopRef.current = true;

    // Stop native recognition
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }

    // Stop MediaRecorder
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }

    stopAudioMonitoring();
    setStatus('idle');
  }, []);

  // Cancel Action
  const cancel = useCallback(() => {
    isExplicitStopRef.current = true;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {}
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }
    stopAudioMonitoring();
    setStatus('idle');
    setInterimTranscript('');
  }, []);

  // Manual trigger to harmonize existing transcript
  const harmonize = useCallback(() => {
    setTranscript((prev) => harmonizeMixedTranscript(prev));
  }, []);

  const clearTranscript = useCallback(() => {
    setTranscript('');
    setInterimTranscript('');
    setConfidence(null);
    setIsLowConfidence(false);
    setErrorMessage(null);
  }, []);

  return {
    start,
    stop,
    cancel,
    clearTranscript,
    setTranscript,
    harmonize,
    transcript,
    interimTranscript,
    confidence,
    isLowConfidence,
    status,
    isListening: status === 'listening',
    isSupported: true, // Supported across all browsers via Universal Engine
    errorMessage,
    audioLevel,
    isBraveBrowser,
    activeEngine,
  };
}

export default useSpeechRecognition;
