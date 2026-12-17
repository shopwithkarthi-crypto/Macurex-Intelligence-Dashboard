/** Module grid. `rows` sets the desktop row template so a module fits one screen. */
export function Bento({ rows = 'auto minmax(236px,1fr) minmax(236px,1fr)', children }) {
  return (
    <div className="bento" style={{ '--rows': rows }}>
      {children}
    </div>
  )
}
