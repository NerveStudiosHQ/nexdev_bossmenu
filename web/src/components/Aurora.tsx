// Backdrop behind the menu. Intentionally restrained — the game world shows
// through. Only a soft vignette darkens the screen edges to draw focus toward
// the centered panel; no colored glow.
export function Aurora() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {/* Focus vignette */}
      <div
        className="absolute inset-0"
        style={{ background: 'radial-gradient(ellipse 78% 78% at 50% 46%, transparent 38%, rgba(0,0,0,0.42) 78%, rgba(0,0,0,0.66) 100%)' }}
      />
    </div>
  );
}
