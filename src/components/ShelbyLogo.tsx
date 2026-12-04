interface ShelbyLogoProps {
  className?: string;
}

export function ShelbyLogo({ className = 'h-9 w-9' }: ShelbyLogoProps) {
  return (
    <div
      className={`${className} shrink-0 rounded-lg bg-[#09090b] overflow-hidden flex items-center justify-center border border-zinc-800/80 transition duration-300 shadow-[0_0_10px_rgba(229,9,20,0.2)] hover:shadow-[0_0_16px_rgba(229,9,20,0.5)] hover:border-red-500/40`}
    >
      <img
        src="/shelby-logo.png"
        alt="Shelby Cobra Logo"
        className="h-full w-full object-contain mix-blend-lighten scale-105"
      />
    </div>
  );
}
