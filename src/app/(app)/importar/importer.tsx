"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CircleCheck, FileUp, TriangleAlert } from "lucide-react";
import { BOM, COLUMNS, mapHeaders, parseCsv } from "@/lib/csv";
import { toItemRow, type ImportRow } from "@/lib/import-row";
import { btn, Card } from "@/components/ui";
import { importItems, type ImportResult } from "./actions";
import type { T } from "@/lib/i18n/translate";
import { useT } from "@/lib/i18n/client";

type Preview = { rows: ImportRow[]; matched: string[]; ignored: string[] };

// Server actions accept up to 1 MB per call, which a long file with notes can pass,
// so the rows go in batches. Only rows that will import are sent.
const CHUNK = 200;

async function importInChunks(checked: { raw: ImportRow; item: unknown }[], t: T): Promise<ImportResult> {
  const rows = checked.filter((c) => c.item).map((c) => c.raw);
  const skippedHere = checked.length - rows.length;
  let imported = 0;
  let skipped = skippedHere;
  for (let i = 0; i < rows.length; i += CHUNK) {
    try {
      const res = await importItems(rows.slice(i, i + CHUNK));
      if (res.error) {
        // Earlier batches are already in, so say how many made it.
        return imported ? { imported, skipped: skipped + rows.length - i, error: res.error } : res;
      }
      imported += res.imported ?? 0;
      skipped += res.skipped ?? 0;
    } catch {
      const error = t("Se ha cortado la conexión. Revisa tu colección antes de volver a importar.");
      return imported ? { imported, skipped: skipped + rows.length - i, error } : { error };
    }
  }
  return { imported, skipped };
}

export function Importer({ existing }: { existing: string[] }) {
  const t = useT();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [fileError, setFileError] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, start] = useTransition();

  // "roco|73845" style keys of what the user already has, to flag likely duplicates.
  const owned = new Set(existing);

  async function readFile(file: File) {
    setResult(null);
    setFileError("");
    const table = parseCsv(await file.text());
    if (table.length < 2) {
      setFileError(t("El archivo está vacío o solo tiene la cabecera."));
      setPreview(null);
      return;
    }
    const [headers, ...body] = table;
    const keys = mapHeaders(headers);
    if (!keys.includes("manufacturer") || !keys.includes("scale")) {
      setFileError(t("No encuentro las columnas «Fabricante» y «Escala». Descarga la plantilla para ver el formato."));
      setPreview(null);
      return;
    }
    const rows = body.map((cells) => {
      const row: ImportRow = {};
      keys.forEach((k, i) => {
        if (k) row[k] = cells[i] ?? "";
      });
      return row;
    });
    setPreview({
      rows,
      matched: headers.filter((_, i) => keys[i]),
      ignored: headers.filter((h, i) => !keys[i] && h.trim()),
    });
  }

  const checked = preview?.rows.map((r) => {
    const item = toItemRow(r);
    const dupe = item && owned.has(`${item.manufacturer.toLowerCase()}|${(item.catalog_ref ?? "").toLowerCase()}`);
    return { raw: r, item, dupe: Boolean(dupe && item?.catalog_ref) };
  });
  const okCount = checked?.filter((c) => c.item).length ?? 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <label className={`${btn.primary} cursor-pointer`}>
          <FileUp className="h-5 w-5" /> {t("Elegir archivo CSV")}
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) readFile(f);
              e.target.value = "";
            }}
          />
        </label>
        <a
          href={`data:text/csv;charset=utf-8,${encodeURIComponent(BOM + COLUMNS.map((c) => c.header).join(";"))}`}
          download="plantilla-railodex.csv"
          className={btn.ghost}
        >
          {t("Descargar plantilla")}
        </a>
      </div>
      <p className="text-[17px] text-fg3">
        {t(
          "Desde Excel: Archivo → Guardar como → CSV. Obligatorias: Fabricante y Escala. Admite fechas como 18/11/2025 y precios como 289,50.",
        )}
      </p>

      {fileError && (
        <p role="alert" className="rounded-lg border border-red/40 bg-red2 p-3 text-red">
          {fileError}
        </p>
      )}

      {result?.imported !== undefined && (
        <p role="status" className="flex items-center gap-2 rounded-lg border border-grn/40 bg-grn2 p-3 text-grn">
          <CircleCheck className="h-5 w-5" />
          {t(result.imported === 1 ? "{n} artículo importado" : "{n} artículos importados", { n: result.imported })}
          {result.skipped ? t(", {n} sin importar (faltaban datos o se llegó al límite)", { n: result.skipped }) : ""}.
          <Link href="/coleccion" className="ml-auto underline">
            {t("Ver colección")}
          </Link>
        </p>
      )}
      {result?.error && (
        <p role="alert" className="rounded-lg border border-red/40 bg-red2 p-3 text-red">
          {result.error}
        </p>
      )}

      {preview && checked && !result?.imported && (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-ln p-4">
            <p className="mr-auto text-[17px]">
              {t("{ok} de {total} filas listas.", { ok: okCount, total: checked.length })}
              {preview.ignored.length > 0 && (
                <span className="text-fg3">
                  {" "}
                  {t("Columnas que no se usan: {list}.", { list: preview.ignored.join(", ") })}
                </span>
              )}
            </p>
            <button onClick={() => setPreview(null)} className={btn.ghost}>
              {t("Cancelar")}
            </button>
            <button
              onClick={() => start(async () => setResult(await importInChunks(checked, t)))}
              disabled={pending || okCount === 0}
              className={btn.primary}
            >
              {pending ? t("Importando…") : t("Importar {n}", { n: okCount })}
            </button>
          </div>
          <div className="max-h-[420px] overflow-auto">
            <table className="w-full text-[16px]">
              <thead className="sticky top-0 bg-s1">
                <tr className="text-left text-[16px] font-semibold text-fg2">
                  <th className="px-3 py-2">{t("Fila")}</th>
                  <th className="px-3 py-2">{t("Nombre")}</th>
                  <th className="px-3 py-2">{t("Fabricante · ref.")}</th>
                  <th className="px-3 py-2">{t("Escala")}</th>
                  <th className="px-3 py-2">{t("Estado")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ln">
                {checked.slice(0, 200).map((c, i) => (
                  <tr key={i}>
                    <td className="px-3 py-2 font-mono text-fg3">{i + 2}</td>
                    <td className="px-3 py-2">{c.item?.name ?? c.raw.name ?? "—"}</td>
                    <td className="px-3 py-2 font-mono">
                      {[c.raw.manufacturer, c.raw.catalog_ref].filter(Boolean).join(" ") || "—"}
                    </td>
                    <td className="px-3 py-2 font-mono">{c.raw.scale || "—"}</td>
                    <td className="px-3 py-2">
                      {!c.item ? (
                        <span className="flex items-center gap-1.5 text-red">
                          <TriangleAlert className="h-4 w-4" /> {t("Falta fabricante o escala")}
                        </span>
                      ) : c.dupe ? (
                        <span className="flex items-center gap-1.5 text-ambtx">
                          <TriangleAlert className="h-4 w-4" /> {t("Puede que ya lo tengas")}
                        </span>
                      ) : (
                        <span className="text-grn">{t("Preparada")}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {checked.length > 200 && (
              <p className="p-3 text-[16px] text-fg3">{t("Y {n} filas más…", { n: checked.length - 200 })}</p>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
