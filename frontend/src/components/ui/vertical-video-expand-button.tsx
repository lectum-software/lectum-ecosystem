import { Expand } from "lucide-react";

export function VerticalVideoExpandButton({
  onClick,
  topOffset = 0,
  title,
}: {
  onClick: () => void;
  topOffset?: number;
  title: string;
}) {
  return (
    <button
      type="button"
      aria-label={`Abrir modo reels: ${title}`}
      title="Abrir modo reels"
      data-lectum-video-top-overlay="true"
      data-lectum-video-expand="true"
      data-post-card-ignore-click="true"
      className="absolute right-3 z-20 grid h-11 w-11 place-items-center border-0 bg-transparent p-0 text-media-foreground focus-visible:outline-2 focus-visible:outline-media-foreground"
      style={{ top: 12 + topOffset, right: 12, width: 44, height: 44 }}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClick();
      }}
    >
      {/* Matches the visible width of CaptionIcon at size 26 (23/32 of its box). */}
      <span className="grid h-[18.6875px] w-[18.6875px] place-items-center rounded-[3px] bg-media-foreground text-media-background/45">
        <Expand className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    </button>
  );
}
