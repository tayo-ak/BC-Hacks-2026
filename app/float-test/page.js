'use client';

// TEMPORARY test page for the mini-game: http://localhost:3000/float-test
// Delete before the demo (or once Dev A puts the game in a Games tab).

import FloatGame from '@/components/FloatGame';

export default function FloatTestPage() {
  return (
    <main style={{ display: 'grid', placeItems: 'center', minHeight: '100vh' }}>
      <FloatGame onFinish={(seconds) => console.log('Round finished:', seconds, 'seconds')} />
    </main>
  );
}
