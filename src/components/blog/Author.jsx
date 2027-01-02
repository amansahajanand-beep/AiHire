/** Who wrote a post, with the logo's mark. */
export default function Author() {
  return (
    <span className="flex items-center gap-3 font-semibold text-slate-900">
      <img src="/Favicon.png" alt="" width="40" height="40" className="h-10 w-10" />
      By HireScop Team
    </span>
  );
}
