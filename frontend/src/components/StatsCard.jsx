import { useEffect, useState, useRef } from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

export default function StatsCard({ icon: Icon, value, label, trend, trendLabel, className = '' }) {
  const [displayValue, setDisplayValue] = useState(0);
  const animationRef = useRef(null);
  const hasAnimated = useRef(false);

  // Animated counter
  useEffect(() => {
    if (hasAnimated.current) return;
    const numericValue = typeof value === 'number' ? value : parseInt(value, 10);
    if (isNaN(numericValue)) {
      setDisplayValue(value);
      return;
    }

    hasAnimated.current = true;
    const duration = 1200;
    const startTime = performance.now();
    const startVal = 0;

    function animate(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startVal + (numericValue - startVal) * eased);
      setDisplayValue(current);

      if (progress < 1) {
        animationRef.current = requestAnimationFrame(animate);
      }
    }

    animationRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [value]);

  const trendColor =
    trend > 0
      ? 'text-emerald-400'
      : trend < 0
      ? 'text-rose-400'
      : 'text-slate-400';

  const TrendIcon =
    trend > 0 ? TrendingUp : trend < 0 ? TrendingDown : Minus;

  return (
    <div
      className={`glass-card p-6 hover:bg-white/[0.04] transition-all duration-300 group ${className}`}
      style={{ animation: 'slideUp 0.4s ease-out forwards' }}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-slate-400 mb-1 truncate">{label}</p>
          <p className="text-3xl font-bold text-white tracking-tight">
            {typeof value === 'number' ? displayValue.toLocaleString() : value}
          </p>
          {trend !== undefined && trend !== null && (
            <div className={`flex items-center gap-1 mt-2 text-xs font-medium ${trendColor}`}>
              <TrendIcon className="w-3.5 h-3.5" />
              <span>{Math.abs(trend)}%</span>
              {trendLabel && (
                <span className="text-slate-500 ml-1">{trendLabel}</span>
              )}
            </div>
          )}
        </div>
        {Icon && (
          <div className="flex-shrink-0 p-3 rounded-xl bg-gradient-to-br from-violet-500/20 to-blue-500/20 border border-violet-500/20 group-hover:from-violet-500/30 group-hover:to-blue-500/30 transition-all duration-300">
            <Icon className="w-6 h-6 text-violet-400" />
          </div>
        )}
      </div>
    </div>
  );
}
