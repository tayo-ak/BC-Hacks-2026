import PetApp from '@/components/PetApp';
import styles from './page.module.css';

export default function Home() {
  return (
    <main className={styles.page}>
      <PetApp />
    </main>
  );
}
