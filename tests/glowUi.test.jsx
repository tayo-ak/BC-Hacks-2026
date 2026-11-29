// @vitest-environment jsdom
// Glow as a currency, on screen: the Chat tab's free chats / "out of Glow" message,
// and the Pet tab (Call is never charged; a low Glow bar doesn't warn).

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import ChatTab from '@/components/tabs/ChatTab';
import PetTab from '@/components/tabs/PetTab';
import { GLOW, OUT_OF_GLOW_TEXT } from '@/lib/contract';

const tapChip = async (name) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
};

describe('Chat tab: free chats and Glow', () => {
  const setup = (props = {}, result = { sent: true }) => {
    const actions = { sendMessage: vi.fn(async () => result) };
    const onTabChange = vi.fn();
    render(<ChatTab messages={[{ role: 'pet', text: 'Hi!' }]} actions={actions} onTabChange={onTabChange} {...props} />);
    return { actions, onTabChange };
  };

  it('shows the free chats left today (and "1 chat" singular)', () => {
    const { unmount } = render(<ChatTab freeChatsLeftToday={18} actions={{}} />);
    expect(screen.getByText('18 free chats left')).toBeTruthy();
    unmount();
    render(<ChatTab freeChatsLeftToday={1} actions={{}} />);
    expect(screen.getByText('1 free chat left')).toBeTruthy();
  });

  it('no free chats left: shows the price and the Glow you have', () => {
    setup({ freeChatsLeftToday: 0, glow: 7 });
    expect(screen.getByText(`${GLOW.chatCost} ✨ Glow per chat · you have 7`)).toBeTruthy();
  });

  it('chips still work at 0 Glow (a worried message must always get through: sendMessage decides)', async () => {
    const { actions } = setup({ freeChatsLeftToday: 0, glow: 0 });
    await tapChip('Hi! How are you?');
    expect(actions.sendMessage).toHaveBeenCalledWith('Hi! How are you?');
  });

  it('not sent for lack of Glow: the gentle message, and "Go to Tasks" switches tab', async () => {
    const { onTabChange } = setup({ freeChatsLeftToday: 0, glow: 0 }, { sent: false, reason: 'no-glow' });
    await tapChip('Tell me a joke');
    expect(screen.getByRole('status', { name: OUT_OF_GLOW_TEXT })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Go to Tasks' }));
    expect(onTabChange).toHaveBeenCalledWith('tasks');
  });

  it('the message goes away once a chat is sent again', async () => {
    const actions = { sendMessage: vi.fn(async () => ({ sent: false, reason: 'no-glow' })) };
    render(<ChatTab freeChatsLeftToday={0} glow={0} actions={actions} onTabChange={vi.fn()} />);
    await tapChip('Tell me a joke');
    expect(screen.queryByRole('status', { name: OUT_OF_GLOW_TEXT })).toBeTruthy();
    actions.sendMessage.mockResolvedValueOnce({ sent: true }); // e.g. a worried message, or Glow earned
    await tapChip('Hi! How are you?');
    expect(screen.queryByRole('status', { name: OUT_OF_GLOW_TEXT })).toBeNull();
  });
});

describe('Pet tab: Glow and the Call button', () => {
  const pet = { name: 'Lumo', glow: 0, friendship: 80, mood: 'happy' };
  const contacts = [{ id: 'c1', name: 'Mum', emoji: '👩', phone: '+16045550101' }];

  it('Call is a plain phone link, always there, even at 0 Glow, and never spends Glow', () => {
    const spendGlow = vi.fn();
    render(<PetTab pet={pet} contacts={contacts} glow={0} spendGlow={spendGlow} />);
    const call = screen.getByRole('link', { name: 'Call Mum' });
    expect(call.getAttribute('href')).toBe('tel:+16045550101');
    call.addEventListener('click', (e) => e.preventDefault()); // jsdom can't open the dialler
    fireEvent.click(call);
    expect(spendGlow).not.toHaveBeenCalled();
  });

  it('a low Glow bar doesn\'t pulse as a warning; low Friendship does', () => {
    const { container } = render(<PetTab pet={{ ...pet, glow: 0, friendship: 5 }} contacts={contacts} />);
    const stat = (label) => screen.getByRole('meter', { name: label }).parentElement;
    expect(stat('Glow').className).not.toMatch(/low/);
    expect(stat('Friend').className).toMatch(/low/);
    expect(container).toBeTruthy();
  });
});
