import { Expand } from "lucide-react";
import { useId } from "react";

function ExpandCutoutIcon() {
  const maskId = useId();
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true">
      <defs>
        <mask
          id={maskId}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="24"
          height="24"
          style={{ maskType: "luminance" }}
        >
          <rect width="24" height="24" fill="white" />
          <Expand x="3" y="3" width="18" height="18" stroke="black" />
        </mask>
      </defs>
      <rect width="24" height="24" rx="3.85" fill="currentColor" mask={`url(#${maskId})`} />
    </svg>
  );
}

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
      <span className="grid h-[18.6875px] w-[18.6875px] place-items-center">
        <ExpandCutoutIcon />
      </span>
    </button>
  );
}
