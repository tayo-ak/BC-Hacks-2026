import Device from '@/components/Device';
import styles from './page.module.css';

export default function Home() {
  return (
    <main className={styles.page}>
      <Device>
        <span className={styles.placeholder}>^_^</span>
      </Device>
    </main>
  );
}
