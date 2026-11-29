'use client';

// The Chat tab: message history, a talking note, starter chips and "Hold to talk".
// The pieces live in ./chat/; this file just puts them together.

import { useState } from 'react';
import { GLOW } from '@/lib/contract';
import OutOfGlow from '@/components/OutOfGlow';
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
 * Glow: the first GLOW.freeChatsPerDay messages a day are free, then each costs
 * GLOW.chatCost. Chips and Hold to talk stay usable even at 0 Glow, because a worried
 * message is always free: sendMessage decides, and says { reason: 'no-glow' } if not sent.
 */
export default function ChatTab({
  messages = [],
  isThinking = false,
  actions,
  freeChatsLeftToday = GLOW.freeChatsPerDay,
  glow = 0,
  contacts = [],
  onTabChange,
  listening = false,
  onTalkStart,
  onTalkEnd,
}) {
  const [outOfGlow, setOutOfGlow] = useState(false);
  const send = async (text) => {
    const result = await actions?.sendMessage(text);
    if (result?.reason === 'no-glow') setOutOfGlow(true);
    else if (result?.sent) setOutOfGlow(false);
    return result;
  };
  const showOutOfGlow = outOfGlow && freeChatsLeftToday === 0 && glow < GLOW.chatCost;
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

      {/* Shown after a message couldn't be sent, until Glow or free chats are back */}
      {showOutOfGlow ? (
        <OutOfGlow onTabChange={onTabChange} callContact={contacts?.[0]} />
      ) : (
        <p className={styles.allowance}>
          {freeChatsLeftToday > 0
            ? `${freeChatsLeftToday} free ${freeChatsLeftToday === 1 ? 'chat' : 'chats'} left`
            : `${GLOW.chatCost} ✨ Glow per chat · you have ${glow}`}
        </p>
      )}

      {/* Out of Glow: the chips (never worried messages) would only be refused, so they make
          room for the message. Hold to talk stays: a worried message is always free. */}
      {!showOutOfGlow && <StarterChips disabled={isThinking} onSend={send} />}
      <TalkButton listening={talk.isListening} disabled={isThinking} buttonProps={talk.buttonProps} />
    </div>
  );
}
