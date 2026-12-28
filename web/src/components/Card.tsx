import type { ReactNode } from 'react';

interface CardProps {
  title: string;
  children: ReactNode; // tot ce se scrie între <Card> și </Card>
}

export function Card({ title, children }: CardProps) {
  return (
    <section className="mb-5 rounded-[18px] border border-line bg-panel p-[18px] md:p-6">
      <h2 className="mb-[18px] text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}
