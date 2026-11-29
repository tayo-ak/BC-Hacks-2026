import ParentApp from './ParentApp';
import styles from './parent.module.css';

export const metadata = {
  title: 'Lumo · Grown-ups',
  description: "Set today's tasks and see a short, private summary of Lumo's day.",
};

export default function ParentPage() {
  return (
    <main className={styles.page}>
      <ParentApp />
    </main>
  );
}
