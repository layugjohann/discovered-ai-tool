/** The "SC" mark. Decorative: the title next to it names the page. */
export default function Mark({ size = 'md' }: { size?: 'md' | 'lg' }) {
  const box = size === 'lg' ? 'h-12 w-12 rounded-xl text-lg' : 'h-9 w-9 rounded-lg text-sm';
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center bg-indigo-600 font-bold tracking-tight text-white ${box}`}>
      SC
    </span>
  );
}
