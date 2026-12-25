// The bottom edge of the app header: no solid rule, only a soft violet shade falling from the header onto the page.
export default function DashboardAccentLine() {
  return (
    <span
      aria-hidden="true"
      data-header-shade
      className="pointer-events-none absolute inset-x-0 top-full h-7 bg-gradient-to-b from-[#6B47E6]/[0.13] via-[#6B47E6]/[0.04] to-transparent"
    />
  );
}
