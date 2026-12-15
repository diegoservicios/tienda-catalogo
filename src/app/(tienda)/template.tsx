/** Se vuelve a montar en cada cambio de página: entrada suave del contenido (sube y se enfoca) */
export default function TiendaTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-page-in">{children}</div>;
}
