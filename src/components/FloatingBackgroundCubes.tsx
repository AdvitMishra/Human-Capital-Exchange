export function FloatingBackgroundCubes() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
    >
      {/* Top-left floating cube */}
      <svg
        className="floating-cube-a absolute -left-8 top-28 h-40 w-40 opacity-[0.14] sm:left-8 sm:h-48 sm:w-48"
        viewBox="0 0 40 40"
        fill="none"
      >
        <path d="M20 3.5 35 12 20 20.5 5 12 20 3.5Z" fill="#818CF8" />
        <path d="M5 12 20 20.5V37L5 28.5V12Z" fill="#4F46E5" />
        <path d="M35 12 20 20.5V37l15-8.5V12Z" fill="#3730A3" />
      </svg>

      {/* Mid-right floating cube */}
      <svg
        className="floating-cube-b absolute -right-10 top-[42%] h-48 w-48 opacity-[0.11] sm:right-10 sm:h-56 sm:w-56"
        viewBox="0 0 40 40"
        fill="none"
      >
        <path d="M20 3.5 35 12 20 20.5 5 12 20 3.5Z" fill="#A5B4FC" />
        <path d="M5 12 20 20.5V37L5 28.5V12Z" fill="#6366F1" />
        <path d="M35 12 20 20.5V37l15-8.5V12Z" fill="#4338CA" />
      </svg>

      {/* Bottom-left floating cube */}
      <svg
        className="floating-cube-c absolute bottom-12 left-[10%] h-32 w-32 opacity-[0.12] sm:h-40 sm:w-40"
        viewBox="0 0 40 40"
        fill="none"
      >
        <path d="M20 3.5 35 12 20 20.5 5 12 20 3.5Z" fill="#C7D2FE" />
        <path d="M5 12 20 20.5V37L5 28.5V12Z" fill="#4F46E5" />
        <path d="M35 12 20 20.5V37l15-8.5V12Z" fill="#312E81" />
      </svg>
    </div>
  );
}
