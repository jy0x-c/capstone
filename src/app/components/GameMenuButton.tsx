import type { CSSProperties } from "react";
import { useNavigate } from "react-router";
import { LayoutGrid } from "lucide-react";
import "./BackButton.css";

/**
 * 브레인게임 안에서 게임 목록(/game)으로 가는 버튼.
 * 공통 뒤로가기 버튼과 같은 크기·모양(kiosk-back-btn: 높이 96px · 글자 32px · 아이콘 48px)을 쓰고,
 * 아이콘과 문구만 '게임 메뉴'로 바꾼다. 공통 BackButton 자체는 건드리지 않는다.
 * className: 특정 화면에서만 색을 바꿀 때 덧붙이는 클래스 (예: 단계 선택 화면)
 */
export default function GameMenuButton({ className, style }: { className?: string; style?: CSSProperties }) {
  const navigate = useNavigate();
  return (
    <button type="button" className={className ? `kiosk-back-btn ${className}` : "kiosk-back-btn"} onClick={() => navigate("/game")} style={style}>
      <LayoutGrid size={48} strokeWidth={2.5} aria-hidden="true" />
      <span>게임 메뉴</span>
    </button>
  );
}
