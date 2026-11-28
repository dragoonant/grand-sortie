import '../styles/screens.css';

export interface LoadingCardProps { label: string; done: number; total: number }

export function LoadingCard({ label, done, total }: LoadingCardProps) {
  const frac = total > 0 ? Math.min(1, done / total) : 0;
  return (
    <div className="scr ld" role="status" aria-live="polite">
      <div className="ld-card bracket">
        <p className="ld-label">{label} <span className="num">{done}/{total}</span></p>
        <div className="ld-track"><span className="ld-fill" style={{ transform: `scaleX(${frac})` }} /></div>
        <div className="ld-ticks" aria-hidden />
        <p className="ld-note">Please stand by</p>
      </div>
    </div>
  );
}
