import { PencilIcon } from './icons';

interface CustomizeButtonProps {
  onClick: () => void;
  expanded: boolean;
}

export function CustomizeButton({ onClick, expanded }: CustomizeButtonProps) {
  return (
    <button
      type="button"
      className="customize-button"
      onClick={onClick}
      aria-haspopup="dialog"
      aria-expanded={expanded}
    >
      <PencilIcon size={16} />
      <span>自定义新标签页</span>
    </button>
  );
}
