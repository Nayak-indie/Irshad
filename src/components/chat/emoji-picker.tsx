"use client";

const EMOJIS = [
  "😀", "😂", "🥹", "😍", "😘", "😎", "🤔", "😭", "😡", "👍",
  "👎", "🙏", "👏", "🔥", "✨", "💯", "❤️", "💙", "💜", "🎉",
  "🫡", "🤝", "👀", "🙈", "💀", "🐱", "🦊", "🦉", "🐻", "🐾",
];

type Props = {
  onPick: (emoji: string) => void;
  onClose: () => void;
};

export function EmojiPicker({ onPick, onClose }: Props) {
  return (
    <div className="rounded-[24px] border border-white/10 bg-[#0a0c11] p-3 shadow-glass">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-medium text-white">Emoji</p>
        <button type="button" className="text-xs text-white/50 hover:text-white" onClick={onClose}>
          Close
        </button>
      </div>
      <div className="grid grid-cols-8 gap-1">
        {EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            className="rounded-lg px-1 py-1 text-xl transition hover:bg-white/10"
            onClick={() => onPick(emoji)}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
