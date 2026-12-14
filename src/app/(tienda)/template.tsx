/** Se vuelve a montar en cada cambio de página: entrada suave del contenido */
export default function TiendaTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-fade-in">{children}</div>;
}
