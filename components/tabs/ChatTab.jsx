'use client';

// The Chat tab: message history, a talking note, starter chips and "Hold to talk".
// The pieces live in ./chat/; this file just puts them together.

import MessageList from './chat/MessageList';
import StarterChips from './chat/StarterChips';
import TalkButton from './chat/TalkButton';
import useHoldToTalk from './chat/useHoldToTalk';
import styles from './ChatTab.module.css';

/**
 * Props come from usePet() (see lib/contract.js) via PetApp → Screen.
 * Kids talk by holding "Hold to talk": hold = listen, release = send what was heard.
 * onTalkStart / onTalkEnd(reason): optional extra callbacks when the hold
 * starts/ends; reason is 'release' (sent) or 'cancel' (interrupted, nothing sent).
 * listening: optional, forces the "Listening..." state from outside.
 */
export default function ChatTab({
  messages = [],
  isThinking = false,
  actions,
  listening = false,
  onTalkStart,
  onTalkEnd,
}) {
  const send = (text) => actions?.sendMessage(text);
  const talk = useHoldToTalk({ isThinking, onSend: send, onTalkStart, onTalkEnd, forceListening: listening });

  // Screen readers: announce only the newest pet reply (not the whole list).
  const lastPetText = [...messages].reverse().find((m) => m.role === 'pet')?.text ?? '';

  return (
    <div className={styles.chatTab}>
      <MessageList messages={messages} isThinking={isThinking} preview={talk.interim} listening={talk.isListening} />

      {/* Its own row (not on top of the messages), so the newest reply stays visible */}
      {talk.note && !talk.isListening && (
        <p className={styles.speechMessage} aria-hidden="true">
          {talk.note}
        </p>
      )}

      {/* Always on the page so screen readers notice when the text changes */}
      <div className={styles.srOnly} role="status" aria-live="polite">
        {talk.isListening ? 'Listening' : lastPetText}
      </div>
      <div className={styles.srOnly} role="status" aria-live="polite">
        {talk.isListening ? '' : talk.note}
      </div>

      <StarterChips disabled={isThinking} onSend={send} />
      <TalkButton listening={talk.isListening} disabled={isThinking} buttonProps={talk.buttonProps} />
    </div>
  );
}
