import { useState } from 'react';

type Coverable = { name: string; slug: string; coverUrl: string | null; title?: string };

// Gift cards often have no art (coverUrl = null). Instead of a broken image we draw
// a branded gradient tile with the product name. The gradient is picked from the
// slug so the same product always gets the same colours. The box around it decides
// the shape (portrait on cards and the product page), the tile just fills it.
const GRADIENTS = [
  ['#FAD318', '#E76A8C'],
  ['#63E3C2', '#4618AC'],
  ['#E76A8C', '#7A4EDF'],
  ['#23C299', '#1F0A4D'],
  ['#7A4EDF', '#FAD318'],
  ['#E23A5E', '#351183'],
] as const;

function gradientFor(slug: string): string {
  let h = 0;
  for (const ch of slug) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [a, b] = GRADIENTS[h % GRADIENTS.length]!;
  return `linear-gradient(160deg, ${a} 0%, ${b} 100%)`;
}

export function Cover({ product, className = '' }: { product: Coverable; className?: string }) {
  const [failed, setFailed] = useState(false); // also fall back if the image URL is dead
  const label = product.title || product.name;
  if (product.coverUrl && !failed) {
    return (
      <img
        className={`cover ${className}`}
        src={product.coverUrl}
        alt={label}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <div className={`cover cover--tile ${className}`} style={{ background: gradientFor(product.slug) }} role="img" aria-label={label}>
      <span className="cover__brand" aria-hidden="true">◆</span>
      <span className="cover__name">{product.name}</span>
    </div>
  );
}
