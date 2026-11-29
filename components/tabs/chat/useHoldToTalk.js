'use client';

// Hold-to-talk logic for the Chat tab: hold = listen, release = send what was heard
// (speech-to-text via lib/useSpeech.js). Also decides which friendly note to show.
//
//   const talk = useHoldToTalk({ isThinking, onSend, onTalkStart, onTalkEnd });
//   talk.isListening   true while the mic is on
//   talk.interim       live words heard so far (for the preview bubble)
//   talk.note          a short friendly note to show, or null
//   talk.buttonProps   spread onto the "Hold to talk" <button>
//
// The wording of the notes kids see lives in NOTES below (and how long each stays in NOTE_MS).

import { useEffect, useRef, useState } from 'react';
import useSpeech from '@/lib/useSpeech';

// Friendly notes about talking (the chips below always work).
const NOTES = {
  tap: 'Keep holding the button while you talk! 👇',
  nothing: "I didn't catch that, try again!",
  unsupported: "Talking doesn't work in this browser. Try the buttons! 👇",
  denied: "I can't hear you. Ask a grown-up to allow the microphone. 🎤",
  'no-mic': 'No microphone found. Try the buttons! 👇',
  failed: "Talking isn't working right now. Try the buttons! 👇",
};
// How long each note stays (ms). null = stays until the next press (needs a grown-up / a different browser).
const NOTE_MS = { tap: 3000, nothing: 3000, 'no-mic': 8000, failed: 8000, denied: null, unsupported: null };
const QUICK_TAP_MS = 700; // shorter than this = a tap, not a hold

/**
 * @param {object} options
 * @param {boolean} options.isThinking   the pet is replying: can't start talking
 * @param {(text: string) => void} options.onSend   called with the words heard
 * @param {() => void} [options.onTalkStart]
 * @param {(reason: 'release' | 'cancel') => void} [options.onTalkEnd]
 * @param {boolean} [options.forceListening]  show "Listening..." from outside
 */
export default function useHoldToTalk({ isThinking, onSend, onTalkStart, onTalkEnd, forceListening = false }) {
  const holdingRef = useRef(false); // button is held down (pointerup + lostpointercapture both fire)
  const pointerRef = useRef(null); // the finger/mouse that started the hold
  const pressedAt = useRef(0); // when the hold started (to spot a quick tap)
  const onTalkEndRef = useRef(onTalkEnd);
  const [tapNote, setTapNote] = useState(false); // "Keep holding..." after a quick tap

  const speech = useSpeech({ onFinal: onSend });
  const isListening = forceListening || speech.listening;
  const noteKey = tapNote ? 'tap' : speech.error;

  // Short notes disappear by themselves; "ask a grown-up" ones stay until the next press.
  useEffect(() => {
    const ms = noteKey ? NOTE_MS[noteKey] : null;
    if (!ms) return undefined;
    const timer = setTimeout(() => (noteKey === 'tap' ? setTapNote(false) : speech.clearError()), ms);
    return () => clearTimeout(timer);
  }, [noteKey, speech.clearError]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    onTalkEndRef.current = onTalkEnd;
  }, [onTalkEnd]);

  // Leaving the Chat tab (unmounting) mid-hold still ends the hold.
  // (useSpeech also stops the microphone itself when it unmounts.)
  useEffect(
    () => () => {
      if (holdingRef.current) onTalkEndRef.current?.('cancel');
    },
    [],
  );

  const startTalk = () => {
    // Ignore while the pet is replying, or while the last hold is still finishing.
    if (holdingRef.current || isThinking || speech.listening) return;
    holdingRef.current = true;
    pressedAt.current = Date.now();
    setTapNote(false);
    speech.start(); // also clears any old note
    onTalkStart?.();
  };

  // reason 'release': the child let go → send what was heard.
  // reason 'cancel': the hold was interrupted (focus lost, touch cancelled) → send nothing.
  const endTalk = (reason = 'release') => {
    if (!holdingRef.current) return;
    holdingRef.current = false;
    pointerRef.current = null;
    // A quick tap isn't enough to say anything: teach "keep holding", send nothing.
    if (reason === 'release' && Date.now() - pressedAt.current < QUICK_TAP_MS) {
      speech.cancel();
      setTapNote(true);
      onTalkEnd?.('cancel');
      return;
    }
    if (reason === 'cancel') speech.cancel();
    else speech.stop();
    onTalkEnd?.(reason);
  };

  // Pointer events only count for the pointer that started the hold.
  const endTalkFor = (e, reason) => {
    if (pointerRef.current === null || e.pointerId === pointerRef.current) endTalk(reason);
  };

  const buttonProps = {
    onPointerDown: (e) => {
      if (e.button !== 0 || holdingRef.current) return; // left click / one finger only
      pointerRef.current = e.pointerId;
      e.currentTarget.setPointerCapture?.(e.pointerId); // keep the hold if the finger slides a bit
      startTalk();
    },
    onPointerUp: (e) => endTalkFor(e, 'release'),
    onPointerCancel: (e) => endTalkFor(e, 'cancel'),
    // Normally pointerup comes first; losing capture on its own means the hold was interrupted.
    onLostPointerCapture: (e) => endTalkFor(e, 'cancel'),
    onBlur: () => endTalk('cancel'),
    onKeyDown: (e) => {
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
        e.preventDefault();
        startTalk();
      }
    },
    onKeyUp: (e) => {
      if (e.key === ' ' || e.key === 'Enter') endTalk('release');
    },
    onContextMenu: (e) => e.preventDefault(),
  };

  return {
    isListening,
    interim: speech.listening ? speech.interim : '',
    note: noteKey ? NOTES[noteKey] : null,
    buttonProps,
  };
}
