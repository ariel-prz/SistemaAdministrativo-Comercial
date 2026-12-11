export function Placeholder({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <section>
      <h1 className="text-3xl font-semibold">{title}</h1>
      <div className="mt-6 rounded-[var(--radius-card)] border border-dashed border-rosa-200 bg-white p-8 text-cafe-500">
        {children ?? "Este módulo se construye en el siguiente bloque."}
      </div>
    </section>
  );
}
