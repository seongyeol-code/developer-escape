import { RotateCcw } from 'lucide-react';

export default function OrientationGuard() {
  return (
    <div className="de-orientation-guard">
      <RotateCcw size={56} />
      <p className="og-title">이 게임은 가로 화면에서 최적화되어 있습니다</p>
      <p className="og-sub">기기를 가로로 돌려주세요</p>
    </div>
  );
}
