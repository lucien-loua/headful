export function Toolbar({ onExport }: { onExport: () => void }) {
  return (
    <div className="flex gap-2 transition-all duration-700">
      <div onClick={onExport} className="cursor-pointer rounded-card px-3 py-2 outline-none">
        Export
      </div>
    </div>
  );
}
