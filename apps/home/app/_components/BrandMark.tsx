export default function BrandMark() {
  return (
    <svg
      className="brand-mark"
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="10" fill="currentColor" />
      <rect x="8" y="8" width="7" height="7" rx="2" fill="white" />
      <rect
        x="17"
        y="8"
        width="7"
        height="7"
        rx="2"
        fill="white"
        opacity=".6"
      />
      <rect
        x="8"
        y="17"
        width="7"
        height="7"
        rx="2"
        fill="white"
        opacity=".6"
      />
      <rect x="17" y="17" width="7" height="7" rx="2" fill="white" />
    </svg>
  );
}
