'use client';

// lib/useSpeech.js — speech-to-text for "Hold to talk", using the browser's
// Web Speech API (Chrome, Edge, Safari; NOT Firefox).
//
//   const speech = useSpeech({ onFinal: (text) => actions.sendMessage(text) });
//   speech.start()   // hold starts: listen
//   speech.stop()    // released: stop and send what was heard (via onFinal)
//   speech.cancel()  // hold interrupted / leaving the tab: stop, send nothing
//
// Returns { listening, interim, error, start, stop, cancel, clearError }
//   interim: the live words heard so far (for a preview bubble)
//   error:   null | 'unsupported' | 'denied' | 'no-mic' | 'nothing' | 'failed'
//
// Privacy: no audio or transcript is stored or logged here. The words only live
// in memory until they're handed to onFinal. (Note: the browser itself sends the
// audio to its speech service, e.g. Google's in Chrome, to turn it into text.)

import { useCallback, useEffect, useRef, useState } from 'react';

const getRecognition = () =>
  typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null;

// If the browser never says it has finished after release (e.g. flaky network),
// give up after this long so "Listening..." can't get stuck.
const STOP_TIMEOUT_MS = 6000;

const ERROR_FOR = {
  'not-allowed': 'denied',
  'service-not-allowed': 'denied',
  'audio-capture': 'no-mic',
  'no-speech': 'nothing',
  aborted: null, // we caused it (cancel), not a problem
};

export default function useSpeech({ lang = 'en-US', onFinal } = {}) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState(null);

  const recRef = useRef(null); // the running recognition, if any
  const textRef = useRef(''); // words heard so far (final + interim)
  const modeRef = useRef('idle'); // 'listening' | 'sending' (released) | 'cancelled'
  const errorRef = useRef(null); // an error reported during this session
  const onFinalRef = useRef(onFinal);
  const mountedRef = useRef(true);
  const stopTimer = useRef(null);

  useEffect(() => {
    onFinalRef.current = onFinal;
  }, [onFinal]);

  const finish = useCallback(() => {
    clearTimeout(stopTimer.current);
    const rec = recRef.current;
    if (rec) {
      rec.onresult = rec.onerror = rec.onend = null;
    }
    recRef.current = null;
    textRef.current = '';
    modeRef.current = 'idle';
    if (mountedRef.current) {
      setListening(false);
      setInterim('');
    }
  }, []);

  const start = useCallback(() => {
    if (recRef.current) return; // already listening
    setError(null);
    errorRef.current = null;

    const Recognition = getRecognition();
    if (!Recognition) {
      setError('unsupported');
      return;
    }

    let rec;
    try {
      rec = new Recognition();
      rec.lang = lang;
      rec.interimResults = true;
      rec.continuous = true; // keep listening for as long as the button is held
      rec.maxAlternatives = 1;
    } catch {
      setError('failed');
      return;
    }

    rec.onresult = (event) => {
      // event.results holds the whole session (final + interim). Join with spaces:
      // not every browser starts later results with one ("I like" + "cats").
      textRef.current = Array.from(event.results, (r) => r[0]?.transcript?.trim())
        .filter(Boolean)
        .join(' ');
      if (mountedRef.current) setInterim(textRef.current);
    };

    rec.onerror = (event) => {
      const kind = event?.error in ERROR_FOR ? ERROR_FOR[event.error] : 'failed';
      if (kind) errorRef.current = kind;
    };

    rec.onend = () => {
      const heard = textRef.current;
      const mode = modeRef.current;
      const problem = errorRef.current;
      finish();
      if (mode === 'cancelled' || !mountedRef.current) return; // send nothing

      // Released (or the browser stopped by itself): send what was heard.
      if (heard) {
        onFinalRef.current?.(heard);
      } else {
        setError(problem && problem !== 'nothing' ? problem : 'nothing');
      }
    };

    try {
      recRef.current = rec;
      modeRef.current = 'listening';
      textRef.current = '';
      setInterim('');
      setListening(true);
      rec.start();
    } catch {
      finish();
      setError('failed');
    }
  }, [lang, finish]);

  // Released: stop listening; onend then sends the words.
  const stop = useCallback(() => {
    const rec = recRef.current;
    if (!rec || modeRef.current !== 'listening') return;
    modeRef.current = 'sending';
    // Safety net: if onend never comes, send what we have (or show an error) anyway.
    stopTimer.current = setTimeout(() => {
      if (recRef.current !== rec) return;
      const heard = textRef.current;
      try {
        rec.abort();
      } catch {
        // ignore
      }
      finish();
      if (!mountedRef.current) return;
      if (heard) onFinalRef.current?.(heard);
      else setError('failed');
    }, STOP_TIMEOUT_MS);
    try {
      rec.stop();
    } catch {
      rec.onend?.();
    }
  }, [finish]);

  // Interrupted (or leaving the tab): stop the mic and send nothing.
  const cancel = useCallback(() => {
    const rec = recRef.current;
    if (!rec) return;
    modeRef.current = 'cancelled';
    try {
      rec.abort();
    } catch {
      // ignore
    }
    finish();
  }, [finish]);

  // Unmounting (e.g. the child leaves the Chat tab): the mic must never stay on.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimeout(stopTimer.current);
      const rec = recRef.current;
      if (rec) {
        modeRef.current = 'cancelled';
        rec.onresult = rec.onerror = rec.onend = null;
        try {
          rec.abort();
        } catch {
          // ignore
        }
        recRef.current = null;
      }
    };
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return { listening, interim, error, start, stop, cancel, clearError };
}
