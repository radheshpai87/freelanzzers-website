export function Logo({ className = "h-6", onDark = false }: { className?: string; onDark?: boolean }) {
  return (
    <>
      {!onDark && <img src="/logo.svg" alt="" width={808} height={485} className={`${className} w-auto dark:hidden`} />}
      <img src="/logo-dark.svg" alt="" width={808} height={485} className={`${className} w-auto ${onDark ? "" : "hidden dark:block"}`} />
    </>
  );
}
