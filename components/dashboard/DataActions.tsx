import { Download, Trash2 } from "lucide-react";
import Link from "next/link";

const style =
  "flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm rounded-lg border border-slate-700 transition-colors";

export function DataActions() {
  return (
    <div className="flex flex-wrap gap-2 mt-3">
      <Link href="/lixeira" className={style}>
        <Trash2 size={16} />
        <span>Lixeira</span>
      </Link>
      <a href="/api/export" download className={style}>
        <Download size={16} />
        <span>Exportar meus dados (JSON)</span>
      </a>
    </div>
  );
}
