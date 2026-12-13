/** Dica do ponto em foco/sob o ponteiro, posicionada em % do gráfico. */
export default function Dica({ x, y, rotulo, valor }: { x: number; y: number; rotulo: string; valor: string }) {
  return (
    <div className="grafico-dica" role="status" style={{ left: `${x}%`, top: `${y}%` }}>
      <span className="grafico-dica-rotulo">{rotulo}</span>
      <strong>{valor}</strong>
    </div>
  )
}
