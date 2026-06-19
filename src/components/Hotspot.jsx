import * as LucideIcons from 'lucide-react';
import { Check, Zap } from 'lucide-react';

function resolveIcon(name) {
  return LucideIcons[name] || Zap;
}

export default function Hotspot({ data, stateClass, badge, onClick }) {
  const Icon = resolveIcon(data.icon);
  return (
    <div
      className={`de-hot ${stateClass}`}
      style={{ left: data.pos.left, top: data.pos.top }}
      onClick={onClick}
      role="button"
      tabIndex={0}
      aria-label={data.label}
      onKeyDown={e => e.key === 'Enter' && onClick()}
    >
      <span className="chip">
        <Icon size={26} strokeWidth={1.7} />
        {badge === 'check' && (
          <span className="badge"><Check size={11} strokeWidth={3} /></span>
        )}
        {badge === 'alert' && (
          <span className="badge-alert"><Zap size={11} strokeWidth={2.5} /></span>
        )}
      </span>
      <span className="name">{data.label}</span>
    </div>
  );
}
