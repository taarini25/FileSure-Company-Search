export default function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-slate-50/70">
      <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-6">
        <p className="font-medium text-slate-600">
          Khoj <span className="font-normal text-slate-400">· Corporate Registry Search</span>
        </p>
        <p>Exact, fuzzy, previous-name, substring &amp; CIN lookup</p>
      </div>
    </footer>
  );
}
