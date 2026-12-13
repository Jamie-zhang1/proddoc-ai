"use client";
import {useRef,useEffect,useState} from "react";
import {toast} from "sonner";
import {getExportSettings} from "@/lib/storage";
import {exportDocx,exportMarkdown,exportPdf,wordName} from "@/lib/export-docx";
import {snapshot,modeLabels} from "@/lib/workflow";
import type {WorkspaceDraft} from "@/lib/types";

export function ExportDialog({draft,onClose}:{draft:WorkspaceDraft;onClose:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  const [busy,setBusy]=useState(false);
  const settings=getExportSettings(), record=snapshot(draft);
  const formats=[["formal","正式文档"],["minimal","简洁报告"],["with-header-footer","带页眉页脚"]] as const;
  const [format,setFormat]=useState<typeof formats[number][0]>(formats.find(f=>f[1]===settings.defaultFormat)?.[0]??"formal");
  useEffect(()=>{ref.current?.showModal()},[]);
  async function download(kind:string){
    if(busy||!record.content.trim())return;
    setBusy(true);
    try{
      if(kind==="word")await exportDocx(record,{format});
      else if(kind==="md")exportMarkdown(record);
      else exportPdf(record);
      onClose();
    }catch(e){toast.error(e instanceof Error?e.message:"导出失败，请重试")}
    finally{setBusy(false)}
  }
  return <dialog ref={ref} onCancel={onClose} aria-label="导出文档" className="pd-modal">
    <h2>导出 Word</h2>
    <p>{record.title} · {modeLabels[record.generationMode||"prompt"]} · {record.content.trim().length} 字</p>
    <p>{wordName(record)}</p>
    {formats.map(([id,name])=><label key={id} className="pd-radio"><input type="radio" name="format" checked={format===id} onChange={()=>setFormat(id)}/>{name}</label>)}
    <p>{settings.includeMetadata&&format!=="minimal"?"含产品与模块信息":"不含产品与模块信息"}</p>
    <div className="pd-actions">
      <button className="pd-btn primary" disabled={busy} onClick={()=>download("word")}>{busy?"准备文件…":"下载 Word"}</button>
      <button onClick={onClose}>取消</button>
    </div>
    <div className="pd-actions">
      <button disabled={busy} onClick={()=>download("md")}>导出 Markdown</button>
      <button disabled={busy} onClick={()=>download("pdf")}>打印 / 另存 PDF</button>
    </div>
  </dialog>
}